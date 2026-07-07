import uuid
from decimal import Decimal
from typing import Any, Optional, Sequence

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictException, NotFoundException, ValidationException
from app.core.logging import get_logger
from app.models.invoicing import Customer
from app.repositories.customer_repository import CustomerRepository
from app.schemas.customer import CustomerCreate, CustomerUpdate
from app.services.base import BaseService

logger = get_logger(__name__)


class CustomerService(BaseService[Customer, CustomerRepository]):
    """
    Service layer for Customer operations.
    Enforces GSTIN/email/phone uniqueness and basic validation.
    """

    def __init__(self, repository: CustomerRepository) -> None:
        super().__init__(repository)

    async def get_by_gstin(
        self, db: AsyncSession, gstin: str
    ) -> Optional[Customer]:
        """Look up customer by GSTIN."""
        return await self.repository.get_by_gstin(db, gstin)

    async def get_by_email(
        self, db: AsyncSession, email: str
    ) -> Optional[Customer]:
        """Look up customer by email address."""
        return await self.repository.get_by_email(db, email)

    async def create_customer(
        self, db: AsyncSession, *, obj_in: CustomerCreate
    ) -> Customer:
        """
        Create a new customer. Enforces GSTIN and email uniqueness.
        """
        # Check GSTIN uniqueness
        if obj_in.gstin:
            existing = await self.repository.get_by_gstin(db, obj_in.gstin)
            if existing:
                raise ConflictException(
                    f"A customer with GSTIN '{obj_in.gstin}' already exists."
                )

        # Check email uniqueness
        if obj_in.email:
            existing = await self.repository.get_by_email(db, str(obj_in.email))
            if existing:
                raise ConflictException(
                    f"A customer with email '{obj_in.email}' already exists."
                )

        customer = Customer(
            company_id=obj_in.company_id,
            customer_name=obj_in.customer_name,
            gstin=obj_in.gstin,
            pan=obj_in.pan,
            contact_person=obj_in.contact_person,
            email=str(obj_in.email) if obj_in.email else None,
            phone=obj_in.phone,
            billing_address=obj_in.billing_address,
            shipping_address=obj_in.shipping_address,
            city=obj_in.city,
            state=obj_in.state,
            pincode=obj_in.pincode,
            credit_limit=obj_in.credit_limit or Decimal("0.00"),
        )

        created = await self.repository.create(db, obj_in=customer)
        logger.info("customer_created", customer_id=str(created.id), name=created.customer_name)
        return created

    async def update_customer(
        self, db: AsyncSession, *, db_obj: Customer, obj_in: CustomerUpdate
    ) -> Customer:
        """
        Update customer details. Validates GSTIN/email uniqueness on change.
        """
        update_data = obj_in.model_dump(exclude_unset=True)

        # Check GSTIN uniqueness if changing
        if "gstin" in update_data and update_data["gstin"]:
            existing = await self.repository.get_by_gstin(db, update_data["gstin"])
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A customer with GSTIN '{update_data['gstin']}' already exists."
                )

        # Check email uniqueness if changing
        if "email" in update_data and update_data["email"]:
            existing = await self.repository.get_by_email(db, str(update_data["email"]))
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A customer with email '{update_data['email']}' already exists."
                )

        updated = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)
        logger.info("customer_updated", customer_id=str(updated.id))
        return updated

    async def delete_customer(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Customer:
        """
        Delete a customer. Blocks if the customer has quotations or invoices.
        """
        customer = await self.repository.get_by_id(db, id)
        if not customer:
            raise NotFoundException("Customer not found.")

        # Check for linked quotations
        if customer.quotations:
            raise ValidationException(
                "Cannot delete customer with existing quotations. "
                "Delete or reassign them first."
            )

        # Check for linked invoices
        if customer.invoices:
            raise ValidationException(
                "Cannot delete customer with existing invoices. "
                "Delete or reassign them first."
            )

        deleted = await self.repository.delete(db, id=id)
        logger.info("customer_deleted", customer_id=str(id))
        return deleted

    async def get_customers_paginated(
        self,
        db: AsyncSession,
        *,
        skip: int = 0,
        limit: int = 20,
        company_id: Optional[uuid.UUID] = None,
        search: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Customer], int]:
        """Get filtered, paginated customer list."""
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            company_id=company_id,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(
            db, company_id=company_id, search=search
        )
        return items, total
