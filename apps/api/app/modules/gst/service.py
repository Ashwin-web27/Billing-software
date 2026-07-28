import csv
import io
from datetime import datetime, timezone
UTC = timezone.utc
from uuid import UUID
from fastapi import HTTPException, status

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from app.db.models.company import Company
from app.modules.gst.repository import GSTRepository
from app.modules.gst.schemas import (
    GSTFilters,
    GSTR1Response,
    GSTR1Row,
    GSTR2Response,
    GSTR2Row,
    GSTR2GroupedRow,
    StateSummaryRow,
    HSNSummaryResponse,
    HSNSummaryRow,
    GSTSummaryResponse,
)


class GSTService:
    def __init__(self, db):
        self.db = db
        self.repo = GSTRepository(db)

    def _get_company_state(self, company_id: UUID) -> str:
        company = self.db.get(Company, company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found."}
            )
        return company.state

    def get_gstr1(self, company_id: UUID, filters: GSTFilters) -> GSTR1Response:
        invoices = self.repo.get_finalized_invoices(company_id, filters)
        company_state = self._get_company_state(company_id)

        rows = []
        for inv in invoices:
            taxable = float(inv.subtotal) - float(inv.discount)
            rows.append(GSTR1Row(
                invoiceNumber=inv.invoice_number or "N/A",
                invoiceDate=inv.invoice_date,
                customerName=inv.customer.name,
                customerGstin=inv.customer.gstin,
                placeOfSupply=inv.place_of_supply,
                taxableValue=taxable,
                cgst=float(inv.cgst),
                sgst=float(inv.sgst),
                igst=float(inv.igst),
                totalAmount=float(inv.total_amount)
            ))

        b2b = [r for r in rows if r.customer_gstin and r.customer_gstin.strip()]
        b2c = [r for r in rows if not r.customer_gstin or not r.customer_gstin.strip()]
        
        hsn_summary = self.get_hsn_summary(company_id, filters).data

        state_map = {}
        for r in rows:
            state = r.place_of_supply.strip()
            is_intra = state.lower() == company_state.lower()
            supply_type = "Intra-state" if is_intra else "Inter-state"
            key = (state, supply_type)
            if key not in state_map:
                state_map[key] = {
                    "state": state,
                    "supplyType": supply_type,
                    "taxableValue": 0.0,
                    "cgst": 0.0,
                    "sgst": 0.0,
                    "igst": 0.0,
                    "totalAmount": 0.0
                }
            state_map[key]["taxableValue"] += r.taxable_value
            state_map[key]["cgst"] += r.cgst
            state_map[key]["sgst"] += r.sgst
            state_map[key]["igst"] += r.igst
            state_map[key]["totalAmount"] += r.total_amount

        state_summary = [StateSummaryRow(**s) for s in state_map.values()]

        summary = {
            "total_invoices": len(rows),
            "total_taxable_value": sum(r.taxable_value for r in rows),
            "total_cgst": sum(r.cgst for r in rows),
            "total_sgst": sum(r.sgst for r in rows),
            "total_igst": sum(r.igst for r in rows),
            "total_amount": sum(r.total_amount for r in rows),
        }

        return GSTR1Response(
            data=rows,
            b2b=b2b,
            b2c=b2c,
            hsn_summary=hsn_summary,
            state_summary=state_summary,
            summary=summary
        )

    def get_gstr2(self, company_id: UUID, filters: GSTFilters) -> GSTR2Response:
        pos = self.repo.get_non_draft_purchase_orders(company_id, filters)
        company_state = self._get_company_state(company_id)

        rows = []
        for po in pos:
            subtotal = sum(float(item.quantity) * float(item.unit_price) for item in po.items)
            gst_total = sum(float(item.quantity) * float(item.unit_price) * (float(item.gst_rate) / 100.0) for item in po.items)
            total_amount = subtotal + gst_total

            if po.vendor.state.lower().strip() == company_state.lower().strip():
                cgst = gst_total / 2.0
                sgst = gst_total / 2.0
                igst = 0.0
            else:
                cgst = 0.0
                sgst = 0.0
                igst = gst_total

            rows.append(GSTR2Row(
                poNumber=po.po_number,
                poDate=po.po_date,
                vendorName=po.vendor.name,
                vendorGstin=po.vendor.gstin,
                state=po.vendor.state,
                taxableValue=subtotal,
                cgst=cgst,
                sgst=sgst,
                igst=igst,
                totalAmount=total_amount
            ))

        grouped_map = {}
        for po in pos:
            v_gstin = po.vendor.gstin or "Unregistered"
            v_name = po.vendor.name
            is_intra = po.vendor.state.lower().strip() == company_state.lower().strip()
            tax_type = "CGST+SGST" if is_intra else "IGST"
            
            for item in po.items:
                hsn = item.product.hsn_sac_code or "N/A"
                key = (v_gstin, hsn, tax_type)
                qty = float(item.quantity)
                price = float(item.unit_price)
                taxable = qty * price
                tax = taxable * (float(item.gst_rate) / 100.0)
                
                if is_intra:
                    cgst = tax / 2.0
                    sgst = tax / 2.0
                    igst = 0.0
                else:
                    cgst = 0.0
                    sgst = 0.0
                    igst = tax
                total = taxable + tax
                
                if key not in grouped_map:
                    grouped_map[key] = {
                        "vendorGstin": po.vendor.gstin,
                        "vendorName": v_name,
                        "hsnSacCode": hsn,
                        "taxType": tax_type,
                        "taxableValue": 0.0,
                        "cgst": 0.0,
                        "sgst": 0.0,
                        "igst": 0.0,
                        "totalAmount": 0.0
                    }
                grouped_map[key]["taxableValue"] += taxable
                grouped_map[key]["cgst"] += cgst
                grouped_map[key]["sgst"] += sgst
                grouped_map[key]["igst"] += igst
                grouped_map[key]["totalAmount"] += total
                
        grouped_data = [GSTR2GroupedRow(**g) for g in grouped_map.values()]

        hsn_map = {}
        for po in pos:
            is_intra = po.vendor.state.lower().strip() == company_state.lower().strip()
            for item in po.items:
                code = item.product.hsn_sac_code or "N/A"
                qty = float(item.quantity)
                price = float(item.unit_price)
                taxable = qty * price
                tax = taxable * (float(item.gst_rate) / 100.0)
                
                if is_intra:
                    cgst = tax / 2.0
                    sgst = tax / 2.0
                    igst = 0.0
                else:
                    cgst = 0.0
                    sgst = 0.0
                    igst = tax
                total = taxable + tax
                
                if code not in hsn_map:
                    hsn_map[code] = {
                        "hsn_sac_code": code,
                        "description": item.product.name,
                        "uom": item.product.unit_of_measure,
                        "total_quantity": 0.0,
                        "total_value": 0.0,
                        "taxable_value": 0.0,
                        "cgst": 0.0,
                        "sgst": 0.0,
                        "igst": 0.0,
                        "total_amount": 0.0,
                    }
                hsn_map[code]["total_quantity"] += qty
                hsn_map[code]["total_value"] += total
                hsn_map[code]["taxable_value"] += taxable
                hsn_map[code]["cgst"] += cgst
                hsn_map[code]["sgst"] += sgst
                hsn_map[code]["igst"] += igst
                hsn_map[code]["total_amount"] += total
        hsn_summary = [HSNSummaryRow(**h) for h in hsn_map.values()]

        summary = {
            "total_pos": len(rows),
            "total_taxable_value": sum(r.taxable_value for r in rows),
            "total_cgst": sum(r.cgst for r in rows),
            "total_sgst": sum(r.sgst for r in rows),
            "total_igst": sum(r.igst for r in rows),
            "total_amount": sum(r.total_amount for r in rows),
        }

        return GSTR2Response(
            data=rows,
            grouped_data=grouped_data,
            hsn_summary=hsn_summary,
            summary=summary
        )

    def get_hsn_summary(self, company_id: UUID, filters: GSTFilters) -> HSNSummaryResponse:
        invoices = self.repo.get_finalized_invoices(company_id, filters)

        hsn_map = {}
        for inv in invoices:
            is_interstate = float(inv.igst) > 0.0

            for item in inv.items:
                code = item.product.hsn_sac_code or "N/A"
                qty = float(item.quantity)
                tax = float(item.tax_amount)
                item_subtotal = qty * float(item.unit_price) - float(item.discount)
                item_total = item_subtotal + tax

                if is_interstate:
                    cgst = 0.0
                    sgst = 0.0
                    igst = tax
                else:
                    cgst = tax / 2.0
                    sgst = tax / 2.0
                    igst = 0.0

                if code not in hsn_map:
                    hsn_map[code] = {
                        "hsn_sac_code": code,
                        "description": item.product.name,
                        "uom": item.product.unit_of_measure,
                        "total_quantity": 0.0,
                        "total_value": 0.0,
                        "taxable_value": 0.0,
                        "cgst": 0.0,
                        "sgst": 0.0,
                        "igst": 0.0,
                        "total_amount": 0.0,
                    }

                hsn_map[code]["total_quantity"] += qty
                hsn_map[code]["total_value"] += item_total
                hsn_map[code]["taxable_value"] += item_subtotal
                hsn_map[code]["cgst"] += cgst
                hsn_map[code]["sgst"] += sgst
                hsn_map[code]["igst"] += igst
                hsn_map[code]["total_amount"] += item_total

        rows = [HSNSummaryRow(**data) for data in hsn_map.values()]

        summary = {
            "total_hsn_codes": len(rows),
            "total_quantity": sum(r.total_quantity for r in rows),
            "total_taxable_value": sum(r.taxable_value for r in rows),
            "total_cgst": sum(r.cgst for r in rows),
            "total_sgst": sum(r.sgst for r in rows),
            "total_igst": sum(r.igst for r in rows),
            "total_amount": sum(r.total_amount for r in rows),
        }

        return HSNSummaryResponse(data=rows, summary=summary)

    def get_summary(self, company_id: UUID, filters: GSTFilters) -> GSTSummaryResponse:
        gstr1 = self.get_gstr1(company_id, filters)
        gstr2 = self.get_gstr2(company_id, filters)

        sales_taxable = gstr1.summary["total_taxable_value"]
        sales_cgst = gstr1.summary["total_cgst"]
        sales_sgst = gstr1.summary["total_sgst"]
        sales_igst = gstr1.summary["total_igst"]
        sales_gst = sales_cgst + sales_sgst + sales_igst

        purchase_taxable = gstr2.summary["total_taxable_value"]
        purchase_cgst = gstr2.summary["total_cgst"]
        purchase_sgst = gstr2.summary["total_sgst"]
        purchase_igst = gstr2.summary["total_igst"]
        purchase_gst = purchase_cgst + purchase_sgst + purchase_igst

        net_cgst = max(sales_cgst - purchase_cgst, 0.0)
        net_sgst = max(sales_sgst - purchase_sgst, 0.0)
        net_igst = max(sales_igst - purchase_igst, 0.0)
        net_total = net_cgst + net_sgst + net_igst

        return GSTSummaryResponse(
            totalSalesTaxable=sales_taxable,
            totalSalesCgst=sales_cgst,
            totalSalesSgst=sales_sgst,
            totalSalesIgst=sales_igst,
            totalSalesGst=sales_gst,
            totalPurchaseTaxable=purchase_taxable,
            totalPurchaseCgst=purchase_cgst,
            totalPurchaseSgst=purchase_sgst,
            totalPurchaseIgst=purchase_igst,
            totalPurchaseGst=purchase_gst,
            netCgstLiability=net_cgst,
            netSgstLiability=net_sgst,
            netIgstLiability=net_igst,
            netTotalLiability=net_total
        )

    def export_gst_csv(self, company_id: UUID, report_type: str, filters: GSTFilters | None = None) -> tuple[bytes, str]:
        if filters is None:
            filters = GSTFilters()
        if report_type not in ["gstr1", "gstr2", "hsn"]:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid report type '{report_type}'.")
        output = io.StringIO()
        writer = csv.writer(output)

        if report_type == "gstr1":
            res = self.get_gstr1(company_id, filters)
            
            writer.writerow(["--- GSTR-1 OUTWARD SUPPLIES ---"])
            writer.writerow([])
            
            writer.writerow(["B2B SECTION (Registered Invoices)"])
            writer.writerow(["Invoice Number", "Invoice Date", "Customer Name", "Customer GSTIN", "Place of Supply", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.b2b:
                writer.writerow([r.invoice_number, r.invoice_date.strftime("%Y-%m-%d"), r.customer_name, r.customer_gstin, r.place_of_supply, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["B2C SECTION (Unregistered Invoices)"])
            writer.writerow(["Invoice Number", "Invoice Date", "Customer Name", "Place of Supply", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.b2c:
                writer.writerow([r.invoice_number, r.invoice_date.strftime("%Y-%m-%d"), r.customer_name, r.place_of_supply, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["HSN SUMMARY SECTION"])
            writer.writerow(["HSN/SAC", "Description", "UOM", "Total Quantity", "Total Value", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.hsn_summary:
                writer.writerow([r.hsn_sac_code, r.description or "", r.uom, r.total_quantity, r.total_value, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["STATE SUMMARY SECTION"])
            writer.writerow(["State", "Supply Type", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.state_summary:
                writer.writerow([r.state, r.supply_type, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["SUMMARY TOTALS"])
            writer.writerow(["Total Invoices", "Total Taxable Value", "Total CGST", "Total SGST", "Total IGST", "Total Amount"])
            writer.writerow([res.summary["total_invoices"], res.summary["total_taxable_value"], res.summary["total_cgst"], res.summary["total_sgst"], res.summary["total_igst"], res.summary["total_amount"]])
        
        elif report_type == "gstr2":
            res = self.get_gstr2(company_id, filters)
            
            writer.writerow(["--- GSTR-2 INWARD SUPPLIES ---"])
            writer.writerow([])
            
            writer.writerow(["INWARD SUPPLIES DETAILS (POs)"])
            writer.writerow(["PO Number", "PO Date", "Vendor Name", "Vendor GSTIN", "State", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.data:
                writer.writerow([r.po_number, r.po_date.strftime("%Y-%m-%d"), r.vendor_name, r.vendor_gstin or "N/A", r.state, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["GROUPED BY VENDOR, HSN, & TAX TYPE"])
            writer.writerow(["Vendor GSTIN", "Vendor Name", "HSN/SAC", "Tax Type", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.grouped_data:
                writer.writerow([r.vendor_gstin or "N/A", r.vendor_name, r.hsn_sac_code, r.tax_type, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["HSN SUMMARY SECTION"])
            writer.writerow(["HSN/SAC", "Description", "UOM", "Total Quantity", "Total Value", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.hsn_summary:
                writer.writerow([r.hsn_sac_code, r.description or "", r.uom, r.total_quantity, r.total_value, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])

            writer.writerow(["SUMMARY TOTALS"])
            writer.writerow(["Total POs", "Total Taxable Value", "Total CGST", "Total SGST", "Total IGST", "Total Amount"])
            writer.writerow([res.summary["total_pos"], res.summary["total_taxable_value"], res.summary["total_cgst"], res.summary["total_sgst"], res.summary["total_igst"], res.summary["total_amount"]])

        elif report_type == "hsn":
            res = self.get_hsn_summary(company_id, filters)
            writer.writerow(["HSN/SAC", "Description", "UOM", "Total Quantity", "Total Value", "Taxable Value", "CGST", "SGST", "IGST", "Total Amount"])
            for r in res.data:
                writer.writerow([r.hsn_sac_code, r.description or "", r.uom, r.total_quantity, r.total_value, r.taxable_value, r.cgst, r.sgst, r.igst, r.total_amount])
            writer.writerow([])
            writer.writerow(["TOTALS", "", "", res.summary["total_quantity"], "", res.summary["total_taxable_value"], res.summary["total_cgst"], res.summary["total_sgst"], res.summary["total_igst"], res.summary["total_amount"]])

        filename = f"{report_type}_report.csv" if report_type != "hsn" else "hsn_summary.csv"
        return output.getvalue().encode("utf-8"), filename

    def export_gst_pdf(self, company_id: UUID, report_type: str, filters: GSTFilters | None = None) -> tuple[bytes, str]:
        if filters is None:
            filters = GSTFilters()
        if report_type not in ["gstr1", "gstr2", "hsn"]:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid report type '{report_type}'.")
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        styles = getSampleStyleSheet()

        title_style = ParagraphStyle(
            'GSTReportTitle',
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
        story.append(Paragraph(f"GST {report_type.upper()} Report", title_style))
        story.append(Spacer(1, 15))

        if report_type == "gstr1":
            res = self.get_gstr1(company_id, filters)
            headers = ["Inv No", "Date", "Customer", "GSTIN", "Supply", "Taxable", "CGST", "SGST", "IGST", "Total"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.invoice_number, cell_style),
                    Paragraph(r.invoice_date.strftime("%Y-%m-%d"), cell_style),
                    Paragraph(r.customer_name, cell_style),
                    Paragraph(r.customer_gstin or "N/A", cell_style),
                    Paragraph(r.place_of_supply, cell_style),
                    Paragraph(f"₹{r.taxable_value:.2f}", cell_style),
                    Paragraph(f"₹{r.cgst:.2f}", cell_style),
                    Paragraph(f"₹{r.sgst:.2f}", cell_style),
                    Paragraph(f"₹{r.igst:.2f}", cell_style),
                    Paragraph(f"₹{r.total_amount:.2f}", cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph(f"₹{res.summary['total_taxable_value']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_cgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_sgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_igst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_amount']:.2f}", total_cell_style),
            ])
            table = Table(rows, colWidths=[55, 50, 80, 70, 50, 55, 45, 45, 45, 65])

        elif report_type == "gstr2":
            res = self.get_gstr2(company_id, filters)
            headers = ["PO No", "Date", "Vendor", "GSTIN", "State", "Taxable", "CGST", "SGST", "IGST", "Total"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.po_number, cell_style),
                    Paragraph(r.po_date.strftime("%Y-%m-%d"), cell_style),
                    Paragraph(r.vendor_name, cell_style),
                    Paragraph(r.vendor_gstin or "N/A", cell_style),
                    Paragraph(r.state, cell_style),
                    Paragraph(f"₹{r.taxable_value:.2f}", cell_style),
                    Paragraph(f"₹{r.cgst:.2f}", cell_style),
                    Paragraph(f"₹{r.sgst:.2f}", cell_style),
                    Paragraph(f"₹{r.igst:.2f}", cell_style),
                    Paragraph(f"₹{r.total_amount:.2f}", cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph(f"₹{res.summary['total_taxable_value']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_cgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_sgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_igst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_amount']:.2f}", total_cell_style),
            ])
            table = Table(rows, colWidths=[55, 50, 80, 70, 50, 55, 45, 45, 45, 65])

        elif report_type == "hsn":
            res = self.get_hsn_summary(company_id, filters)
            headers = ["HSN/SAC", "Description", "UOM", "Quantity", "Taxable", "CGST", "SGST", "IGST", "Total"]
            rows = [[Paragraph(h, header_style) for h in headers]]
            for r in res.data:
                rows.append([
                    Paragraph(r.hsn_sac_code, cell_style),
                    Paragraph(r.description or "", cell_style),
                    Paragraph(r.uom, cell_style),
                    Paragraph(f"{r.total_quantity:.2f}", cell_style),
                    Paragraph(f"₹{r.taxable_value:.2f}", cell_style),
                    Paragraph(f"₹{r.cgst:.2f}", cell_style),
                    Paragraph(f"₹{r.sgst:.2f}", cell_style),
                    Paragraph(f"₹{r.igst:.2f}", cell_style),
                    Paragraph(f"₹{r.total_amount:.2f}", cell_style),
                ])
            rows.append([
                Paragraph("<b>Total</b>", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph("", total_cell_style),
                Paragraph(f"{res.summary['total_quantity']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_taxable_value']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_cgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_sgst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_igst']:.2f}", total_cell_style),
                Paragraph(f"₹{res.summary['total_amount']:.2f}", total_cell_style),
            ])
            table = Table(rows, colWidths=[65, 120, 45, 55, 65, 50, 50, 50, 65])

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
        filename = f"{report_type}_report.pdf" if report_type != "hsn" else "hsn_summary.pdf"
        return pdf_bytes, filename
