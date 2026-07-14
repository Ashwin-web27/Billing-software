import uuid
from decimal import Decimal
from typing import Any, Optional, Sequence

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.errors.app_error import ConflictException, NotFoundException, ValidationException
from app.shared.utils.logging import get_logger
from app.db.models.invoicing import Customer
from app.modules.customers.repository import CustomerRepository
from app.modules.customers.schemas import CustomerCreate, CustomerUpdate
from app.shared.utils.base_service import BaseService

logger = get_logger(__name__)


class CustomerService(BaseService[Customer, CustomerRepository]):
    """
    Service layer for Customer operations.
    Enforces GSTIN/email/phone uniqueness within the company and basic validation.
    """

    def __init__(self, repository: CustomerRepository) -> None:
        super().__init__(repository)

    async def get_by_customer_code(
        self, db: AsyncSession, company_id: uuid.UUID, customer_code: str
    ) -> Optional[Customer]:
        """Look up customer by customer code within company."""
        return await self.repository.get_by_customer_code(db, company_id, customer_code)

    async def get_by_gstin(
        self, db: AsyncSession, company_id: uuid.UUID, gstin: str
    ) -> Optional[Customer]:
        """Look up customer by GSTIN within company."""
        return await self.repository.get_by_gstin(db, company_id, gstin)

    async def get_by_email(
        self, db: AsyncSession, company_id: uuid.UUID, email: str
    ) -> Optional[Customer]:
        """Look up customer by email address within company."""
        return await self.repository.get_by_email(db, company_id, email)

    async def get_by_phone(
        self, db: AsyncSession, company_id: uuid.UUID, phone: str
    ) -> Optional[Customer]:
        """Look up customer by phone within company."""
        return await self.repository.get_by_phone(db, company_id, phone)

    async def _generate_customer_code(self, db: AsyncSession, company_id: uuid.UUID) -> str:
        """Generate a sequential customer code for the company (e.g. CUST-00001)."""
        customer_prefix = "CUST-"
        from app.db.models.company import Company
        company_res = await db.execute(select(Company).filter(Company.id == company_id))
        company = company_res.scalars().first()
        if company and company.customer_prefix:
            customer_prefix = company.customer_prefix

        # Count all customer records for this company to determine sequence number
        query = select(func.count(Customer.id)).filter(Customer.company_id == company_id)
        result = await db.execute(query)
        count = result.scalar() or 0
        return f"{customer_prefix}{(count + 1):05d}"

    async def create_customer(
        self, db: AsyncSession, *, obj_in: CustomerCreate, created_by: Optional[uuid.UUID] = None
    ) -> Customer:
        """
        Create a new customer. Enforces uniqueness of GSTIN, email, and phone within the company.
        """
        company_id = obj_in.company_id

        # Check GSTIN uniqueness within the company
        if obj_in.gstin:
            existing = await self.repository.get_by_gstin(db, company_id, obj_in.gstin)
            if existing:
                raise ConflictException(
                    f"A customer with GSTIN '{obj_in.gstin}' already exists in this company."
                )

        # Check email uniqueness within the company
        if obj_in.email:
            existing = await self.repository.get_by_email(db, company_id, str(obj_in.email))
            if existing:
                raise ConflictException(
                    f"A customer with email '{obj_in.email}' already exists in this company."
                )

        # Check phone uniqueness within the company
        if obj_in.phone:
            existing = await self.repository.get_by_phone(db, company_id, obj_in.phone)
            if existing:
                raise ConflictException(
                    f"A customer with phone '{obj_in.phone}' already exists in this company."
                )

        # Generate customer code
        customer_code = await self._generate_customer_code(db, company_id)

        customer = Customer(
            company_id=company_id,
            customer_code=customer_code,
            customer_name=obj_in.customer_name,
            business_name=obj_in.business_name,
            phone=obj_in.phone,
            alternate_phone=obj_in.alternate_phone,
            email=str(obj_in.email) if obj_in.email else None,
            website=obj_in.website,
            gstin=obj_in.gstin,
            pan=obj_in.pan,
            customer_type=obj_in.customer_type,
            customer_category=obj_in.customer_category,
            gst_treatment=obj_in.gst_treatment,
            reverse_charge=obj_in.reverse_charge,
            billing_address_line1=obj_in.billing_address_line1,
            billing_address_line2=obj_in.billing_address_line2,
            billing_city=obj_in.billing_city,
            billing_district=obj_in.billing_district,
            billing_state=obj_in.billing_state,
            billing_pincode=obj_in.billing_pincode,
            billing_country=obj_in.billing_country,
            same_as_billing=obj_in.same_as_billing,
            shipping_address_line1=obj_in.shipping_address_line1 if not obj_in.same_as_billing else obj_in.billing_address_line1,
            shipping_address_line2=obj_in.shipping_address_line2 if not obj_in.same_as_billing else obj_in.billing_address_line2,
            shipping_city=obj_in.shipping_city if not obj_in.same_as_billing else obj_in.billing_city,
            shipping_district=obj_in.shipping_district if not obj_in.same_as_billing else obj_in.billing_district,
            shipping_state=obj_in.shipping_state if not obj_in.same_as_billing else obj_in.billing_state,
            shipping_pincode=obj_in.shipping_pincode if not obj_in.same_as_billing else obj_in.billing_pincode,
            shipping_country=obj_in.shipping_country if not obj_in.same_as_billing else obj_in.billing_country,
            credit_limit=obj_in.credit_limit or Decimal("0.00"),
            credit_days=obj_in.credit_days,
            opening_balance=obj_in.opening_balance,
            outstanding_balance=obj_in.outstanding_balance,
            payment_terms=obj_in.payment_terms,
            notes=obj_in.notes,
            internal_notes=obj_in.internal_notes,
            status=obj_in.status,
            created_by=created_by,
            updated_by=created_by,
        )

        created = await self.repository.create(db, obj_in=customer)
        logger.info("customer_created", customer_id=str(created.id), code=created.customer_code, name=created.customer_name)
        return created

    async def update_customer(
        self, db: AsyncSession, *, db_obj: Customer, obj_in: CustomerUpdate, updated_by: Optional[uuid.UUID] = None
    ) -> Customer:
        """
        Update customer details. Validates uniqueness checks on change.
        """
        update_data = obj_in.model_dump(exclude_unset=True)
        company_id = db_obj.company_id

        # Validate unique GSTIN within company on change
        if "gstin" in update_data and update_data["gstin"]:
            existing = await self.repository.get_by_gstin(db, company_id, update_data["gstin"])
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A customer with GSTIN '{update_data['gstin']}' already exists in this company."
                )

        # Validate unique email within company on change
        if "email" in update_data and update_data["email"]:
            existing = await self.repository.get_by_email(db, company_id, str(update_data["email"]))
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A customer with email '{update_data['email']}' already exists in this company."
                )

        # Validate unique phone within company on change
        if "phone" in update_data and update_data["phone"]:
            existing = await self.repository.get_by_phone(db, company_id, update_data["phone"])
            if existing and existing.id != db_obj.id:
                raise ConflictException(
                    f"A customer with phone '{update_data['phone']}' already exists in this company."
                )

        # Handle same_as_billing propagation
        same_as_billing = update_data.get("same_as_billing", db_obj.same_as_billing)
        if same_as_billing:
            # Propagate billing fields to shipping fields
            update_data["shipping_address_line1"] = update_data.get("billing_address_line1", db_obj.billing_address_line1)
            update_data["shipping_address_line2"] = update_data.get("billing_address_line2", db_obj.billing_address_line2)
            update_data["shipping_city"] = update_data.get("billing_city", db_obj.billing_city)
            update_data["shipping_district"] = update_data.get("billing_district", db_obj.billing_district)
            update_data["shipping_state"] = update_data.get("billing_state", db_obj.billing_state)
            update_data["shipping_pincode"] = update_data.get("billing_pincode", db_obj.billing_pincode)
            update_data["shipping_country"] = update_data.get("billing_country", db_obj.billing_country)

        if updated_by:
            update_data["updated_by"] = updated_by

        updated = await self.repository.update(db, db_obj=db_obj, obj_in=update_data)
        logger.info("customer_updated", customer_id=str(updated.id), code=updated.customer_code)
        return updated

    async def delete_customer(
        self, db: AsyncSession, *, id: uuid.UUID
    ) -> Customer:
        """
        Delete a customer. Enforces soft delete if they have invoices.
        """
        customer = await self.repository.get_by_id(db, id)
        if not customer:
            raise NotFoundException("Customer not found.")

        # Check for linked invoices
        if customer.invoices:
            # Perform soft delete (mark status as INACTIVE)
            customer.status = "INACTIVE"
            db.add(customer)
            await db.commit()
            await db.refresh(customer)
            logger.info("customer_soft_deleted", customer_id=str(id), reason="linked_invoices")
            return customer

        # Otherwise perform a hard delete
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
        status: Optional[str] = None,
        customer_type: Optional[str] = None,
        customer_category: Optional[str] = None,
        billing_state: Optional[str] = None,
        sort_by: Optional[str] = None,
        sort_order: str = "asc",
    ) -> tuple[Sequence[Customer], int]:
        """Get filtered, sorted and paginated customer list along with total count."""
        items = await self.repository.get_paginated(
            db,
            skip=skip,
            limit=limit,
            company_id=company_id,
            search=search,
            status=status,
            customer_type=customer_type,
            customer_category=customer_category,
            billing_state=billing_state,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        total = await self.repository.count_paginated(
            db,
            company_id=company_id,
            search=search,
            status=status,
            customer_type=customer_type,
            customer_category=customer_category,
            billing_state=billing_state,
        )
        return items, total
