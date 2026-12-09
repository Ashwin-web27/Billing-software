from datetime import UTC, datetime
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.db.models.company import Company
from app.db.models.user_company import UserCompany, UserRole
from app.db.models.user import User
from app.db.models.business_audit_log import BusinessAuditLog
from app.db.models.product import Product
from app.db.models.customer import Customer
from app.db.models.vendor import Vendor
from app.modules.company.repository import CompanyRepository
from app.modules.company.schemas import CompanyResponse, CompanyUpdate
from app.modules.auth.schemas import UserCompanyResponse
from app.shared.middleware.authenticate import AuthenticatedUser


class CompanyService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = CompanyRepository(db)

    def _get_serialized_membership(self, company_id: UUID, user_id: UUID) -> UserCompanyResponse:
        membership = self.db.query(UserCompany).filter_by(user_id=user_id, company_id=company_id).first()
        company = self.repository.get_by_id(company_id)
        if not membership or not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company membership not found"},
            )
        
        # Serialize permissions
        ALL_PERMISSIONS = ["dashboard", "customers", "vendors", "products", "settings"]
        perms = membership.permissions if membership.permissions is not None else ALL_PERMISSIONS
        if membership.role.lower() == "admin":
            perms = ALL_PERMISSIONS

        return UserCompanyResponse(
            company_id=company.id,
            company_name=company.name,
            gstin=company.gstin,
            role=membership.role.lower(),
            is_default=membership.is_default,
            is_active=company.is_active,
            permissions=perms,
        )

    def _log_lifecycle_event(self, company_id: UUID, company_name: str, action: str, performed_by: AuthenticatedUser) -> None:
        user = self.db.get(User, performed_by.user_id)
        user_name = user.full_name if user else "Unknown User"
        log = BusinessAuditLog(
            company_id=company_id,
            company_name=company_name,
            action=action,
            performed_by_id=performed_by.user_id,
            performed_by_name=user_name,
        )
        self.db.add(log)
        self.db.flush()

    def _validate_admin_role(self, company_id: UUID, user_id: UUID) -> None:
        membership = self.db.query(UserCompany).filter_by(user_id=user_id, company_id=company_id).first()
        if not membership or membership.role.lower() != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "FORBIDDEN", "message": "Only ADMINs can perform this action."}
            )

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

    def deactivate_company(self, company_id: UUID, current_user: AuthenticatedUser) -> UserCompanyResponse:
        company = self.repository.get_by_id(company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found"},
            )

        self._validate_admin_role(company_id, current_user.user_id)

        if not company.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "ALREADY_DEACTIVATED", "message": "Business is already deactivated."}
            )

        # Count active companies this user is a member of
        active_count = (
            self.db.query(Company)
            .join(UserCompany, Company.id == UserCompany.company_id)
            .filter(UserCompany.user_id == current_user.user_id, Company.is_active == True)
            .count()
        )
        if active_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "CANNOT_REMOVE_LAST_BUSINESS",
                    "message": "Cannot deactivate your last remaining active business."
                }
            )

        # Deactivate
        company.is_active = False
        company.deactivated_at = datetime.now(UTC)
        company.deactivated_by = current_user.user_id

        # Log event
        self._log_lifecycle_event(company.id, company.name, "DEACTIVATE", current_user)

        self.db.commit()
        return self._get_serialized_membership(company_id, current_user.user_id)

    def reactivate_company(self, company_id: UUID, current_user: AuthenticatedUser) -> UserCompanyResponse:
        company = self.repository.get_by_id(company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found"},
            )

        self._validate_admin_role(company_id, current_user.user_id)

        if company.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "ALREADY_ACTIVE", "message": "Business is already active."}
            )

        # Reactivate
        company.is_active = True
        company.deactivated_at = None
        company.deactivated_by = None

        # Log event
        self._log_lifecycle_event(company.id, company.name, "REACTIVATE", current_user)

        self.db.commit()
        return self._get_serialized_membership(company_id, current_user.user_id)

    def get_deletion_preview(self, company_id: UUID, current_user: AuthenticatedUser) -> dict:
        company = self.repository.get_by_id(company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found"},
            )

        self._validate_admin_role(company_id, current_user.user_id)

        # Import dynamic modules for query count
        from app.modules.purchase_orders.models import PurchaseOrder
        from app.modules.invoices.models import Invoice
        from app.modules.payments.models import Payment
        from app.modules.vendor_payments.models import VendorPayment
        from app.modules.inventory.models import StockLedger
        from app.modules.vendor_ledger.models import VendorLedger

        products_cnt = self.db.query(Product).filter_by(company_id=company_id, deleted_at=None).count()
        customers_cnt = self.db.query(Customer).filter_by(company_id=company_id, deleted_at=None).count()
        vendors_cnt = self.db.query(Vendor).filter_by(company_id=company_id, deleted_at=None).count()
        po_cnt = self.db.query(PurchaseOrder).filter_by(company_id=company_id).count()
        invoices_cnt = self.db.query(Invoice).filter_by(company_id=company_id).count()
        payments_cnt = (
            self.db.query(Payment).filter_by(company_id=company_id).count() +
            self.db.query(VendorPayment).filter_by(company_id=company_id).count()
        )
        ledger_cnt = (
            self.db.query(StockLedger).filter_by(company_id=company_id).count() +
            self.db.query(VendorLedger).filter_by(company_id=company_id).count()
        )
        users_cnt = self.db.query(UserCompany).filter_by(company_id=company_id).count()

        return {
            "products": products_cnt,
            "customers": customers_cnt,
            "vendors": vendors_cnt,
            "purchaseOrders": po_cnt,
            "invoices": invoices_cnt,
            "payments": payments_cnt,
            "ledgerEntries": ledger_cnt,
            "users": users_cnt,
        }

    def delete_company(self, company_id: UUID, current_user: AuthenticatedUser) -> None:
        company = self.repository.get_by_id(company_id)
        if not company:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Company not found"},
            )

        self._validate_admin_role(company_id, current_user.user_id)

        # Safety Check: Must be deactivated first
        if company.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "CANNOT_DELETE_ACTIVE",
                    "message": "Cannot permanently delete an active business. Deactivate it first."
                }
            )

        # Safety Check: Cannot delete the last company membership
        total_companies = self.db.query(UserCompany).filter_by(user_id=current_user.user_id).count()
        if total_companies <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "CANNOT_REMOVE_LAST_BUSINESS",
                    "message": "Cannot delete your last remaining business."
                }
            )

        # Log event
        self._log_lifecycle_event(company_id, company.name, "PERMANENT_DELETE", current_user)

        # Hard delete
        self.db.delete(company)
        self.db.commit()
