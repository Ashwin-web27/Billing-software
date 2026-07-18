from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.modules.vendors.repository import VendorRepository
from app.modules.vendors.schemas import VendorInput, VendorResponse, VendorListResponse, PaginationMeta


class VendorService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = VendorRepository(db)

    def list_vendors(self, company_id: UUID, page: int, limit: int, search: str | None = None) -> VendorListResponse:
        vendors = self.repository.list_by_company(company_id, page, limit, search)
        total = self.repository.count_by_company(company_id, search)
        
        return VendorListResponse(
            data=[VendorResponse.model_validate(v) for v in vendors],
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_vendor(self, company_id: UUID, vendor_id: UUID) -> VendorResponse:
        vendor = self.repository.get_by_id(vendor_id)
        if not vendor or vendor.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found"},
            )
        return VendorResponse.model_validate(vendor)

    def create_vendor(self, company_id: UUID, payload: VendorInput) -> VendorResponse:
        vendor = self.repository.create(
            company_id=company_id,
            name=payload.name,
            state=payload.state,
            gstin=payload.gstin,
            contact=payload.contact,
            address=payload.address,
            bank_details=payload.bank_details,
        )
        self.db.commit()
        return VendorResponse.model_validate(vendor)

    def update_vendor(self, company_id: UUID, vendor_id: UUID, payload: VendorInput) -> VendorResponse:
        vendor = self.repository.get_by_id(vendor_id)
        if not vendor or vendor.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found"},
            )
        
        updated = self.repository.update(
            vendor=vendor,
            name=payload.name,
            state=payload.state,
            gstin=payload.gstin,
            contact=payload.contact,
            address=payload.address,
            bank_details=payload.bank_details,
        )
        self.db.commit()
        return VendorResponse.model_validate(updated)

    def delete_vendor(self, company_id: UUID, vendor_id: UUID) -> None:
        vendor = self.repository.get_by_id(vendor_id)
        if not vendor or vendor.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found"},
            )
        self.repository.delete(vendor)
        self.db.commit()

    def get_outstanding(self, company_id: UUID, vendor_id: UUID) -> float:
        vendor = self.repository.get_by_id(vendor_id)
        if not vendor or vendor.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Vendor not found"},
            )
        
        from sqlalchemy import select, func
        from app.modules.purchase_orders.models import PurchaseOrder
        stmt = select(func.coalesce(func.sum(PurchaseOrder.remaining_amount), 0.0)).where(
            PurchaseOrder.vendor_id == vendor_id,
            PurchaseOrder.company_id == company_id,
            PurchaseOrder.deleted_at.is_(None)
        )
        return float(self.db.scalar(stmt) or 0.0)
