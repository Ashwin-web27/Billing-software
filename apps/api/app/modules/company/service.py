from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.modules.company.repository import CompanyRepository
from app.modules.company.schemas import CompanyResponse, CompanyUpdate


class CompanyService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = CompanyRepository(db)

    def get_company_profile(self, company_id: UUID) -> CompanyResponse:
        company = self.repository.get_by_id(company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found"},
            )
        return CompanyResponse(
            id=company.id,
            legal_name=company.name,
            gstin=company.gstin,
            state=company.state,
            address=company.address,
            logo_url=company.logo_url,
            bank_name=company.bank_name,
            bank_account_no=company.bank_account_no,
            bank_ifsc=company.bank_ifsc,
        )

    def update_company_profile(self, company_id: UUID, payload: CompanyUpdate) -> CompanyResponse:
        company = self.repository.get_by_id(company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found"},
            )
        
        # Call repo update
        updated = self.repository.update(
            company=company,
            name=payload.legal_name,
            state=payload.state,
            gstin=payload.gstin,
            address=payload.address,
            logo_url=payload.logo_url,
            bank_name=payload.bank_name,
            bank_account_no=payload.bank_account_no,
            bank_ifsc=payload.bank_ifsc,
        )
        self.db.commit()
        return CompanyResponse(
            id=updated.id,
            legal_name=updated.name,
            gstin=updated.gstin,
            state=updated.state,
            address=updated.address,
            logo_url=updated.logo_url,
            bank_name=updated.bank_name,
            bank_account_no=updated.bank_account_no,
            bank_ifsc=updated.bank_ifsc,
        )
