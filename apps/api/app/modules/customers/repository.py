from datetime import UTC, datetime
from uuid import UUID
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session
from app.db.models.customer import Customer


class CustomerRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_by_company(self, company_id: UUID, page: int, limit: int, search: str | None = None) -> list[Customer]:
        stmt = select(Customer).where(
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        )
        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Customer.name.ilike(search_pattern),
                    Customer.gstin.ilike(search_pattern),
                    Customer.state.ilike(search_pattern),
                )
            )
        
        offset = (page - 1) * limit
        stmt = stmt.order_by(Customer.name.asc()).offset(offset).limit(limit)
        return list(self.db.scalars(stmt).all())

    def count_by_company(self, company_id: UUID, search: str | None = None) -> int:
        stmt = select(func.count()).select_from(Customer).where(
            Customer.company_id == company_id,
            Customer.deleted_at.is_(None)
        )
        if search:
            search_pattern = f"%{search}%"
            stmt = stmt.where(
                or_(
                    Customer.name.ilike(search_pattern),
                    Customer.gstin.ilike(search_pattern),
                    Customer.state.ilike(search_pattern),
                )
            )
        return self.db.scalar(stmt) or 0

    def get_by_id(self, customer_id: UUID) -> Customer | None:
        stmt = select(Customer).where(
            Customer.id == customer_id,
            Customer.deleted_at.is_(None)
        )
        return self.db.scalar(stmt)

    def create(self, company_id: UUID, name: str, state: str, gstin: str | None, contact: str | None, billing_address: str, shipping_address: str | None, credit_terms: str | None, credit_limit: float, opening_balance: float) -> Customer:
        customer = Customer(
            company_id=company_id,
            name=name,
            state=state,
            gstin=gstin,
            contact=contact,
            billing_address=billing_address,
            shipping_address=shipping_address,
            credit_terms=credit_terms,
            credit_limit=credit_limit,
            opening_balance=opening_balance,
        )
        self.db.add(customer)
        self.db.flush()
        return customer

    def update(self, customer: Customer, name: str, state: str, gstin: str | None, contact: str | None, billing_address: str, shipping_address: str | None, credit_terms: str | None, credit_limit: float, opening_balance: float) -> Customer:
        customer.name = name
        customer.state = state
        customer.gstin = gstin
        customer.contact = contact
        customer.billing_address = billing_address
        customer.shipping_address = shipping_address
        customer.credit_terms = credit_terms
        customer.credit_limit = credit_limit
        customer.opening_balance = opening_balance
        self.db.flush()
        return customer

    def delete(self, customer: Customer) -> Customer:
        customer.deleted_at = datetime.now(UTC)
        self.db.flush()
        return customer
