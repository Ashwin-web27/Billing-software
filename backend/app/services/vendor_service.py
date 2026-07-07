import uuid
from typing import Any, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, ValidationException
from app.models.company import Vendor
from app.repositories.company import VendorRepository
from app.schemas.vendor import VendorCreate, VendorUpdate
from app.services.base import BaseService
from app.core.logging import get_logger

logger = get_logger(__name__)


class VendorService(BaseService[Vendor, VendorRepository]):
    """
    Service class managing Vendor operations.
    Enforces GSTIN uniqueness and dependency checks before deletion.
    """

    def __init__(self, repository: VendorRepository) -> None:
        super().__init__(repository)

    async def create_vendor(
        self, db: AsyncSession, *, obj_in: VendorCreate
    ) -> Vendor:
        """
        Create a new vendor. Checks GSTIN duplicate.
        """
        if obj_in.gstin:
            gstin_val = obj_in.gstin.upper()
            existing = await self.repository.get_by_gstin_and_company(
                db, gstin=gstin_val, company_id=obj_in.company_id
            )
            if existing:
                raise ConflictException("Vendor with this GSTIN is already registered.")
            
        vendor = Vendor(
            company_id=obj_in.company_id,
            vendor_name=obj_in.vendor_name,
            gstin=obj_in.gstin.upper() if obj_in.gstin else None,
            pan=obj_in.pan.upper() if obj_in.pan else None,
            contact_person=obj_in.contact_person,
            email=obj_in.email.lower() if obj_in.email else None,
            phone=obj_in.phone,
            address=obj_in.address,
            city=obj_in.city,
            state=obj_in.state,
            pincode=obj_in.pincode,
        )

        logger.info("vendor_created", name=vendor.vendor_name, company_id=str(vendor.company_id))
        return await self.repository.create(db, obj_in=vendor)

    async def update_vendor(
        self, db: AsyncSession, *, db_obj: Vendor, obj_in: VendorUpdate
    ) -> Vendor:
        """
        Update an existing vendor.
        """
        update_data = obj_in.model_dump(exclude_unset=True)

        if "gstin" in update_data and update_data["gstin"]:
            gstin_val = update_data["gstin"].upper()
            existing = await self.repository.get_by_gstin_and_company(
                db, gstin=gstin_val, company_id=db_obj.company_id
            )
            if existing and existing.id != db_obj.id:
                raise ConflictException("GSTIN is already in use by another vendor.")
            update_data["gstin"] = gstin_val

        if "pan" in update_data and update_data["pan"]:
            update_data["pan"] = update_data["pan"].upper()

        if "email" in update_data and update_data["email"]:
            update_data["email"] = update_data["email"].lower()

        logger.info("vendor_updated", vendor_id=str(db_obj.id))
        return await self.repository.update(db, db_obj=db_obj, obj_in=update_data)

    async def delete_vendor(self, db: AsyncSession, *, id: uuid.UUID) -> Vendor:
        """
        Delete a vendor. Prevents deletion if referenced by POs or Expenses.
        """
        # Check active purchases references
        has_pos = await self.repository.has_purchase_orders(db, id)
        if has_pos:
            raise ValidationException(
                "Cannot delete vendor: linked transactions (Purchase Orders) exist."
            )

        # Check expenses references
        has_exp = await self.repository.has_expenses(db, id)
        if has_exp:
            raise ValidationException(
                "Cannot delete vendor: linked transactions (Expenses) exist."
            )

        logger.info("vendor_deleted", vendor_id=str(id))
        deleted_vendor = await self.repository.delete(db, id=id)
        if not deleted_vendor:
            from app.core.exceptions import NotFoundException
            raise NotFoundException("Vendor not found.")
        return deleted_vendor

    async def get_vendors_paginated(
        self,
        db: AsyncSession,
        *,
        company_id: uuid.UUID,
        skip: int = 0,
        limit: int = 20,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Vendor], int]:
        """
        Retrieve a paginated list of vendors.
        """
        items = await self.repository.get_paginated(
            db,
            company_id=company_id,
            skip=skip,
            limit=limit,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(db, company_id=company_id, search=search)
        return items, total
