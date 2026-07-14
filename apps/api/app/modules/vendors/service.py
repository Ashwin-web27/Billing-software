import uuid
from decimal import Decimal
from typing import Any, Optional, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.models.company import Vendor
from app.modules.vendors.repository import VendorRepository
from app.modules.vendors.schemas import VendorCreate, VendorUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class VendorService(BaseService[Vendor, VendorRepository]):
    """
    Service layer for Vendor operations.
    Enforces GSTIN/email/phone uniqueness within the company and basic validation.
    """

    def __init__(self, repository: VendorRepository) -> None:
        super().__init__(repository)

    async def get_by_vendor_code(
        self, db: AsyncSession, company_id: uuid.UUID, vendor_code: str
    ) -> Optional[Vendor]:
        """Look up vendor by vendor code within company."""
        return await self.repository.get_by_vendor_code(db, company_id, vendor_code)

    async def get_by_gstin(
        self, db: AsyncSession, company_id: uuid.UUID, gstin: str
    ) -> Optional[Vendor]:
        """Look up vendor by GSTIN within company."""
        return await self.repository.get_by_gstin(db, company_id, gstin)

    async def get_by_email(
        self, db: AsyncSession, company_id: uuid.UUID, email: str
    ) -> Optional[Vendor]:
        """Look up vendor by email address within company."""
        return await self.repository.get_by_email(db, company_id, email)

    async def get_by_phone(
        self, db: AsyncSession, company_id: uuid.UUID, phone: str
    ) -> Optional[Vendor]:
        """Look up vendor by phone within company."""
        return await self.repository.get_by_phone(db, company_id, phone)

    async def _generate_vendor_code(self, db: AsyncSession, company_id: uuid.UUID) -> str:
        """Generate a sequential vendor code for the company (e.g. VEND-00001)."""
        vendor_prefix = "VEND-"
        from app.db.models.company import Company
        company_res = await db.execute(select(Company).filter(Company.id == company_id))
        company = company_res.scalars().first()
        if company and company.vendor_prefix:
            vendor_prefix = company.vendor_prefix

        query = select(func.count(Vendor.id)).filter(Vendor.company_id == company_id)
        result = await db.execute(query)
        count = result.scalar() or 0
        return f"{vendor_prefix}{(count + 1):05d}"

    async def create_vendor(
        self, db: AsyncSession, *, obj_in: VendorCreate, created_by: Optional[uuid.UUID] = None
    ) -> Vendor:
        """
        Create a new vendor. Enforces uniqueness of GSTIN, email, and phone within the company.
        """
        company_id = obj_in.company_id

        # Check GSTIN uniqueness within the company
        if obj_in.gstin:
            existing = await self.repository.get_by_gstin(db, company_id, obj_in.gstin)
            if existing:
                raise ConflictException(
                    f"A vendor with GSTIN '{obj_in.gstin}' already exists in this company."
                )

        # Check email uniqueness within the company
        if obj_in.email:
            existing = await self.repository.get_by_email(db, company_id, str(obj_in.email))
            if existing:
                raise ConflictException(
                    f"A vendor with email '{obj_in.email}' already exists in this company."
                )

        # Check phone uniqueness within the company
        if obj_in.phone:
            existing = await self.repository.get_by_phone(db, company_id, obj_in.phone)
            if existing:
                raise ConflictException(
                    f"A vendor with phone '{obj_in.phone}' already exists in this company."
                )

        # Generate vendor code
        vendor_code = await self._generate_vendor_code(db, company_id)

        vendor = Vendor(
            company_id=company_id,
            vendor_code=vendor_code,
            vendor_name=obj_in.vendor_name,
            business_name=obj_in.business_name,
            contact_person=obj_in.contact_person,
            phone=obj_in.phone,
            alternate_phone=obj_in.alternate_phone,
            email=str(obj_in.email) if obj_in.email else None,
            website=obj_in.website,
            gstin=obj_in.gstin,
            pan=obj_in.pan,
            vendor_type=obj_in.vendor_type,
            gst_treatment=obj_in.gst_treatment,
            msme_registered=obj_in.msme_registered,
            reverse_charge=obj_in.reverse_charge,
            address_line1=obj_in.address_line1,
            address_line2=obj_in.address_line2,
            city=obj_in.city,
            district=obj_in.district,
            state=obj_in.state,
            pincode=obj_in.pincode,
            country=obj_in.country,
            account_holder_name=obj_in.account_holder_name,
            bank_name=obj_in.bank_name,
            account_number=obj_in.account_number,
            ifsc_code=obj_in.ifsc_code,
            branch_name=obj_in.branch_name,
            upi_id=obj_in.upi_id,
            opening_balance=obj_in.opening_balance,
            outstanding_balance=obj_in.outstanding_balance,
            credit_days=obj_in.credit_days,
            payment_terms=obj_in.payment_terms,
            preferred_vendor=obj_in.preferred_vendor,
            supply_category=obj_in.supply_category,
            notes=obj_in.notes,
            internal_notes=obj_in.internal_notes,
            status=obj_in.status,
            created_by=created_by,
            updated_by=created_by,
        )

        created = await self.repository.create(db, obj_in=vendor)
        logger.info("vendor_created", vendor_id=str(created.id), code=created.vendor_code, name=created.vendor_name)
        return created

    async def update_vendor(
        self, db: AsyncSession, *, db_obj: Vendor, obj_in: VendorUpdate, updated_by: Optional[uuid.UUID] = None
    ) -> Vendor:
        """
        Update vendor details. Validates uniqueness checks on change.
        """
        update_data = obj_in.model_dump(exclude_unset=True)
        company_id = db_obj.company_id

        # Validate unique GSTIN within company on change
        if "gstin" in update_data and update_data["gstin"]:
            existing = await self.repository.get_by_gstin(db, company_id, update_data["gstin"])
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A vendor with GSTIN '{update_data['gstin']}' already exists in this company."
                )

        # Validate unique email within company on change
        if "email" in update_data and update_data["email"]:
            existing = await self.repository.get_by_email(db, company_id, str(update_data["email"]))
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A vendor with email '{update_data['email']}' already exists in this company."
                )

        # Validate unique phone within company on change
        if "phone" in update_data and update_data["phone"]:
            existing = await self.repository.get_by_phone(db, company_id, update_data["phone"])
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A vendor with phone '{update_data['phone']}' already exists in this company."
                )

        if updated_by:
            update_data["updated_by"] = updated_by

        updated = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)
        logger.info("vendor_updated", vendor_id=str(updated.id), code=updated.vendor_code)
        return updated

    async def delete_vendor(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Vendor:
        """
        Delete a vendor. Enforces soft delete if they have purchase orders or expenses.
        """
        vendor = await self.repository.get_by_id(db, id)
        if not vendor:
            raise NotFoundException("Vendor not found.")

        # Check for linked purchase orders or expenses
        has_pos = await self.repository.has_purchase_orders(db, id)
        has_exp = await self.repository.has_expenses(db, id)
        if has_pos or has_exp:
            # Perform soft delete (mark status as INACTIVE)
            vendor.status = "INACTIVE"
            db.add(vendor)
            await db.commit()
            await db.refresh(vendor)
            logger.info("vendor_soft_deleted", vendor_id=str(id), reason="linked_transactions")
            return vendor

        # Otherwise perform a hard delete
        deleted = await self.repository.delete(db, id=id)
        logger.info("vendor_deleted", vendor_id=str(id))
        return deleted

    async def get_vendors_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        status: Optional[str] = None,
        vendor_type: Optional[str] = None,
        preferred_vendor: Optional[bool] = None,
        state: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Vendor], int]:
        """Get filtered, sorted and paginated vendor list along with total count."""
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            company_id=company_id,
            search=search,
            status=status,
            vendor_type=vendor_type,
            preferred_vendor=preferred_vendor,
            state=state,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(
            db,
            company_id=company_id,
            search=search,
            status=status,
            vendor_type=vendor_type,
            preferred_vendor=preferred_vendor,
            state=state,
        )
        return items, total
