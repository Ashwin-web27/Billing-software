from datetime import UTC, datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session
from app.db.models.vendor import Vendor


class VendorRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(self, company_id: UUID, page: int, limit: int, search: str | None = None) -> list[Vendor]:
        stmt = select(Vendor).where(
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        )
        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Vendor.name.ilike(search_pattern),
                    Vendor.gstin.ilike(search_pattern),
                    Vendor.state.ilike(search_pattern),
                )
            )
        
        offset = (page - 1) * limit
        stmt = stmt.order_by(Vendor.name.asc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_by_company(self, company_id: UUID, search: str | None = None) -> int:
        stmt = select(func.count()).select_from(Vendor).where(
            Vendor.company_id == company_id,
            Vendor.deleted_at.is_(None)
        )
        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Vendor.name.ilike(search_pattern),
                    Vendor.gstin.ilike(search_pattern),
                    Vendor.state.ilike(search_pattern),
                )
            )
        return self.db.scalar(stmt) or 0

    def get_by_id(self, vendor_id: UUID) -> Vendor | None:
        stmt = select(Vendor).where(
            Vendor.id == vendor_id,
            Vendor.deleted_at.is_(None)
        )
        return self.db.scalar(stmt)

    def create(self, company_id: UUID, name: str, state: str, gstin: str | None, contact: str | None, address: str | None, bank_details: str | None) -> Vendor:
        vendor = Vendor(
            company_id=company_id,
            name=name,
            state=state,
            gstin=gstin,
            contact=contact,
            address=address,
            bank_details=bank_details,
        )
        self.db.add(vendor)
        self.db.flush()
        return vendor

    def update(self, vendor: Vendor, name: str, state: str, gstin: str | None, contact: str | None, address: str | None, bank_details: str | None) -> Vendor:
        vendor.name = name
        vendor.state = state
        vendor.gstin = gstin
        vendor.contact = contact
        vendor.address = address
        vendor.bank_details = bank_details
        self.db.flush()
        return vendor

    def delete(self, vendor: Vendor) -> Vendor:
        vendor.deleted_at = datetime.now(UTC)
        self.db.flush()
        return vendor
