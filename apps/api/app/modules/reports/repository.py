import uuid
from datetime import date
from decimal import Decimal
from typing import Dict, Any, List, Optional

from sqlalchemy import select, func, and_, or_, case
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import InvoiceStatus, PoStatus, ExpenseStatus, PaymentMethod, EwayBillStatus, StockTransactionType, StockReferenceType, QuotationStatus
from app.db.models.company import Expense, Vendor
from app.db.models.inventory import Product, PurchaseOrder, StockLedger, PoItem
from app.db.models.invoicing import Customer, Invoice, InvoiceItem, Payment, Quotation


class ReportRepository:
    """
    Repository providing aggregated analytics and metrics queries for Report APIs.
    """

    async def get_sales_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        customer_id: Optional[uuid.UUID] = None,
        status: Optional[InvoiceStatus] = None
    ) -> Dict[str, Any]:
        """Aggregate sales values based on filters."""
        query = select(
            func.count(Invoice.id).label("invoice_count"),
            func.coalesce(func.sum(Invoice.total_amount), 0).label("total_sales"),
            func.coalesce(func.sum(Invoice.cgst + Invoice.sgst + Invoice.igst), 0).label("gst_collected"),
            func.coalesce(func.sum(Invoice.discount), 0).label("discount"),
            func.coalesce(func.sum(Invoice.subtotal - Invoice.discount), 0).label("net_revenue")
        ).filter(
            Invoice.company_id == company_id,
            Invoice.status != InvoiceStatus.DRAFT
        )

        if from_date:
            query = query.filter(Invoice.invoice_date >= from_date)
        if to_date:
            query = query.filter(Invoice.invoice_date <= to_date)
        if customer_id:
            query = query.filter(Invoice.customer_id == customer_id)
        if status:
            query = query.filter(Invoice.status == status)

        res = await db.execute(query)
        row = res.fetchone()
        return {
            "invoice_count": row.invoice_count or 0 if row else 0,
            "total_sales": row.total_sales or Decimal("0.00") if row else Decimal("0.00"),
            "gst_collected": row.gst_collected or Decimal("0.00") if row else Decimal("0.00"),
            "discount": row.discount or Decimal("0.00") if row else Decimal("0.00"),
            "net_revenue": row.net_revenue or Decimal("0.00") if row else Decimal("0.00")
        }

    async def get_purchase_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        vendor_id: Optional[uuid.UUID] = None
    ) -> Dict[str, Any]:
        """Aggregate purchase values based on filters."""
        # Purchase summary
        query = select(
            func.count(PurchaseOrder.id).label("purchase_count"),
            func.coalesce(func.sum(PurchaseOrder.total_amount), 0).label("total_purchase_value"),
            func.coalesce(func.sum(PurchaseOrder.cgst + PurchaseOrder.sgst + PurchaseOrder.igst), 0).label("gst_paid")
        ).join(
            Vendor, PurchaseOrder.vendor_id == Vendor.id
        ).filter(
            Vendor.company_id == company_id,
            PurchaseOrder.status != PoStatus.DRAFT,
            PurchaseOrder.status != PoStatus.CANCELLED
        )

        if from_date:
            query = query.filter(PurchaseOrder.po_date >= from_date)
        if to_date:
            query = query.filter(PurchaseOrder.po_date <= to_date)
        if vendor_id:
            query = query.filter(PurchaseOrder.vendor_id == vendor_id)

        res = await db.execute(query)
        row = res.fetchone()

        # Vendor-wise summary
        v_query = select(
            Vendor.id.label("vendor_id"),
            Vendor.vendor_name.label("vendor_name"),
            func.count(PurchaseOrder.id).label("purchase_count"),
            func.coalesce(func.sum(PurchaseOrder.total_amount), 0).label("total_amount")
        ).join(
            PurchaseOrder, Vendor.id == PurchaseOrder.vendor_id
        ).filter(
            Vendor.company_id == company_id,
            PurchaseOrder.status != PoStatus.DRAFT,
            PurchaseOrder.status != PoStatus.CANCELLED
        )
        if from_date:
            v_query = v_query.filter(PurchaseOrder.po_date >= from_date)
        if to_date:
            v_query = v_query.filter(PurchaseOrder.po_date <= to_date)
        if vendor_id:
            v_query = v_query.filter(PurchaseOrder.vendor_id == vendor_id)

        v_query = v_query.group_by(Vendor.id, Vendor.vendor_name)
        v_res = await db.execute(v_query)
        vendor_wise = [dict(r._mapping) for r in v_res.all()]

        # Monthly summary
        month_expr = func.to_char(PurchaseOrder.po_date, "YYYY-MM")
        m_query = select(
            month_expr.label("month"),
            func.count(PurchaseOrder.id).label("purchase_count"),
            func.coalesce(func.sum(PurchaseOrder.total_amount), 0).label("total_amount"),
            func.coalesce(func.sum(PurchaseOrder.cgst + PurchaseOrder.sgst + PurchaseOrder.igst), 0).label("gst_paid")
        ).join(
            Vendor, PurchaseOrder.vendor_id == Vendor.id
        ).filter(
            Vendor.company_id == company_id,
            PurchaseOrder.status != PoStatus.DRAFT,
            PurchaseOrder.status != PoStatus.CANCELLED
        )
        if from_date:
            m_query = m_query.filter(PurchaseOrder.po_date >= from_date)
        if to_date:
            m_query = m_query.filter(PurchaseOrder.po_date <= to_date)
        if vendor_id:
            m_query = m_query.filter(PurchaseOrder.vendor_id == vendor_id)

        m_query = m_query.group_by(month_expr).order_by(month_expr.desc())
        m_res = await db.execute(m_query)
        monthly = [dict(r._mapping) for r in m_res.all()]

        return {
            "purchase_count": row.purchase_count or 0 if row else 0,
            "total_purchase_value": row.total_purchase_value or Decimal("0.00") if row else Decimal("0.00"),
            "gst_paid": row.gst_paid or Decimal("0.00") if row else Decimal("0.00"),
            "vendor_wise_summary": vendor_wise,
            "monthly_summary": monthly
        }

    async def get_inventory_report(self, db: AsyncSession) -> Dict[str, Any]:
        """Aggregate current stock levels, valuations and movements."""
        stock_sub = (
            select(
                StockLedger.product_id,
                func.coalesce(func.sum(StockLedger.quantity_change), 0).label("current_stock")
            )
            .group_by(StockLedger.product_id)
            .subquery()
        )

        # Current stock levels
        stock_q = select(
            Product.id.label("product_id"),
            Product.sku.label("sku"),
            Product.product_name.label("product_name"),
            func.coalesce(stock_sub.c.current_stock, 0).label("current_stock")
        ).outerjoin(stock_sub, Product.id == stock_sub.c.product_id).order_by(Product.product_name.asc())
        stock_res = await db.execute(stock_q)
        current_stock = [dict(r._mapping) for r in stock_res.all()]

        # Inventory Value
        val_q = select(
            Product.id.label("product_id"),
            Product.sku.label("sku"),
            Product.product_name.label("product_name"),
            func.coalesce(stock_sub.c.current_stock, 0).label("current_stock"),
            Product.cost_price.label("cost_price"),
            (func.coalesce(stock_sub.c.current_stock, 0) * Product.cost_price).label("total_value")
        ).outerjoin(stock_sub, Product.id == stock_sub.c.product_id).order_by(Product.product_name.asc())
        val_res = await db.execute(val_q)
        inventory_value = [dict(r._mapping) for r in val_res.all()]

        # Low stock products (filtered via SQL query)
        low_stock_q = select(
            Product.id.label("product_id"),
            Product.sku.label("sku"),
            Product.product_name.label("product_name"),
            func.coalesce(stock_sub.c.current_stock, 0).label("current_stock")
        ).outerjoin(stock_sub, Product.id == stock_sub.c.product_id).filter(
            func.coalesce(stock_sub.c.current_stock, 0) <= Product.reorder_level
        ).order_by(Product.product_name.asc())
        low_stock_res = await db.execute(low_stock_q)
        low_stock_list = [dict(r._mapping) for r in low_stock_res.all()]

        # Out of stock products
        out_of_stock_q = select(
            Product.id.label("product_id"),
            Product.sku.label("sku"),
            Product.product_name.label("product_name"),
            func.coalesce(stock_sub.c.current_stock, 0).label("current_stock")
        ).outerjoin(stock_sub, Product.id == stock_sub.c.product_id).filter(
            func.coalesce(stock_sub.c.current_stock, 0) <= 0
        ).order_by(Product.product_name.asc())
        out_of_stock_res = await db.execute(out_of_stock_q)
        out_of_stock_list = [dict(r._mapping) for r in out_of_stock_res.all()]

        # Stock Movements (Last 50 entries)
        move_q = select(
            StockLedger.id.label("id"),
            StockLedger.product_id.label("product_id"),
            Product.product_name.label("product_name"),
            Product.sku.label("sku"),
            StockLedger.transaction_type.label("transaction_type"),
            StockLedger.quantity_change.label("quantity_change"),
            StockLedger.reference_type.label("reference_type"),
            StockLedger.reference_id.label("reference_id"),
            StockLedger.created_at.label("created_at")
        ).join(
            Product, StockLedger.product_id == Product.id
        ).order_by(StockLedger.created_at.desc()).limit(50)
        move_res = await db.execute(move_q)
        stock_movements = [dict(r._mapping) for r in move_res.all()]

        # Fast and Slow Moving products (Fast = top 5 total sales volume, Slow = bottom 5)
        # Dynamic sales count
        sales_sub = (
            select(
                InvoiceItem.product_id,
                func.coalesce(func.sum(InvoiceItem.quantity), 0).label("total_qty_sold")
            )
            .join(Invoice, InvoiceItem.invoice_id == Invoice.id)
            .filter(Invoice.status != InvoiceStatus.DRAFT)
            .group_by(InvoiceItem.product_id)
            .subquery()
        )

        fast_q = select(
            Product.id.label("product_id"),
            Product.sku.label("sku"),
            Product.product_name.label("product_name"),
            func.coalesce(sales_sub.c.total_qty_sold, 0).label("total_qty_sold")
        ).outerjoin(sales_sub, Product.id == sales_sub.c.product_id).order_by(
            func.coalesce(sales_sub.c.total_qty_sold, 0).desc()
        ).limit(5)
        fast_res = await db.execute(fast_q)
        fast_list = [dict(r._mapping) for r in fast_res.all()]

        slow_q = select(
            Product.id.label("product_id"),
            Product.sku.label("sku"),
            Product.product_name.label("product_name"),
            func.coalesce(sales_sub.c.total_qty_sold, 0).label("total_qty_sold")
        ).outerjoin(sales_sub, Product.id == sales_sub.c.product_id).order_by(
            func.coalesce(sales_sub.c.total_qty_sold, 0).asc()
        ).limit(5)
        slow_res = await db.execute(slow_q)
        slow_list = [dict(r._mapping) for r in slow_res.all()]

        return {
            "current_stock": current_stock,
            "inventory_value": inventory_value,
            "stock_movements": stock_movements,
            "low_stock_products": low_stock_list,
            "out_of_stock_products": out_of_stock_list,
            "fast_moving_products": fast_list,
            "slow_moving_products": slow_list
        }

    async def get_customer_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID
    ) -> List[Dict[str, Any]]:
        """Fetch Customer sales volume and balance summary."""
        query = select(
            Customer.id.label("customer_id"),
            Customer.customer_name.label("customer_name"),
            func.count(Invoice.id).label("invoice_count"),
            func.coalesce(func.sum(Invoice.total_amount), 0).label("total_sales"),
            func.coalesce(func.sum(Invoice.balance_due), 0).label("outstanding_balance"),
            func.max(Invoice.invoice_date).label("last_purchase_date")
        ).outerjoin(
            Invoice, and_(Customer.id == Invoice.customer_id, Invoice.status != InvoiceStatus.DRAFT)
        ).filter(
            Customer.company_id == company_id
        ).group_by(Customer.id, Customer.customer_name).order_by(
            func.coalesce(func.sum(Invoice.total_amount), 0).desc()
        )

        res = await db.execute(query)
        return [dict(r._mapping) for r in res.all()]

    async def get_vendor_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID
    ) -> List[Dict[str, Any]]:
        """Fetch Vendor purchase order summary."""
        # Pending POs subquery
        pending_sub = (
            select(
                PurchaseOrder.vendor_id,
                func.count(PurchaseOrder.id).label("pending_count")
            )
            .filter(
                PurchaseOrder.status.in_([PoStatus.DRAFT, PoStatus.SENT, PoStatus.PARTIALLY_RECEIVED])
            )
            .group_by(PurchaseOrder.vendor_id)
            .subquery()
        )

        query = select(
            Vendor.id.label("vendor_id"),
            Vendor.vendor_name.label("vendor_name"),
            func.count(PurchaseOrder.id).label("po_count"),
            func.coalesce(func.sum(PurchaseOrder.total_amount), 0).label("total_purchases"),
            func.coalesce(pending_sub.c.pending_count, 0).label("pending_pos_count")
        ).outerjoin(
            PurchaseOrder, and_(Vendor.id == PurchaseOrder.vendor_id, PurchaseOrder.status != PoStatus.CANCELLED)
        ).outerjoin(
            pending_sub, Vendor.id == pending_sub.c.vendor_id
        ).filter(
            Vendor.company_id == company_id
        ).group_by(Vendor.id, Vendor.vendor_name, pending_sub.c.pending_count).order_by(
            func.coalesce(func.sum(PurchaseOrder.total_amount), 0).desc()
        )

        res = await db.execute(query)
        return [dict(r._mapping) for r in res.all()]

    async def get_expense_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        category: Optional[str] = None
    ) -> Dict[str, Any]:
        """Aggregate expense categories, trends and monthly summaries."""
        # Category-wise
        cat_q = select(
            Expense.category.label("category"),
            func.coalesce(func.sum(Expense.amount + Expense.gst_amount), 0).label("total_amount")
        ).filter(
            Expense.company_id == company_id,
            Expense.status != ExpenseStatus.REJECTED
        )
        if from_date:
            cat_q = cat_q.filter(Expense.expense_date >= from_date)
        if to_date:
            cat_q = cat_q.filter(Expense.expense_date <= to_date)
        if category:
            cat_q = cat_q.filter(Expense.category == category)
        cat_q = cat_q.group_by(Expense.category)
        cat_res = await db.execute(cat_q)
        cat_wise = [dict(r._mapping) for r in cat_res.all()]

        # Monthly
        month_expr = func.to_char(Expense.expense_date, "YYYY-MM")
        m_q = select(
            month_expr.label("month"),
            func.coalesce(func.sum(Expense.amount + Expense.gst_amount), 0).label("total_amount")
        ).filter(
            Expense.company_id == company_id,
            Expense.status != ExpenseStatus.REJECTED
        )
        if from_date:
            m_q = m_q.filter(Expense.expense_date >= from_date)
        if to_date:
            m_q = m_q.filter(Expense.expense_date <= to_date)
        if category:
            m_q = m_q.filter(Expense.category == category)
        m_q = m_q.group_by(month_expr).order_by(month_expr.desc())
        m_res = await db.execute(m_q)
        monthly = [dict(r._mapping) for r in m_res.all()]

        # Trends
        trends = [{"label": m["month"], "value": m["total_amount"]} for m in monthly]

        return {
            "category_wise_expenses": cat_wise,
            "monthly_expenses": monthly,
            "expense_trends": trends
        }

    async def get_gst_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        period: str = "monthly",  # "monthly", "quarterly", "yearly"
        year: Optional[int] = None,
        month_or_quarter: Optional[int] = None
    ) -> Dict[str, Any]:
        """Calculate GST collections, GST payments and net liabilities."""
        # Setup period dates
        today_val = date.today()
        yr = year or today_val.year
        start_date = date(yr, 1, 1)
        end_date = date(yr, 12, 31)

        if period == "monthly" and month_or_quarter:
            m = month_or_quarter
            start_date = date(yr, m, 1)
            if m == 12:
                end_date = date(yr, 12, 31)
            else:
                end_date = date(yr, m + 1, 1)
        elif period == "quarterly" and month_or_quarter:
            q = month_or_quarter
            # Q1: Jan-Mar, Q2: Apr-Jun, Q3: Jul-Sep, Q4: Oct-Dec
            start_date = date(yr, (q - 1) * 3 + 1, 1)
            if q == 4:
                end_date = date(yr, 12, 31)
            else:
                end_date = date(yr, q * 3 + 1, 1)

        # Inward GST (Collected on sales invoices)
        sales_q = select(
            func.coalesce(func.sum(Invoice.cgst), 0).label("cgst"),
            func.coalesce(func.sum(Invoice.sgst), 0).label("sgst"),
            func.coalesce(func.sum(Invoice.igst), 0).label("igst")
        ).filter(
            Invoice.company_id == company_id,
            Invoice.invoice_date >= start_date,
            Invoice.invoice_date <= end_date,
            Invoice.status != InvoiceStatus.DRAFT
        )
        sales_res = await db.execute(sales_q)
        sales_row = sales_res.fetchone()
        cgst_coll = sales_row.cgst or Decimal("0.00") if sales_row else Decimal("0.00")
        sgst_coll = sales_row.sgst or Decimal("0.00") if sales_row else Decimal("0.00")
        igst_coll = sales_row.igst or Decimal("0.00") if sales_row else Decimal("0.00")

        # Outward GST (Paid on purchase orders)
        po_q = select(
            func.coalesce(func.sum(PurchaseOrder.cgst + PurchaseOrder.sgst + PurchaseOrder.igst), 0).label("gst_paid")
        ).join(
            Vendor, PurchaseOrder.vendor_id == Vendor.id
        ).filter(
            Vendor.company_id == company_id,
            PurchaseOrder.po_date >= start_date,
            PurchaseOrder.po_date <= end_date,
            PurchaseOrder.status != PoStatus.DRAFT,
            PurchaseOrder.status != PoStatus.CANCELLED
        )
        po_gst_paid = await db.scalar(po_q) or Decimal("0.00")

        # Outward GST (Paid on expenses)
        exp_q = select(
            func.coalesce(func.sum(Expense.gst_amount), 0).label("gst_paid")
        ).filter(
            Expense.company_id == company_id,
            Expense.expense_date >= start_date,
            Expense.expense_date <= end_date,
            Expense.status != ExpenseStatus.REJECTED
        )
        exp_gst_paid = await db.scalar(exp_q) or Decimal("0.00")

        total_gst_paid = po_gst_paid + exp_gst_paid
        total_gst_coll = cgst_coll + sgst_coll + igst_coll
        net_liability = total_gst_coll - total_gst_paid

        tax_summary = [
            {"label": "CGST Collected", "value": cgst_coll},
            {"label": "SGST Collected", "value": sgst_coll},
            {"label": "IGST Collected", "value": igst_coll},
            {"label": "Total GST Collected", "value": total_gst_coll},
            {"label": "GST Paid on Purchases", "value": po_gst_paid},
            {"label": "GST Paid on Expenses", "value": exp_gst_paid},
            {"label": "Total Input Tax Credit", "value": total_gst_paid},
            {"label": "Net GST Payable", "value": net_liability}
        ]

        return {
            "cgst_collected": cgst_coll,
            "sgst_collected": sgst_coll,
            "igst_collected": igst_coll,
            "gst_paid": total_gst_paid,
            "net_gst_liability": net_liability,
            "tax_summary": tax_summary
        }

    async def get_payment_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        method: Optional[PaymentMethod] = None
    ) -> Dict[str, Any]:
        """Aggregate payment logs, collection trends, method splits and overdue indicators."""
        # 1. Received Payments
        pmt_q = select(
            func.coalesce(func.sum(Payment.amount), 0).label("received_amount")
        ).join(
            Invoice, Payment.invoice_id == Invoice.id
        ).filter(
            Invoice.company_id == company_id
        )
        if from_date:
            pmt_q = pmt_q.filter(Payment.payment_date >= from_date)
        if to_date:
            pmt_q = pmt_q.filter(Payment.payment_date <= to_date)
        if method:
            pmt_q = pmt_q.filter(Payment.method == method)
        received_pmts = await db.scalar(pmt_q) or Decimal("0.00")

        # 2. Pending Payments
        pending_q = select(
            func.coalesce(func.sum(Invoice.balance_due), 0).label("pending_amount")
        ).filter(
            Invoice.company_id == company_id,
            Invoice.status != InvoiceStatus.DRAFT
        )
        pending_pmts = await db.scalar(pending_q) or Decimal("0.00")

        # 3. Overdue Payments
        overdue_q = select(
            func.coalesce(func.sum(Invoice.balance_due), 0).label("overdue_amount")
        ).filter(
            Invoice.company_id == company_id,
            Invoice.status != InvoiceStatus.DRAFT,
            Invoice.status != InvoiceStatus.PAID,
            Invoice.due_date < date.today()
        )
        overdue_pmts = await db.scalar(overdue_q) or Decimal("0.00")

        # 4. Method summary
        method_q = select(
            Payment.method.label("method"),
            func.coalesce(func.sum(Payment.amount), 0).label("total_amount")
        ).join(
            Invoice, Payment.invoice_id == Invoice.id
        ).filter(
            Invoice.company_id == company_id
        )
        if from_date:
            method_q = method_q.filter(Payment.payment_date >= from_date)
        if to_date:
            method_q = method_q.filter(Payment.payment_date <= to_date)
        if method:
            method_q = method_q.filter(Payment.method == method)
        method_q = method_q.group_by(Payment.method)
        m_res = await db.execute(method_q)
        method_summary = [{"method": r.method.value, "total_amount": r.total_amount} for r in m_res.all()]

        # 5. Collection Trends (group by month)
        month_expr = func.to_char(Payment.payment_date, "YYYY-MM")
        trend_q = select(
            month_expr.label("month"),
            func.coalesce(func.sum(Payment.amount), 0).label("total_amount")
        ).join(
            Invoice, Payment.invoice_id == Invoice.id
        ).filter(
            Invoice.company_id == company_id
        )
        if from_date:
            trend_q = trend_q.filter(Payment.payment_date >= from_date)
        if to_date:
            trend_q = trend_q.filter(Payment.payment_date <= to_date)
        if method:
            trend_q = trend_q.filter(Payment.method == method)
        trend_q = trend_q.group_by(month_expr).order_by(month_expr.desc())
        t_res = await db.execute(trend_q)
        collection_trends = [{"label": r.month, "value": r.total_amount} for r in t_res.all()]

        return {
            "received_payments": received_pmts,
            "pending_payments": pending_pmts,
            "overdue_payments": overdue_pmts,
            "payment_method_summary": method_summary,
            "collection_trends": collection_trends
        }

    async def get_profit_loss(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None
    ) -> Dict[str, Any]:
        """Aggregate total revenue, dynamic Cost of Goods Sold (COGS), total expenses and profits."""
        # 1. Total Revenue (finalized invoices total_amount)
        rev_q = select(
            func.coalesce(func.sum(Invoice.total_amount), 0).label("revenue")
        ).filter(
            Invoice.company_id == company_id,
            Invoice.status != InvoiceStatus.DRAFT
        )
        if from_date:
            rev_q = rev_q.filter(Invoice.invoice_date >= from_date)
        if to_date:
            rev_q = rev_q.filter(Invoice.invoice_date <= to_date)
        revenue = await db.scalar(rev_q) or Decimal("0.00")

        # 2. Cost of Goods Sold (COGS)
        cogs_q = select(
            func.coalesce(func.sum(InvoiceItem.quantity * Product.cost_price), 0).label("cogs")
        ).join(
            Invoice, InvoiceItem.invoice_id == Invoice.id
        ).join(
            Product, InvoiceItem.product_id == Product.id
        ).filter(
            Invoice.company_id == company_id,
            Invoice.status != InvoiceStatus.DRAFT
        )
        if from_date:
            cogs_q = cogs_q.filter(Invoice.invoice_date >= from_date)
        if to_date:
            cogs_q = cogs_q.filter(Invoice.invoice_date <= to_date)
        purchase_cost = await db.scalar(cogs_q) or Decimal("0.00")

        # 3. Total Expenses
        exp_q = select(
            func.coalesce(func.sum(Expense.amount + Expense.gst_amount), 0).label("expenses")
        ).filter(
            Expense.company_id == company_id,
            Expense.status != ExpenseStatus.REJECTED
        )
        if from_date:
            exp_q = exp_q.filter(Expense.expense_date >= from_date)
        if to_date:
            exp_q = exp_q.filter(Expense.expense_date <= to_date)
        expenses = await db.scalar(exp_q) or Decimal("0.00")

        gross_profit = revenue - purchase_cost
        net_profit = gross_profit - expenses

        return {
            "revenue": revenue,
            "purchase_cost": purchase_cost,
            "expenses": expenses,
            "gross_profit": gross_profit,
            "net_profit": net_profit
        }

    async def get_chart_data(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        chart_name: str
    ) -> List[Dict[str, Any]]:
        """Fetch chart-friendly data arrays."""
        # Helper date setup
        today_val = date.today()
        first_of_year = date(today_val.year, 1, 1)

        if chart_name == "sales-by-month" or chart_name == "revenue-by-month":
            month_expr = func.to_char(Invoice.invoice_date, "YYYY-MM")
            q = select(
                month_expr.label("label"),
                func.coalesce(func.sum(Invoice.total_amount), 0).label("value")
            ).filter(
                Invoice.company_id == company_id,
                Invoice.invoice_date >= first_of_year,
                Invoice.status != InvoiceStatus.DRAFT
            ).group_by(month_expr).order_by(month_expr.asc())
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        elif chart_name == "expense-trend":
            month_expr = func.to_char(Expense.expense_date, "YYYY-MM")
            q = select(
                month_expr.label("label"),
                func.coalesce(func.sum(Expense.amount + Expense.gst_amount), 0).label("value")
            ).filter(
                Expense.company_id == company_id,
                Expense.expense_date >= first_of_year,
                Expense.status != ExpenseStatus.REJECTED
            ).group_by(month_expr).order_by(month_expr.asc())
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        elif chart_name == "purchase-trend":
            month_expr = func.to_char(PurchaseOrder.po_date, "YYYY-MM")
            q = select(
                month_expr.label("label"),
                func.coalesce(func.sum(PurchaseOrder.total_amount), 0).label("value")
            ).join(
                Vendor, PurchaseOrder.vendor_id == Vendor.id
            ).filter(
                Vendor.company_id == company_id,
                PurchaseOrder.po_date >= first_of_year,
                PurchaseOrder.status != PoStatus.DRAFT,
                PurchaseOrder.status != PoStatus.CANCELLED
            ).group_by(month_expr).order_by(month_expr.asc())
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        elif chart_name == "top-selling-products":
            q = select(
                Product.product_name.label("label"),
                func.coalesce(func.sum(InvoiceItem.quantity), 0).label("value")
            ).join(
                InvoiceItem, Product.id == InvoiceItem.product_id
            ).join(
                Invoice, InvoiceItem.invoice_id == Invoice.id
            ).filter(
                Invoice.company_id == company_id,
                Invoice.status != InvoiceStatus.DRAFT
            ).group_by(Product.product_name).order_by(func.coalesce(func.sum(InvoiceItem.quantity), 0).desc()).limit(5)
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        elif chart_name == "top-customers":
            q = select(
                Customer.customer_name.label("label"),
                func.coalesce(func.sum(Invoice.total_amount), 0).label("value")
            ).join(
                Invoice, Customer.id == Invoice.customer_id
            ).filter(
                Customer.company_id == company_id,
                Invoice.status != InvoiceStatus.DRAFT
            ).group_by(Customer.customer_name).order_by(func.coalesce(func.sum(Invoice.total_amount), 0).desc()).limit(5)
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        elif chart_name == "payment-trend":
            month_expr = func.to_char(Payment.payment_date, "YYYY-MM")
            q = select(
                month_expr.label("label"),
                func.coalesce(func.sum(Payment.amount), 0).label("value")
            ).join(
                Invoice, Payment.invoice_id == Invoice.id
            ).filter(
                Invoice.company_id == company_id,
                Payment.payment_date >= first_of_year
            ).group_by(month_expr).order_by(month_expr.asc())
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        elif chart_name == "inventory-trend":
            # Just simple quantity grouped by product name
            stock_sub = (
                select(
                    StockLedger.product_id,
                    func.coalesce(func.sum(StockLedger.quantity_change), 0).label("current_stock")
                )
                .group_by(StockLedger.product_id)
                .subquery()
            )
            q = select(
                Product.product_name.label("label"),
                func.coalesce(stock_sub.c.current_stock, 0).label("value")
            ).outerjoin(stock_sub, Product.id == stock_sub.c.product_id).order_by(
                func.coalesce(stock_sub.c.current_stock, 0).desc()
            ).limit(10)
            res = await db.execute(q)
            return [dict(r._mapping) for r in res.all()]

        return []

    async def get_quotation_report(
        self,
        db: AsyncSession,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        customer_id: Optional[uuid.UUID] = None,
    ) -> Dict[str, Any]:
        """Aggregate quotation metrics, monthly trends, and customer summary."""
        # 1. Base query for overall totals
        base_query = select(
            func.count(Quotation.id).label("total_quotations"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.DRAFT, 1), else_=0)), 0).label("draft_quotations"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.SENT, 1), else_=0)), 0).label("sent_quotations"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.ACCEPTED, 1), else_=0)), 0).label("accepted_quotations"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.REJECTED, 1), else_=0)), 0).label("rejected_quotations"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.EXPIRED, 1), else_=0)), 0).label("expired_quotations"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.CONVERTED, 1), else_=0)), 0).label("converted_quotations"),
            func.coalesce(func.sum(Quotation.grand_total), 0).label("total_value"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.ACCEPTED, Quotation.grand_total), else_=0)), 0).label("accepted_value"),
            func.coalesce(func.sum(case((Quotation.status == QuotationStatus.CONVERTED, Quotation.grand_total), else_=0)), 0).label("converted_value"),
        ).filter(Quotation.company_id == company_id)

        if from_date:
            base_query = base_query.filter(Quotation.quotation_date >= from_date)
        if to_date:
            base_query = base_query.filter(Quotation.quotation_date <= to_date)
        if customer_id:
            base_query = base_query.filter(Quotation.customer_id == customer_id)

        res = await db.execute(base_query)
        row = res.fetchone()

        # 2. Monthly Summary
        month_expr = func.to_char(Quotation.quotation_date, "YYYY-MM")
        m_query = select(
            month_expr.label("month"),
            func.count(Quotation.id).label("quotation_count"),
            func.coalesce(func.sum(Quotation.grand_total), 0).label("total_amount")
        ).filter(Quotation.company_id == company_id)

        if from_date:
            m_query = m_query.filter(Quotation.quotation_date >= from_date)
        if to_date:
            m_query = m_query.filter(Quotation.quotation_date <= to_date)
        if customer_id:
            m_query = m_query.filter(Quotation.customer_id == customer_id)

        m_query = m_query.group_by(month_expr).order_by(month_expr.desc())
        m_res = await db.execute(m_query)
        monthly = [dict(r._mapping) for r in m_res.all()]

        # 3. Customer-wise Summary
        c_query = select(
            Customer.id.label("customer_id"),
            Customer.customer_name.label("customer_name"),
            func.count(Quotation.id).label("quotation_count"),
            func.coalesce(func.sum(Quotation.grand_total), 0).label("total_amount")
        ).join(Customer, Quotation.customer_id == Customer.id).filter(Quotation.company_id == company_id)

        if from_date:
            c_query = c_query.filter(Quotation.quotation_date >= from_date)
        if to_date:
            c_query = c_query.filter(Quotation.quotation_date <= to_date)
        if customer_id:
            c_query = c_query.filter(Quotation.customer_id == customer_id)

        c_query = c_query.group_by(Customer.id, Customer.customer_name).order_by(func.coalesce(func.sum(Quotation.grand_total), 0).desc())
        c_res = await db.execute(c_query)
        customer_wise = [dict(r._mapping) for r in c_res.all()]

        return {
            "total_quotations": row.total_quotations or 0 if row else 0,
            "draft_quotations": row.draft_quotations or 0 if row else 0,
            "sent_quotations": row.sent_quotations or 0 if row else 0,
            "accepted_quotations": row.accepted_quotations or 0 if row else 0,
            "rejected_quotations": row.rejected_quotations or 0 if row else 0,
            "expired_quotations": row.expired_quotations or 0 if row else 0,
            "converted_quotations": row.converted_quotations or 0 if row else 0,
            "total_value": row.total_value or Decimal("0.00") if row else Decimal("0.00"),
            "accepted_value": row.accepted_value or Decimal("0.00") if row else Decimal("0.00"),
            "converted_value": row.converted_value or Decimal("0.00") if row else Decimal("0.00"),
            "monthly_summary": monthly,
            "customer_wise_summary": customer_wise,
        }
