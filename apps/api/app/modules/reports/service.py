import csv
import io
import uuid
from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.logging import get_logger
from app.db.base import InvoiceStatus, PaymentMethod
from app.modules.reports.repository import ReportRepository
from app.modules.reports.schemas import (
    CategoryExpenseSummary,
    ChartDataPoint,
    CustomerReportItem,
    ExpenseReportResponse,
    GstReportResponse,
    InventoryReportResponse,
    InventoryValueInfo,
    MonthlyExpenseSummary,
    MonthlyPurchaseSummary,
    PaymentMethodSummary,
    PaymentReportResponse,
    ProductSalesSpeed,
    ProductStockInfo,
    ProfitLossReportResponse,
    PurchaseReportResponse,
    SalesReportResponse,
    StockMovementInfo,
    VendorPurchaseSummary,
    VendorReportItem,
    QuotationReportResponse,
)

logger = get_logger(__name__)


class ReportService:
    """
    Service layer for all analytics and reporting operations.

    Responsibilities:
    - Delegate aggregation queries to ReportRepository
    - Format typed Pydantic responses
    - Generate CSV / Excel-HTML / PDF-text export buffers
    """

    def __init__(self) -> None:
        self.repo = ReportRepository()

    # ------------------------------------------------------------------
    # Report endpoints
    # ------------------------------------------------------------------

    async def get_sales_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        customer_id: Optional[uuid.UUID] = None,
        status: Optional[InvoiceStatus] = None,
    ) -> SalesReportResponse:
        logger.info("sales_report_requested", company_id=str(company_id))
        raw = await self.repo.get_sales_report(
            db, company_id, from_date=from_date, to_date=to_date,
            customer_id=customer_id, status=status,
        )
        return SalesReportResponse(**raw)

    async def get_purchase_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        vendor_id: Optional[uuid.UUID] = None,
    ) -> PurchaseReportResponse:
        logger.info("purchase_report_requested", company_id=str(company_id))
        raw = await self.repo.get_purchase_report(
            db, company_id, from_date=from_date, to_date=to_date,
            vendor_id=vendor_id,
        )
        return PurchaseReportResponse(
            purchase_count=raw["purchase_count"],
            total_purchase_value=raw["total_purchase_value"],
            gst_paid=raw["gst_paid"],
            vendor_wise_summary=[VendorPurchaseSummary(**v) for v in raw["vendor_wise_summary"]],
            monthly_summary=[MonthlyPurchaseSummary(**m) for m in raw["monthly_summary"]],
        )

    async def get_inventory_report(
        self, db: AsyncSession,
    ) -> InventoryReportResponse:
        logger.info("inventory_report_requested")
        raw = await self.repo.get_inventory_report(db)
        return InventoryReportResponse(
            current_stock=[ProductStockInfo(**p) for p in raw["current_stock"]],
            inventory_value=[InventoryValueInfo(**p) for p in raw["inventory_value"]],
            stock_movements=[StockMovementInfo(**m) for m in raw["stock_movements"]],
            low_stock_products=[ProductStockInfo(**p) for p in raw["low_stock_products"]],
            out_of_stock_products=[ProductStockInfo(**p) for p in raw["out_of_stock_products"]],
            fast_moving_products=[ProductSalesSpeed(**p) for p in raw["fast_moving_products"]],
            slow_moving_products=[ProductSalesSpeed(**p) for p in raw["slow_moving_products"]],
        )

    async def get_customer_report(
        self, db: AsyncSession, *, company_id: uuid.UUID,
    ) -> List[CustomerReportItem]:
        logger.info("customer_report_requested", company_id=str(company_id))
        rows = await self.repo.get_customer_report(db, company_id)
        return [CustomerReportItem(**r) for r in rows]

    async def get_vendor_report(
        self, db: AsyncSession, *, company_id: uuid.UUID,
    ) -> List[VendorReportItem]:
        logger.info("vendor_report_requested", company_id=str(company_id))
        rows = await self.repo.get_vendor_report(db, company_id)
        return [VendorReportItem(**r) for r in rows]

    async def get_expense_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        category: Optional[str] = None,
    ) -> ExpenseReportResponse:
        logger.info("expense_report_requested", company_id=str(company_id))
        raw = await self.repo.get_expense_report(
            db, company_id, from_date=from_date, to_date=to_date,
            category=category,
        )
        return ExpenseReportResponse(
            category_wise_expenses=[CategoryExpenseSummary(**c) for c in raw["category_wise_expenses"]],
            monthly_expenses=[MonthlyExpenseSummary(**m) for m in raw["monthly_expenses"]],
            expense_trends=[ChartDataPoint(**t) for t in raw["expense_trends"]],
        )

    async def get_gst_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        period: str = "monthly",
        year: Optional[int] = None,
        month_or_quarter: Optional[int] = None,
    ) -> GstReportResponse:
        logger.info("gst_report_requested", company_id=str(company_id), period=period)
        raw = await self.repo.get_gst_report(
            db, company_id, period=period, year=year,
            month_or_quarter=month_or_quarter,
        )
        return GstReportResponse(
            cgst_collected=raw["cgst_collected"],
            sgst_collected=raw["sgst_collected"],
            igst_collected=raw["igst_collected"],
            gst_paid=raw["gst_paid"],
            net_gst_liability=raw["net_gst_liability"],
            tax_summary=[ChartDataPoint(**t) for t in raw["tax_summary"]],
        )

    async def get_payment_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        method: Optional[PaymentMethod] = None,
    ) -> PaymentReportResponse:
        logger.info("payment_report_requested", company_id=str(company_id))
        raw = await self.repo.get_payment_report(
            db, company_id, from_date=from_date, to_date=to_date,
            method=method,
        )
        return PaymentReportResponse(
            received_payments=raw["received_payments"],
            pending_payments=raw["pending_payments"],
            overdue_payments=raw["overdue_payments"],
            collection_trends=[ChartDataPoint(**t) for t in raw["collection_trends"]],
            payment_method_summary=[PaymentMethodSummary(**m) for m in raw["payment_method_summary"]],
        )

    async def get_profit_loss(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> ProfitLossReportResponse:
        logger.info("profit_loss_report_requested", company_id=str(company_id))
        raw = await self.repo.get_profit_loss(
            db, company_id, from_date=from_date, to_date=to_date,
        )
        return ProfitLossReportResponse(**raw)

    async def get_chart_data(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        chart_name: str,
    ) -> List[ChartDataPoint]:
        logger.info("chart_data_requested", chart_name=chart_name)
        rows = await self.repo.get_chart_data(db, company_id, chart_name)
        return [ChartDataPoint(**r) for r in rows]

    async def get_quotation_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        customer_id: Optional[uuid.UUID] = None,
    ) -> QuotationReportResponse:
        logger.info(
            "quotation_report_requested",
            company_id=str(company_id),
            from_date=from_date,
            to_date=to_date,
            customer_id=customer_id,
        )
        raw = await self.repo.get_quotation_report(
            db,
            company_id=company_id,
            from_date=from_date,
            to_date=to_date,
            customer_id=customer_id,
        )
        return QuotationReportResponse(**raw)

    # ------------------------------------------------------------------
    # Export utilities
    # ------------------------------------------------------------------

    def _rows_to_csv(self, headers: List[str], rows: List[Dict[str, Any]]) -> bytes:
        """Generate a CSV byte buffer from headers and row dicts."""
        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=headers, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({h: row.get(h, "") for h in headers})
        return buf.getvalue().encode("utf-8")

    def _rows_to_excel_html(self, title: str, headers: List[str], rows: List[Dict[str, Any]]) -> bytes:
        """
        Generate an XML Spreadsheet 2003 (Excel-compatible HTML) byte buffer.
        Opens cleanly in Microsoft Excel without requiring openpyxl.
        """
        lines = [
            '<?xml version="1.0"?>',
            '<?mso-application progid="Excel.Sheet"?>',
            '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"',
            ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
            f'<Worksheet ss:Name="{title}">',
            "<Table>",
            "<Row>",
        ]
        for h in headers:
            lines.append(f'<Cell><Data ss:Type="String">{h}</Data></Cell>')
        lines.append("</Row>")
        for row in rows:
            lines.append("<Row>")
            for h in headers:
                val = row.get(h, "")
                if isinstance(val, (int, float, Decimal)):
                    lines.append(f'<Cell><Data ss:Type="Number">{val}</Data></Cell>')
                else:
                    lines.append(f'<Cell><Data ss:Type="String">{val}</Data></Cell>')
            lines.append("</Row>")
        lines.append("</Table>")
        lines.append("</Worksheet>")
        lines.append("</Workbook>")
        return "\n".join(lines).encode("utf-8")

    def _rows_to_pdf_text(self, title: str, headers: List[str], rows: List[Dict[str, Any]]) -> bytes:
        """
        Generate a structured plain-text report (PDF-style) byte buffer.
        Uses fixed-width formatting for readability.
        """
        col_widths = {}
        for h in headers:
            col_widths[h] = max(len(h), 12)
            for row in rows:
                val_len = len(str(row.get(h, "")))
                if val_len > col_widths[h]:
                    col_widths[h] = min(val_len, 30)

        lines: List[str] = []
        total_width = sum(col_widths.values()) + (len(headers) - 1) * 3
        lines.append("=" * total_width)
        lines.append(title.center(total_width))
        lines.append("=" * total_width)

        # Header row
        header_line = " | ".join(h.ljust(col_widths[h]) for h in headers)
        lines.append(header_line)
        lines.append("-" * total_width)

        # Data rows
        for row in rows:
            data_line = " | ".join(
                str(row.get(h, "")).ljust(col_widths[h])[:col_widths[h]]
                for h in headers
            )
            lines.append(data_line)

        lines.append("=" * total_width)
        lines.append(f"Total Records: {len(rows)}")
        lines.append("")

        return "\n".join(lines).encode("utf-8")

    async def export_report(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        report_type: str,
        export_format: str,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
    ) -> tuple[bytes, str, str]:
        """
        Generate an export buffer for the requested report type and format.

        Returns: (content_bytes, content_type, filename)
        """
        logger.info(
            "export_requested",
            report_type=report_type,
            export_format=export_format,
            company_id=str(company_id),
        )

        # Gather data based on report_type
        title = report_type.replace("-", " ").title()
        headers: List[str] = []
        rows: List[Dict[str, Any]] = []

        if report_type == "sales":
            raw = await self.repo.get_sales_report(db, company_id, from_date=from_date, to_date=to_date)
            headers = ["invoice_count", "total_sales", "gst_collected", "discount", "net_revenue"]
            rows = [raw]

        elif report_type == "purchases":
            raw = await self.repo.get_purchase_report(db, company_id, from_date=from_date, to_date=to_date)
            headers = ["vendor_id", "vendor_name", "purchase_count", "total_amount"]
            rows = raw.get("vendor_wise_summary", [])

        elif report_type == "customers":
            raw_list = await self.repo.get_customer_report(db, company_id)
            headers = ["customer_id", "customer_name", "invoice_count", "total_sales", "outstanding_balance", "last_purchase_date"]
            rows = raw_list

        elif report_type == "vendors":
            raw_list = await self.repo.get_vendor_report(db, company_id)
            headers = ["vendor_id", "vendor_name", "po_count", "total_purchases", "pending_pos_count"]
            rows = raw_list

        elif report_type == "expenses":
            raw = await self.repo.get_expense_report(db, company_id, from_date=from_date, to_date=to_date)
            headers = ["category", "total_amount"]
            rows = raw.get("category_wise_expenses", [])

        elif report_type == "gst":
            raw = await self.repo.get_gst_report(db, company_id)
            headers = ["label", "value"]
            rows = raw.get("tax_summary", [])

        elif report_type == "payments":
            raw = await self.repo.get_payment_report(db, company_id, from_date=from_date, to_date=to_date)
            headers = ["method", "total_amount"]
            rows = raw.get("payment_method_summary", [])

        elif report_type == "profit-loss":
            raw = await self.repo.get_profit_loss(db, company_id, from_date=from_date, to_date=to_date)
            headers = ["revenue", "purchase_cost", "expenses", "gross_profit", "net_profit"]
            rows = [raw]

        else:
            headers = ["info"]
            rows = [{"info": "No data available for this report type."}]

        # Generate the buffer
        if export_format == "csv":
            content = self._rows_to_csv(headers, rows)
            return content, "text/csv", f"{report_type}_report.csv"
        elif export_format == "excel":
            content = self._rows_to_excel_html(title, headers, rows)
            return content, "application/vnd.ms-excel", f"{report_type}_report.xls"
        else:  # pdf
            content = self._rows_to_pdf_text(title, headers, rows)
            return content, "text/plain", f"{report_type}_report.txt"
