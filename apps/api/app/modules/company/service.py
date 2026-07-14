from typing import Any, Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.models.company import Company
from app.modules.company.repository import CompanyRepository
from app.modules.company.schemas import CompanyCreate, CompanyUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class CompanyService(BaseService[Company, CompanyRepository]):
    """
    Service class managing Company operations.
    Enforces tenant constraint (single company) and duplicate identifier checks.
    """

    def __init__(self, repository: CompanyRepository) -> None:
        super().__init__(repository)

    async def create_company(
        self, db: AsyncSession, *, obj_in: CompanyCreate
    ) -> Company:
        """
        Create a new company record. Enforces single record constraint.
        """
        # 1. Enforce single-company rule
        existing_count = await self.repository.count(db)
        if existing_count > 0:
            raise ConflictException(
                "A company profile already exists. Only one company is allowed."
            )

        # 2. Check duplicate GSTIN
        if await self.repository.get_by_gstin(db, obj_in.gstin):
            raise ConflictException("GSTIN is already registered.")

        # 3. Check duplicate PAN
        if await self.repository.get_by_pan(db, obj_in.pan):
            raise ConflictException("PAN is already registered.")

        # 4. Check duplicate email
        if await self.repository.get_by_email(db, obj_in.email):
            raise ConflictException("Email is already registered.")

        # Create model instance using all schema fields
        create_data = obj_in.model_dump()
        create_data["gstin"] = create_data["gstin"].upper()
        create_data["pan"] = create_data["pan"].upper()
        create_data["email"] = create_data["email"].lower()

        company = Company(**create_data)

        logger.info("company_created", name=company.company_name, gstin=company.gstin)
        created_company = await self.repository.create(db, obj_in=company)

        # Seed default tax configurations
        from app.modules.gst.repository import TaxConfigurationRepository
        from app.modules.gst.service import TaxConfigurationService
        tax_service = TaxConfigurationService(TaxConfigurationRepository())
        await tax_service.seed_default_taxes(db, company_id=created_company.id)

        return created_company

    async def update_company(
        self, db: AsyncSession, *, db_obj: Company, obj_in: CompanyUpdate
    ) -> Company:
        """
        Update an existing company record. Checks for duplicate unique attributes.
        """
        update_data = obj_in.model_dump(exclude_unset=True)

        if "gstin" in update_data:
            gstin_val = update_data["gstin"].upper()
            existing = await self.repository.get_by_gstin(db, gstin_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException("GSTIN is already in use by another company.")
            update_data["gstin"] = gstin_val

        if "pan" in update_data:
            pan_val = update_data["pan"].upper()
            existing = await self.repository.get_by_pan(db, pan_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException("PAN is already in use by another company.")
            update_data["pan"] = pan_val

        if "email" in update_data:
            email_val = update_data["email"].lower()
            existing = await self.repository.get_by_email(db, email_val)
            if existing and existing.id != db_obj.id:
                raise ConflictException("Email is already in use by another company.")
            update_data["email"] = email_val

        logger.info("company_updated", company_id=str(db_obj.id))
        return await self.repository.update(db, db_obj=db_obj, obj_in=update_data)
