import uuid
from datetime import date
from decimal import Decimal
from typing import Dict, Any

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import InvoiceStatus, PoStatus, ExpenseStatus, QuotationStatus
from app.db.models.company import Expense, Vendor
from app.db.models.inventory import Product, PurchaseOrder, StockLedger, PoItem
from app.db.models.invoicing import Customer, Invoice, InvoiceItem, Payment, Quotation


class DashboardRepository:
    """
    Repository to fetch optimized dashboard metrics and aggregations from the database.
    """

    async def get_metrics(self, db: AsyncSession, company_id: uuid.UUID) -> Dict[str, Any]:
        today_val = date.today()
        first_of_month = date(today_val.year, today_val.month, 1)

        # 1. Today's Sales
        today_sales_q = select(func.coalesce(func.sum(Invoice.total_amount), 0)).filter(
            Invoice.company_id == company_id,
            Invoice.invoice_date == today_val,
            Invoice.status != InvoiceStatus.DRAFT
        )
        today_sales = await db.scalar(today_sales_q) or Decimal("0.00")

        # 2. Today's Purchases
        today_purchases_q = select(func.coalesce(func.sum(PurchaseOrder.total_amount), 0)).join(
            Vendor, PurchaseOrder.vendor_id == Vendor.id
        ).filter(
            Vendor.company_id == company_id,
            PurchaseOrder.po_date == today_val,
            PurchaseOrder.status != PoStatus.DRAFT,
            PurchaseOrder.status != PoStatus.CANCELLED
        )
        today_purchases = await db.scalar(today_purchases_q) or Decimal("0.00")

        # 3. Today's Expenses
        today_expenses_q = select(func.coalesce(func.sum(Expense.amount + Expense.gst_amount), 0)).filter(
            Expense.company_id == company_id,
            Expense.expense_date == today_val,
            Expense.status != ExpenseStatus.REJECTED
        )
        today_expenses = await db.scalar(today_expenses_q) or Decimal("0.00")

        # 4. Today's Payments Received
        today_payments_q = select(func.coalesce(func.sum(Payment.amount), 0)).join(
            Invoice, Payment.invoice_id == Invoice.id
        ).filter(
            Invoice.company_id == company_id,
            Payment.payment_date == today_val
        )
        today_payments = await db.scalar(today_payments_q) or Decimal("0.00")

        # 5. Counts (scoped to company where applicable)
        total_products = await db.scalar(select(func.count(Product.id)))
        total_customers = await db.scalar(select(func.count(Customer.id)).filter(Customer.company_id == company_id))
        total_vendors = await db.scalar(select(func.count(Vendor.id)).filter(Vendor.company_id == company_id))
        total_invoices = await db.scalar(select(func.count(Invoice.id)).filter(Invoice.company_id == company_id))
        
        total_po_q = select(func.count(PurchaseOrder.id)).join(
            Vendor, PurchaseOrder.vendor_id == Vendor.id
        ).filter(Vendor.company_id == company_id)
        total_purchase_orders = await db.scalar(total_po_q)

        # 6. Current Stock Value
        # Current stock value = Sum of (current_stock * cost_price) for all products
        # We need a subquery for current stock
        stock_sub = (
            select(
                StockLedger.product_id,
                func.coalesce(func.sum(StockLedger.quantity_change), 0).label("current_stock")
            )
            .group_by(StockLedger.product_id)
            .subquery()
        )
        
        stock_val_q = select(
            func.coalesce(func.sum(func.coalesce(stock_sub.c.current_stock, 0) * Product.cost_price), 0)
        ).outerjoin(stock_sub, Product.id == stock_sub.c.product_id)
        current_stock_value = await db.scalar(stock_val_q) or Decimal("0.00")

        # 7. Low Stock Products Count
        low_stock_q = select(func.count(Product.id)).outerjoin(
            stock_sub, Product.id == stock_sub.c.product_id
        ).filter(func.coalesce(stock_sub.c.current_stock, 0) <= Product.reorder_level)
        low_stock_count = await db.scalar(low_stock_q) or 0

        # 8. Pending Payments (Invoice Balance Due Sum)
        pending_pmts_q = select(func.coalesce(func.sum(Invoice.balance_due), 0)).filter(
            Invoice.company_id == company_id,
            Invoice.status != InvoiceStatus.DRAFT
        )
        pending_payments = await db.scalar(pending_pmts_q) or Decimal("0.00")

        # 9. Monthly Revenue
        monthly_rev_q = select(func.coalesce(func.sum(Invoice.total_amount), 0)).filter(
            Invoice.company_id == company_id,
            Invoice.invoice_date >= first_of_month,
            Invoice.status != InvoiceStatus.DRAFT
        )
        monthly_rev = await db.scalar(monthly_rev_q) or Decimal("0.00")

        # 10. Monthly Expenses
        monthly_exp_q = select(func.coalesce(func.sum(Expense.amount + Expense.gst_amount), 0)).filter(
            Expense.company_id == company_id,
            Expense.expense_date >= first_of_month,
            Expense.status != ExpenseStatus.REJECTED
        )
        monthly_exp = await db.scalar(monthly_exp_q) or Decimal("0.00")

        # 11. Cost of Goods Sold (COGS) in current month
        # COGS = quantity * product.cost_price for all invoiced items finalized this month
        cogs_q = select(
            func.coalesce(func.sum(InvoiceItem.quantity * Product.cost_price), 0)
        ).join(
            Invoice, InvoiceItem.invoice_id == Invoice.id
        ).join(
            Product, InvoiceItem.product_id == Product.id
        ).filter(
            Invoice.company_id == company_id,
            Invoice.invoice_date >= first_of_month,
            Invoice.status != InvoiceStatus.DRAFT
        )
        monthly_cogs = await db.scalar(cogs_q) or Decimal("0.00")

        # Monthly Profit = Monthly Revenue - Monthly COGS - Monthly Expenses
        monthly_profit = monthly_rev - monthly_cogs - monthly_exp

        # 12. Quotation Metrics
        total_quotations = await db.scalar(select(func.count(Quotation.id)).filter(Quotation.company_id == company_id)) or 0
        accepted_quotations = await db.scalar(select(func.count(Quotation.id)).filter(Quotation.company_id == company_id, Quotation.status == QuotationStatus.ACCEPTED)) or 0
        converted_quotations = await db.scalar(select(func.count(Quotation.id)).filter(Quotation.company_id == company_id, Quotation.status == QuotationStatus.CONVERTED)) or 0
        pending_quotations = await db.scalar(select(func.count(Quotation.id)).filter(Quotation.company_id == company_id, Quotation.status.in_([QuotationStatus.DRAFT, QuotationStatus.SENT]))) or 0

        if total_quotations > 0:
            conversion_rate = Decimal(str(round((converted_quotations / total_quotations) * 100, 2)))
        else:
            conversion_rate = Decimal("0.00")

        revenue_from_quotations = await db.scalar(select(func.coalesce(func.sum(Quotation.grand_total), 0)).filter(Quotation.company_id == company_id, Quotation.status == QuotationStatus.CONVERTED)) or Decimal("0.00")

        return {
            "today_sales": today_sales,
            "today_purchases": today_purchases,
            "today_expenses": today_expenses,
            "today_payments_received": today_payments,
            "current_stock_value": current_stock_value,
            "total_products": total_products or 0,
            "total_customers": total_customers or 0,
            "total_vendors": total_vendors or 0,
            "total_purchase_orders": total_purchase_orders or 0,
            "total_invoices": total_invoices or 0,
            "pending_payments": pending_payments,
            "low_stock_products_count": low_stock_count or 0,
            "monthly_revenue": monthly_rev,
            "monthly_profit": monthly_profit,
            "total_quotations": total_quotations,
            "accepted_quotations": accepted_quotations,
            "converted_quotations": converted_quotations,
            "conversion_rate": conversion_rate,
            "revenue_from_quotations": revenue_from_quotations,
            "pending_quotations": pending_quotations
        }
