from uuid import UUID
from sqlalchemy.orm import Session
from app.db.models.company import Company


class CompanyRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, company_id: UUID) -> Company | None:
        return self.db.get(Company, company_id)

    def update(
        self,
        company: Company,
        name: str,
        state: str,
        gstin: str | None,
        address: str | None,
        logo_url: str | None,
        bank_name: str | None,
        bank_account_no: str | None,
        bank_ifsc: str | None,
    ) -> Company:
        company.name = name
        company.state = state
        company.gstin = gstin
        company.address = address
        company.logo_url = logo_url
        company.bank_name = bank_name
        company.bank_account_no = bank_account_no
        company.bank_ifsc = bank_ifsc
        self.db.flush()
        return company
