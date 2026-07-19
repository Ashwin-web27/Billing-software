import csv
import io
from datetime import datetime, timedelta, UTC
from uuid import UUID
from fastapi import HTTPException, status

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from sqlalchemy import select
from app.modules.invoices.models import Invoice
from app.modules.reports.repository import ReportsRepository
from app.modules.reports.schemas import (
    ReportFilters,
    SalesReportResponse,
    SalesReportRow,
    PurchaseReportResponse,
    PurchaseReportRow,
    InventoryReportResponse,
    InventoryReportRow,
    FinancialReportResponse,
    OutstandingRow,
)


class ReportsService:
    def __init__(self, db):
        self.db = db
        self.repo = ReportsRepository(db)

    def _get_period_key(self, date_val: datetime, group_by: str) -> str:
        if group_by == "year":
            return date_val.strftime("%Y")
        elif group_by == "month":
            return date_val.strftime("%Y-%m")
        elif group_by == "week":
            # Start of week (Monday)
            start_of_week = date_val - timedelta(days=date_val.weekday())
            return start_of_week.strftime("%Y-%m-%d")
        else:
            return date_val.strftime("%Y-%m-%d")

    def get_sales_report(self, company_id: UUID, filters: ReportFilters) -> SalesReportResponse:
        invoices = self.repo.get_sales_invoices(company_id, filters)
        invoice_ids = [inv.id for inv in invoices]
        
        payments_sum = self.repo.get_invoice_payments_sum(company_id, invoice_ids)
        credits_sum = self.repo.get_invoice_applied_credits_sum(company_id, invoice_ids)

        grouped = {}
        for inv in invoices:
            period = self._get_period_key(inv.invoice_date, filters.group_by or "day")
            paid = payments_sum.get(inv.id, 0.0)
            applied = credits_sum.get(inv.id, 0.0)
            outstanding = max(float(inv.total_amount) - paid - applied, 0.0)

            if period not in grouped:
                grouped[period] = {
                    "period": period,
                    "invoice_count": 0,
                    "subtotal": 0.0,
                    "discount": 0.0,
                    "cgst": 0.0,
                    "sgst": 0.0,
                    "igst": 0.0,
                    "total_amount": 0.0,
                    "paid_amount": 0.0,
                    "outstanding": 0.0,
                }
            
            grouped[period]["invoice_count"] += 1
            grouped[period]["subtotal"] += float(inv.subtotal)
            grouped[period]["discount"] += float(inv.discount)
            grouped[period]["cgst"] += float(inv.cgst)
            grouped[period]["sgst"] += float(inv.sgst)
            grouped[period]["igst"] += float(inv.igst)
            grouped[period]["total_amount"] += float(inv.total_amount)
            grouped[period]["paid_amount"] += paid
            grouped[period]["outstanding"] += outstanding

        # Convert to response rows
        rows = []
        for period in sorted(grouped.keys()):
            rows.append(SalesReportRow(**grouped[period]))

        # Calculate totals summary
        summary = {
            "total_invoices": sum(r.invoice_count for r in rows),
            "total_subtotal": sum(r.subtotal for r in rows),
            "total_discount": sum(r.discount for r in rows),
            "total_cgst": sum(r.cgst for r in rows),
            "total_sgst": sum(r.sgst for r in rows),
            "total_igst": sum(r.igst for r in rows),
            "total_amount": sum(r.total_amount for r in rows),
            "total_paid": sum(r.paid_amount for r in rows),
            "total_outstanding": sum(r.outstanding for r in rows),
        }

        return SalesReportResponse(data=rows, summary=summary)

    def get_purchase_report(self, company_id: UUID, filters: ReportFilters) -> PurchaseReportResponse:
        pos = self.repo.get_purchase_orders(company_id, filters)

        grouped = {}
        for po in pos:
            period = self._get_period_key(po.po_date, filters.group_by or "day")
            paid = float(po.paid_amount)
            outstanding = float(po.remaining_amount)

            if period not in grouped:
                grouped[period] = {
                    "period": period,
                    "po_count": 0,
                    "total_amount": 0.0,
                    "paid_amount": 0.0,
                    "outstanding": 0.0,
                }
            
            # Calculate total_amount from items
            po_subtotal = sum(float(item.quantity) * float(item.unit_price) for item in po.items)
            po_gst = sum(float(item.quantity) * float(item.unit_price) * (float(item.gst_rate) / 100.0) for item in po.items)
            po_total = po_subtotal + po_gst

            grouped[period]["po_count"] += 1
            grouped[period]["total_amount"] += po_total
            grouped[period]["paid_amount"] += paid
            grouped[period]["outstanding"] += outstanding


        rows = []
        for period in sorted(grouped.keys()):
            rows.append(PurchaseReportRow(**grouped[period]))

        summary = {
            "total_pos": sum(r.po_count for r in rows),
            "total_amount": sum(r.total_amount for r in rows),
            "total_paid": sum(r.paid_amount for r in rows),
            "total_outstanding": sum(r.outstanding for r in rows),
        }

        return PurchaseReportResponse(data=rows, summary=summary)

    def get_inventory_report(self, company_id: UUID, filters: ReportFilters) -> InventoryReportResponse:
        # Fetch stock ledgers within interval
        ledgers = self.repo.get_inventory_stock_ledgers(company_id, filters)
        products = self.repo.get_products(company_id, filters.product_id)

        # Build dictionary for tracking opening stock, stock in, stock out
        # We need to find the stock ledger movements
        prod_map = {}
        for p in products:
            prod_map[p.id] = {
                "product_id": str(p.id),
                "product_name": p.name,
                "sku": p.sku,
                "opening_stock": float(p.opening_stock),
                "stock_in": 0.0,
                "stock_out": 0.0,
                "current_stock": float(p.opening_stock),
                "valuation": 0.0,
                "selling_price": float(p.selling_price)
            }

        # If a start date is filtered, opening stock for the period is opening_stock + movements before start_date
        if filters.start_date:
            before_stmt = (
                select(StockLedger)
                .where(StockLedger.company_id == company_id, StockLedger.created_at < filters.start_date)
            )
            if filters.product_id:
                before_stmt = before_stmt.where(StockLedger.product_id == filters.product_id)
            before_ledgers = self.db.scalars(before_stmt).all()
            for l in before_ledgers:
                if l.product_id in prod_map:
                    prod_map[l.product_id]["opening_stock"] += float(l.quantity_change)
                    prod_map[l.product_id]["current_stock"] += float(l.quantity_change)

        # Apply movements during interval
        for l in ledgers:
            if l.product_id in prod_map:
                change = float(l.quantity_change)
                if change > 0:
                    prod_map[l.product_id]["stock_in"] += change
                else:
                    prod_map[l.product_id]["stock_out"] += abs(change)
                prod_map[l.product_id]["current_stock"] += change

        rows = []
        for pid, data in prod_map.items():
            # Valuation = current_stock * selling_price
            data["valuation"] = data["current_stock"] * data["selling_price"]
            # Exclude pricing/helper field before validation
            selling_price = data.pop("selling_price")
            rows.append(InventoryReportRow(**data))

        summary = {
            "total_products": len(rows),
            "total_stock_value": sum(r.valuation for r in rows),
            "total_qty_in": sum(r.stock_in for r in rows),
            "total_qty_out": sum(r.stock_out for r in rows),
        }

        return InventoryReportResponse(data=rows, summary=summary)

    def get_financial_report(self, company_id: UUID, filters: ReportFilters) -> FinancialReportResponse:
        # Outstanding balance report by Customer
        customers = self.repo.get_customers(company_id)
        
        # Load all invoices that are finalized, overdue or partially paid
        stmt = (
            select(Invoice)
            .where(
                Invoice.company_id == company_id,
                Invoice.deleted_at.is_(None),
                Invoice.status != "draft"
            )
        )
        if filters.customer_id:
            stmt = stmt.where(Invoice.customer_id == filters.customer_id)
        invoices = self.db.scalars(stmt).all()
        invoice_ids = [inv.id for inv in invoices]

        payments_sum = self.repo.get_invoice_payments_sum(company_id, invoice_ids)
        credits_sum = self.repo.get_invoice_applied_credits_sum(company_id, invoice_ids)

        cust_stats = {}
        for c in customers:
            if filters.customer_id and c.id != filters.customer_id:
                continue
            cust_stats[c.id] = {
                "customer_id": str(c.id),
                "customer_name": c.name,
                "total_invoiced": 0.0,
                "total_paid": 0.0,
                "outstanding": 0.0,
                "overdue_count": 0,
            }

        for inv in invoices:
            if inv.customer_id not in cust_stats:
                continue
            paid = payments_sum.get(inv.id, 0.0)
            applied = credits_sum.get(inv.id, 0.0)
            outstanding = max(float(inv.total_amount) - paid - applied, 0.0)

            cust_stats[inv.customer_id]["total_invoiced"] += float(inv.total_amount)
            cust_stats[inv.customer_id]["total_paid"] += paid
            cust_stats[inv.customer_id]["outstanding"] += outstanding
            if inv.status == "overdue":
                cust_stats[inv.customer_id]["overdue_count"] += 1

        rows = [OutstandingRow(**data) for data in cust_stats.values()]

        summary = {
            "total_receivables": sum(r.outstanding for r in rows),
            "total_collected": sum(r.total_paid for r in rows),
            "total_billing": sum(r.total_invoiced for r in rows),
        }

        return FinancialReportResponse(data=rows, summary=summary)

    def export_report_csv(self, company_id: UUID, report_type: str, filters: ReportFilters) -> bytes:
        output = io.StringIO()
        writer = csv.writer(output)

        if report_type == "sales":
            res = self.get_sales_report(company_id, filters)
            writer.writerow(["Period", "Invoices Count", "Subtotal", "Discount", "CGST", "SGST", "IGST", "Total Amount", "Paid Amount", "Outstanding"])
            for r in res.data:
                writer.writerow([r.period, r.invoice_count, r.subtotal, r.discount, r.cgst, r.sgst, r.igst, r.total_amount, r.paid_amount, r.outstanding])
            writer.writerow([])
            writer.writerow(["TOTALS", res.summary["total_invoices"], res.summary["total_subtotal"], res.summary["total_discount"], res.summary["total_cgst"], res.summary["total_sgst"], res.summary["total_igst"], res.summary["total_amount"], res.summary["total_paid"], res.summary["total_outstanding"]])
        elif report_type == "purchases":
            res = self.get_purchase_report(company_id, filters)
            writer.writerow(["Period", "PO Count", "Total Amount", "Paid Amount", "Outstanding"])
            for r in res.data:
                writer.writerow([r.period, r.po_count, r.total_amount, r.paid_amount, r.outstanding])
            writer.writerow([])
            writer.writerow(["TOTALS", res.summary["total_pos"], res.summary["total_amount"], res.summary["total_paid"], res.summary["total_outstanding"]])
        elif report_type == "inventory":
            res = self.get_inventory_report(company_id, filters)
            writer.writerow(["Product ID", "Product Name", "SKU", "Opening Stock", "Stock In", "Stock Out", "Current Stock", "Valuation"])
            for r in res.data:
                writer.writerow([r.product_id, r.product_name, r.sku, r.opening_stock, r.stock_in, r.stock_out, r.current_stock, r.valuation])
            writer.writerow([])
            writer.writerow(["TOTALS", res.summary["total_products"], "", "", "", "", "", res.summary["total_stock_value"]])
        elif report_type == "financial":
            res = self.get_financial_report(company_id, filters)
            writer.writerow(["Customer ID", "Customer Name", "Total Invoiced", "Total Paid", "Outstanding Balance", "Overdue Invoices"])
            for r in res.data:
                writer.writerow([r.customer_id, r.customer_name, r.total_invoiced, r.total_paid, r.outstanding, r.overdue_count])
            writer.writerow([])
            writer.writerow(["TOTALS", "", res.summary["total_billing"], res.summary["total_collected"], res.summary["total_receivables"], ""])

        return output.getvalue().encode("utf-8")

    def export_report_pdf(self, company_id: UUID, report_type: str, filters: ReportFilters) -> bytes:
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            'ReportTitle',
            parent=styles['Heading1'],
            fontSize=18,
            textColor=colors.HexColor('#1E293B'),
            spaceAfter=12
        )
        header_style = ParagraphStyle(
            'TableHeader',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=9,
            textColor=colors.white
        )
        cell_style = ParagraphStyle(
            'TableCell',
            parent=styles['Normal'],
            fontSize=8,
            textColor=colors.HexColor('#334155')
        )
        total_cell_style = ParagraphStyle(
            'TotalTableCell',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8,
            textColor=colors.HexColor('#1E293B')
        )

        story = []
        story.append(Paragraph(f"{report_type.capitalize()} Report", title_style))
        story.append(Paragraph(f"Generated at: {datetime.now(UTC).strftime('%Y-%m-%d %H:%M:%S UTC')}", cell_style))
        story.append(Spacer(1, 15))

        if report_type == "sales":
            res = self.get_sales_report(company_id, filters)
            headers = ["Period", "Invoices", "Subtotal", "Discount", "CGST", "SGST", "IGST", "Total", "Paid", "Outstanding"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.period, cell_style),
                    Paragraph(str(r.invoice_count), cell_style),
                    Paragraph(f"₹{r.subtotal:.2f}", cell_style),
                    Paragraph(f"₹{r.discount:.2f}", cell_style),
                    Paragraph(f"₹{r.cgst:.2f}", cell_style),
                    Paragraph(f"₹{r.sgst:.2f}", cell_style),
                    Paragraph(f"₹{r.igst:.2f}", cell_style),
                    Paragraph(f"₹{r.total_amount:.2f}", cell_style),
                    Paragraph(f"₹{r.paid_amount:.2f}", cell_style),
                    Paragraph(f"₹{r.outstanding:.2f}", cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph(str(res.summary["total_invoices"]), total_cell_style),
                Paragraph(f"₹{res.summary['total_subtotal']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_discount']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_cgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_sgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_igst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_amount']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_paid']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_outstanding']:.2f}", total_cell_style),
            ])
            table = Table(rows, colWidths=[65, 45, 55, 50, 45, 45, 45, 60, 60, 70])

        elif report_type == "purchases":
            res = self.get_purchase_report(company_id, filters)
            headers = ["Period", "PO Count", "Total Amount", "Paid Amount", "Outstanding"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.period, cell_style),
                    Paragraph(str(r.po_count), cell_style),
                    Paragraph(f"₹{r.total_amount:.2f}", cell_style),
                    Paragraph(f"₹{r.paid_amount:.2f}", cell_style),
                    Paragraph(f"₹{r.outstanding:.2f}", cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph(str(res.summary["total_pos"]), total_cell_style),
                Paragraph(f"₹{res.summary['total_amount']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_paid']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_outstanding']:.2f}", total_cell_style),
            ])
            table = Table(rows, colWidths=[100, 80, 120, 120, 120])

        elif report_type == "inventory":
            res = self.get_inventory_report(company_id, filters)
            headers = ["SKU", "Product Name", "Opening Stock", "Stock In", "Stock Out", "Current Stock", "Valuation"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.sku, cell_style),
                    Paragraph(r.product_name, cell_style),
                    Paragraph(f"{r.opening_stock:.2f}", cell_style),
                    Paragraph(f"{r.stock_in:.2f}", cell_style),
                    Paragraph(f"{r.stock_out:.2f}", cell_style),
                    Paragraph(f"{r.current_stock:.2f}", cell_style),
                    Paragraph(f"₹{r.valuation:.2f}", cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph(f"Products: {res.summary['total_products']}", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph(f"{res.summary['total_qty_in']:.2f}", total_cell_style),
                Paragraph(f"{res.summary['total_qty_out']:.2f}", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph(f"₹{res.summary['total_stock_value']:.2f}", total_cell_style),
            ])
            table = Table(rows, colWidths=[80, 150, 70, 60, 60, 70, 100])

        elif report_type == "financial":
            res = self.get_financial_report(company_id, filters)
            headers = ["Customer Name", "Total Invoiced", "Total Paid", "Outstanding Balance", "Overdue Invoices"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.customer_name, cell_style),
                    Paragraph(f"₹{r.total_invoiced:.2f}", cell_style),
                    Paragraph(f"₹{r.total_paid:.2f}", cell_style),
                    Paragraph(f"₹{r.outstanding:.2f}", cell_style),
                    Paragraph(str(r.overdue_count), cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph(f"₹{res.summary['total_billing']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_collected']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_receivables']:.2f}", total_cell_style),
                Paragraph("", total_cell_style),
            ])
            table = Table(rows, colWidths=[160, 95, 95, 110, 80])

        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E293B')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('ROWBACKGROUNDS', (0, 1), (-1, -2), [colors.white, colors.HexColor('#F8FAFC')]),
            ('LINEBELOW', (0, -1), (-1, -1), 1.5, colors.HexColor('#1E293B')),
            ('LINEBELOW', (0, 0), (-1, 0), 1, colors.HexColor('#1E293B')),
        ]))
        story.append(table)
        doc.build(story)
        pdf_bytes = buffer.getvalue()
        buffer.close()
        return pdf_bytes
