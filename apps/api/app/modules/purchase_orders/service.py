import io
from datetime import UTC, datetime
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.vendor import Vendor
from app.db.models.product import Product
from app.modules.purchase_orders.repository import PurchaseOrderRepository
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.purchase_orders.schemas import (
    PurchaseOrderInput,
    PurchaseOrderResponse,
    PurchaseOrderListResponse,
    POItemResponse,
    POReceiveInput,
    POCloseShortfallInput,
    PaginationMeta,
)
from app.modules.inventory.repository import InventoryRepository
from app.modules.vendor_ledger.service import VendorLedgerService

# ReportLab Imports for PDF Generation
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle


class PurchaseOrderService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = PurchaseOrderRepository(db)
        self.inventory_repository = InventoryRepository(db)

    def list_purchase_orders(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        status_filter: str | None = None,
        search: str | None = None
    ) -> PurchaseOrderListResponse:
        results = self.repository.list_by_company(company_id, page, limit, status_filter, search)
        total = self.repository.count_by_company(company_id, status_filter, search)

        data = [self._format_po_response(r) for r in results]

        return PurchaseOrderListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_purchase_order(self, company_id: UUID, po_id: UUID) -> PurchaseOrderResponse:
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found or access denied."}
            )
        return self._format_po_response(po)

    def create_purchase_order(self, company_id: UUID, payload: PurchaseOrderInput) -> PurchaseOrderResponse:
        # Validate Vendor
        vendor = self.db.query(Vendor).filter(
            Vendor.id == payload.vendor_id,
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found."}
            )

        # Validate Products and duplicate items
        seen_products = set()
        items_data = []

        for item in payload.items:
            if item.product_id in seen_products:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": f"Duplicate product ID '{item.product_id}' in purchase order items."}
                )
            seen_products.add(item.product_id)

            product = self.db.query(Product).filter(
                Product.id == item.product_id,
                Product.company_id == company_id,
                Product.deleted_at.is_(None)
            ).first()

            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "NOT_FOUND", "message": f"Product not found: '{item.product_id}'"}
                )

            if item.quantity <= 0 or item.unit_price <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": "Quantity and unit price must be greater than zero."}
                )

            items_data.append({
                "product_id": item.product_id,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "gst_rate": float(product.gst_rate),
                "hsn_sac_code": product.hsn_sac_code,
            })

        po = self.repository.create_po(
            company_id=company_id,
            vendor_id=payload.vendor_id,
            notes=payload.notes,
            items=items_data,
            po_date=datetime.now(UTC)
        )
        self.db.commit()

        # Reload with relationships
        po = self.repository.get_by_company_and_id(company_id, po.id)
        return self._format_po_response(po)

    def update_purchase_order(self, company_id: UUID, po_id: UUID, payload: PurchaseOrderInput) -> PurchaseOrderResponse:
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        if po.status.lower() != "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Only draft purchase orders can be edited. Received quantities and payables must remain auditable."}
            )

        # Validate Vendor
        vendor = self.db.query(Vendor).filter(
            Vendor.id == payload.vendor_id,
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        ).first()

        if not vendor:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found."}
            )

        # Validate items
        seen_products = set()
        items_data = []

        for item in payload.items:
            if item.product_id in seen_products:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": f"Duplicate product ID '{item.product_id}' in purchase order items."}
                )
            seen_products.add(item.product_id)

            product = self.db.query(Product).filter(
                Product.id == item.product_id,
                Product.company_id == company_id,
                Product.deleted_at.is_(None)
            ).first()

            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail={"code": "NOT_FOUND", "message": f"Product not found: '{item.product_id}'"}
                )

            if item.quantity <= 0 or item.unit_price <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": "Quantity and unit price must be greater than zero."}
                )

            items_data.append({
                "product_id": item.product_id,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "gst_rate": float(product.gst_rate),
                "hsn_sac_code": product.hsn_sac_code,
            })

        self.repository.update_po(po, payload.notes, items_data)
        self.db.commit()

        po = self.repository.get_by_company_and_id(company_id, po.id)
        return self._format_po_response(po)

    def delete_purchase_order(self, company_id: UUID, po_id: UUID) -> None:
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        if po.status.lower() != "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Only draft purchase orders can be deleted. Sent or received purchase orders must remain auditable."}
            )

        self.repository.delete_po(po)
        self.db.commit()

    def send_purchase_order(self, company_id: UUID, po_id: UUID) -> PurchaseOrderResponse:
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        if po.status.lower() != "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": f"Cannot send PO. Invalid status transition from '{po.status}'."}
            )

        po.status = "sent"
        self.db.flush()
        self.db.commit()

        po = self.repository.get_by_company_and_id(company_id, po.id)
        return self._format_po_response(po)

    def receive_goods(self, company_id: UUID, po_id: UUID, payload: POReceiveInput, user_id: UUID) -> PurchaseOrderResponse:
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        if po.status.lower() == "draft":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Cannot receive items on a draft purchase order. Please mark it as sent first."}
            )

        if po.status.lower() in {"received", "closed_with_shortfall"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Purchase order is already fully received."}
            )

        # Validate received quantities
        items_map = {item.product_id: item for item in po.items}
        requested_quantities: dict[UUID, float] = {}
        
        for item in payload.items:
            if item.product_id not in items_map:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": f"Product '{item.product_id}' is not part of this purchase order."}
                )
            
            po_item = items_map[item.product_id]
            remaining = float(po_item.quantity) - float(po_item.quantity_received)
            
            if item.quantity_received <= 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={"code": "VALIDATION_ERROR", "message": "Received quantity must be greater than zero."}
                )

            requested_quantities[item.product_id] = requested_quantities.get(item.product_id, 0.0) + item.quantity_received
            if requested_quantities[item.product_id] > remaining:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "VALIDATION_ERROR",
                        "message": f"Over-receipt error. Cannot receive {item.quantity_received} units for '{po_item.product.name}'. Only {remaining} units remaining to receive."
                    }
                )

        # Apply receipts and write to StockLedger
        for item in payload.items:
            po_item = items_map[item.product_id]
            po_item.quantity_received = float(po_item.quantity_received) + item.quantity_received

            # Immutable stock ledger entry
            self.inventory_repository.create_ledger_entry(
                company_id=company_id,
                product_id=item.product_id,
                transaction_type="purchase",
                quantity=item.quantity_received,
                reference_id=po.id,
                reason=f"Goods received against Purchase Order {po.po_number}",
                user_id=user_id
            )

        # Re-evaluate PO status
        all_received = True
        any_received = False
        for item in po.items:
            if float(item.quantity_received) < float(item.quantity):
                all_received = False
            if float(item.quantity_received) > 0:
                any_received = True

        if all_received:
            po.status = "received"
        elif any_received:
            po.status = "partially_received"
        else:
            po.status = "sent"

        # Update Payables
        previous_outstanding = float(po.outstanding_amount)
        po.outstanding_amount = sum(
            float(item.quantity_received) * float(item.unit_price) * (1.0 + float(item.gst_rate) / 100.0)
            for item in po.items
        )
        po.remaining_amount = po.outstanding_amount - float(po.paid_amount)

        # Create Vendor Ledger DEBIT entry for the incremental liability
        incremental_liability = float(po.outstanding_amount) - previous_outstanding
        if incremental_liability > 0:
            VendorLedgerService.create_ledger_entry(
                db=self.db,
                company_id=company_id,
                vendor_id=po.vendor_id,
                entry_type="purchase_order",
                amount=incremental_liability,  # Debit (positive) — increases payable
                reference_id=po.id,
                reference_type="purchase_order",
                reference_number=po.po_number,
                created_by=user_id,
                description=f"Goods received against Purchase Order {po.po_number}"
            )

        self.db.commit()

        po = self.repository.get_by_company_and_id(company_id, po.id)
        return self._format_po_response(po)

    def close_with_shortfall(self, company_id: UUID, po_id: UUID, user_id: UUID, user_role: str, payload: POCloseShortfallInput) -> PurchaseOrderResponse:
        if user_role.lower() != "admin":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail={"code": "FORBIDDEN", "message": "Only administrators can close a purchase order with a shortfall."})
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail={"code": "NOT_FOUND", "message": "Purchase order not found."})
        if po.status.lower() != "partially_received":
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"code": "VALIDATION_ERROR", "message": "Only partially received purchase orders can be closed with a shortfall."})
        po.status = "closed_with_shortfall"
        po.closed_at = datetime.now(UTC)
        po.closed_by = user_id
        po.closure_reason = payload.reason.strip()
        self.db.commit()
        return self._format_po_response(self.repository.get_by_company_and_id(company_id, po.id))

    def generate_po_pdf(self, company_id: UUID, po_id: UUID) -> bytes:
        po = self.repository.get_by_company_and_id(company_id, po_id)
        if not po:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Purchase order not found."}
            )

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
        
        styles = getSampleStyleSheet()
        
        # Styles
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#1E293B'),
            spaceAfter=12
        )
        
        body_style = ParagraphStyle(
            'BodyStyle',
            parent=styles['BodyText'],
            fontSize=10,
            textColor=colors.HexColor('#475569')
        )

        bold_style = ParagraphStyle(
            'BoldStyle',
            parent=body_style,
            fontName='Helvetica-Bold'
        )

        headers_style = ParagraphStyle(
            'HeadersStyle',
            parent=body_style,
            fontName='Helvetica-Bold',
            textColor=colors.white
        )

        story = []

        # Title
        story.append(Paragraph("PURCHASE ORDER", title_style))
        story.append(Spacer(1, 10))

        # Vendor and PO Info Panel
        from app.db.models.company import Company
        company = self.db.query(Company).filter(Company.id == company_id).first()
        company_name = company.name if company else "Your Company"
        company_state = company.state if company else ""
        company_gst = company.gstin if company else ""

        info_data = [
            [
                Paragraph(f"<b>From:</b><br/>{company_name}<br/>State: {company_state}<br/>GSTIN: {company_gst}", body_style),
                Paragraph(f"<b>PO Number:</b> {po.po_number}<br/><b>PO Date:</b> {po.po_date.strftime('%Y-%m-%d')}<br/><b>Status:</b> {po.status.upper()}", body_style)
            ],
            [
                Paragraph(f"<b>To (Vendor):</b><br/>{po.vendor.name}<br/>State: {po.vendor.state}<br/>GSTIN: {po.vendor.gstin or 'N/A'}", body_style),
                Paragraph(f"<b>Notes:</b><br/>{po.notes or 'No notes provided.'}", body_style)
            ]
        ]
        
        info_table = Table(info_data, colWidths=[260, 260])
        info_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
            ('TOPPADDING', (0, 0), (-1, -1), 10),
        ]))
        story.append(info_table)
        story.append(Spacer(1, 20))

        # Items Table Header
        table_headers = [
            Paragraph("Item / Description", headers_style),
            Paragraph("HSN/SAC", headers_style),
            Paragraph("Qty", headers_style),
            Paragraph("Price", headers_style),
            Paragraph("GST %", headers_style),
            Paragraph("GST Amt", headers_style),
            Paragraph("Total", headers_style)
        ]

        table_rows = [table_headers]

        subtotal = 0.0
        gst_total = 0.0

        for item in po.items:
            qty = float(item.quantity)
            price = float(item.unit_price)
            rate = float(item.gst_rate)
            line_sub = qty * price
            line_gst = line_sub * (rate / 100.0)
            line_total = line_sub + line_gst

            subtotal += line_sub
            gst_total += line_gst

            table_rows.append([
                Paragraph(f"{item.product.name} (SKU: {item.product.sku})", body_style),
                Paragraph(item.hsn_sac_code, body_style),
                Paragraph(f"{qty} {item.product.unit_of_measure}", body_style),
                Paragraph(f"₹{price:.2f}", body_style),
                Paragraph(f"{rate}%", body_style),
                Paragraph(f"₹{line_gst:.2f}", body_style),
                Paragraph(f"₹{line_total:.2f}", body_style)
            ])

        # Totals columns
        grand_total = subtotal + gst_total
        table_rows.append(["", "", "", "", "", Paragraph("<b>Subtotal:</b>", body_style), Paragraph(f"<b>₹{subtotal:.2f}</b>", body_style)])
        table_rows.append(["", "", "", "", "", Paragraph("<b>GST Total:</b>", body_style), Paragraph(f"<b>₹{gst_total:.2f}</b>", body_style)])
        table_rows.append(["", "", "", "", "", Paragraph("<b>Grand Total:</b>", body_style), Paragraph(f"<b>₹{grand_total:.2f}</b>", body_style)])

        items_table = Table(table_rows, colWidths=[160, 60, 50, 65, 45, 65, 75])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E293B')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('ROWBACKGROUNDS', (0, 1), (-1, -4), [colors.white, colors.HexColor('#F8FAFC')]),
            ('LINEBELOW', (0, -4), (-1, -1), 1, colors.HexColor('#CBD5E1')),
            ('LINEBELOW', (0, 0), (-1, 0), 1, colors.HexColor('#1E293B')),
        ]))
        story.append(items_table)

        doc.build(story)
        pdf_bytes = buffer.getvalue()
        buffer.close()
        
        return pdf_bytes

    def _format_po_response(self, po: PurchaseOrder) -> PurchaseOrderResponse:
        subtotal = sum(float(item.quantity) * float(item.unit_price) for item in po.items)
        gst_total = sum(float(item.quantity) * float(item.unit_price) * (float(item.gst_rate) / 100.0) for item in po.items)
        total_amount = subtotal + gst_total

        formatted_items = [
            POItemResponse(
                id=item.id,
                product_id=item.product_id,
                product_name=item.product.name,
                product_sku=item.product.sku,
                product_uom=item.product.unit_of_measure,
                hsn_sac_code=item.hsn_sac_code,
                quantity=float(item.quantity),
                unit_price=float(item.unit_price),
                gst_rate=float(item.gst_rate),
                quantity_received=float(item.quantity_received)
            )
            for item in po.items
        ]

        history_records = self.repository.get_receipt_history(po.company_id, po.id)
        from app.modules.purchase_orders.schemas import POReceiptHistoryResponse
        formatted_history = [
            POReceiptHistoryResponse(
                id=r.id,
                product_name=r.product_name,
                product_sku=r.product_sku,
                quantity_received=float(r.quantity_received),
                received_by=r.received_by,
                received_at=r.received_at,
                reason=r.reason
            )
            for r in history_records
        ]

        return PurchaseOrderResponse(
            id=po.id,
            company_id=po.company_id,
            vendor_id=po.vendor_id,
            vendor_name=po.vendor.name,
            po_number=po.po_number,
            po_date=po.po_date,
            status=po.status.lower(),
            notes=po.notes,
            closed_at=po.closed_at,
            closed_by=po.closed_by,
            closure_reason=po.closure_reason,
            outstanding_amount=float(po.outstanding_amount),
            paid_amount=float(po.paid_amount),
            remaining_amount=float(po.remaining_amount),
            items=formatted_items,
            receipt_history=formatted_history,
            created_at=po.created_at,
            updated_at=po.updated_at,
            subtotal=subtotal,
            gst_total=gst_total,
            total_amount=total_amount
        )
