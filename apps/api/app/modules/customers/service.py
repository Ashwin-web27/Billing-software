from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.modules.customers.repository import CustomerRepository
from app.modules.customers.schemas import CustomerInput, CustomerResponse, CustomerListResponse, PaginationMeta


class CustomerService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = CustomerRepository(db)

    def list_customers(self, company_id: UUID, page: int, limit: int, search: str | None = None) -> CustomerListResponse:
        customers = self.repository.list_by_company(company_id, page, limit, search)
        total = self.repository.count_by_company(company_id, search)
        
        return CustomerListResponse(
            data=[CustomerResponse.model_validate(c) for c in customers],
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_customer(self, company_id: UUID, customer_id: UUID) -> CustomerResponse:
        customer = self.repository.get_by_id(customer_id)
        if not customer or customer.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found"},
            )
        return CustomerResponse.model_validate(customer)

    def create_customer(self, company_id: UUID, payload: CustomerInput) -> CustomerResponse:
        customer = self.repository.create(
            company_id=company_id,
            name=payload.name,
            state=payload.state,
            gstin=payload.gstin,
            contact=payload.contact,
            billing_address=payload.billing_address,
            shipping_address=payload.shipping_address,
            credit_terms=payload.credit_terms,
            credit_limit=payload.credit_limit,
            opening_balance=payload.opening_balance,
        )
        self.db.commit()
        return CustomerResponse.model_validate(customer)

    def update_customer(self, company_id: UUID, customer_id: UUID, payload: CustomerInput) -> CustomerResponse:
        customer = self.repository.get_by_id(customer_id)
        if not customer or customer.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found"},
            )
        
        updated = self.repository.update(
            customer=customer,
            name=payload.name,
            state=payload.state,
            gstin=payload.gstin,
            contact=payload.contact,
            billing_address=payload.billing_address,
            shipping_address=payload.shipping_address,
            credit_terms=payload.credit_terms,
            credit_limit=payload.credit_limit,
            opening_balance=payload.opening_balance,
        )
        self.db.commit()
        return CustomerResponse.model_validate(updated)

    def delete_customer(self, company_id: UUID, customer_id: UUID) -> None:
        customer = self.repository.get_by_id(customer_id)
        if not customer or customer.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found"},
            )
        self.repository.delete(customer)
        self.db.commit()

    def get_outstanding(self, company_id: UUID, customer_id: UUID) -> float:
        customer = self.repository.get_by_id(customer_id)
        if not customer or customer.company_id != company_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Customer not found"},
            )
        # For Phase 1 (no invoicing), outstanding is opening_balance
        return customer.opening_balance
