from datetime import datetime
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.db.models.product import Product
from app.modules.inventory.repository import InventoryRepository
from app.modules.inventory.schemas import (
    AdjustmentInput,
    LedgerListResponse,
    LedgerResponse,
    PaginationMeta,
    StockItemResponse,
    StockListResponse,
    StockSummaryResponse,
)


class InventoryService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = InventoryRepository(db)

    def list_stock(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        search: str | None = None,
        low_stock_only: bool = False,
    ) -> StockListResponse:
        results = self.repository.list_stock_status(company_id, page, limit, search, low_stock_only)
        total = self.repository.count_stock_status(company_id, search, low_stock_only)

        data = [
            StockItemResponse(
                product_id=r.product_id,
                name=r.name,
                sku=r.sku,
                current_stock=float(r.current_stock),
                reorder_level=r.reorder_level,
                unit_of_measure=r.unit_of_measure,
                selling_price=float(r.selling_price),
            )
            for r in results
        ]

        return StockListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def get_stock_summary(self, company_id: UUID, product_id: UUID) -> StockSummaryResponse:
        summary = self.repository.get_stock_summary(company_id, product_id)
        if not summary:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found or access denied."}
            )
        return StockSummaryResponse(
            product_id=summary["product_id"],
            name=summary["name"],
            sku=summary["sku"],
            current_stock=summary["current_stock"],
            reorder_level=summary["reorder_level"],
            unit_of_measure=summary["unit_of_measure"],
            opening_stock=summary["opening_stock"],
            total_in=summary["total_in"],
            total_out=summary["total_out"]
        )

    def list_ledger(
        self,
        company_id: UUID,
        page: int,
        limit: int,
        search: str | None = None,
        product_id: UUID | None = None,
        transaction_type: str | None = None,
        start_date: datetime | None = None,
        end_date: datetime | None = None
    ) -> LedgerListResponse:
        results = self.repository.list_ledger_history(
            company_id=company_id,
            page=page,
            limit=limit,
            search=search,
            product_id=product_id,
            transaction_type=transaction_type,
            start_date=start_date,
            end_date=end_date
        )
        total = self.repository.count_ledger_history(
            company_id=company_id,
            search=search,
            product_id=product_id,
            transaction_type=transaction_type,
            start_date=start_date,
            end_date=end_date
        )

        data = [
            LedgerResponse(
                id=r.id,
                company_id=r.company_id,
                product_id=r.product_id,
                product_name=r.product_name,
                product_sku=r.product_sku,
                transaction_type=r.transaction_type,
                reference_id=r.reference_id,
                quantity_change=float(r.quantity_change),
                reason=r.reason,
                created_at=r.created_at
            )
            for r in results
        ]

        return LedgerListResponse(
            data=data,
            meta=PaginationMeta(page=page, limit=limit, total=total)
        )

    def create_adjustment(
        self,
        company_id: UUID,
        user_id: UUID,
        user_role: str,
        payload: AdjustmentInput
    ) -> LedgerResponse:
        # Check permissions: Admin only
        if user_role.lower() != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "FORBIDDEN", "message": "Only administrators can perform manual stock adjustments."}
            )

        # Check product existence and company association
        product = self.db.query(Product).filter(
            Product.id == payload.product_id,
            Product.company_id == company_id,
            Product.deleted_at.is_(None)
        ).first()

        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail={"code": "NOT_FOUND", "message": "Product not found."}
            )

        # Validate quantity
        if payload.quantity == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"code": "VALIDATION_ERROR", "message": "Adjustment quantity cannot be zero."}
            )

        # Prevent negative stock
        current_stock = self.repository.get_product_stock(company_id, payload.product_id)
        if current_stock + payload.quantity < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "code": "INSUFFICIENT_STOCK",
                    "message": f"Insufficient stock. Product '{product.name}' only has {current_stock} units available, cannot deduct {abs(payload.quantity)} units."
                }
            )

        # Write ledger entry
        entry = self.repository.create_ledger_entry(
            company_id=company_id,
            product_id=payload.product_id,
            transaction_type=payload.transaction_type.value,
            quantity=payload.quantity,
            reference_id=None,
            reason=payload.reason,
            user_id=user_id
        )

        # Notification when stock level falls below or equal to reorder level
        new_stock = current_stock + payload.quantity
        if product.reorder_level > 0 and current_stock > product.reorder_level and new_stock <= product.reorder_level:
            try:
                from app.db.models.company import Company
                from app.db.models.user import User
                from app.db.models.user_company import UserCompany, UserRole
                from app.shared.utils.email import send_low_stock_email_async

                company = self.db.query(Company).filter(Company.id == company_id).first()
                company_name = company.name if company else "Your Business"

                admins = self.db.query(User).join(
                    UserCompany, UserCompany.user_id == User.id
                ).filter(
                    UserCompany.company_id == company_id,
                    UserCompany.role == UserRole.ADMIN
                ).all()

                for admin in admins:
                    send_low_stock_email_async(
                        email=admin.email,
                        company_name=company_name,
                        product_name=product.name,
                        sku=product.sku,
                        current_stock=new_stock,
                        reorder_level=product.reorder_level
                    )
            except Exception as e:
                print(f"[LOW STOCK EMAIL EXCEPTION] Failed to send emails: {e}")

        self.db.commit()

        return LedgerResponse(
            id=entry.id,
            company_id=entry.company_id,
            product_id=entry.product_id,
            product_name=product.name,
            product_sku=product.sku,
            transaction_type=entry.transaction_type,
            reference_id=entry.reference_id,
            quantity_change=float(entry.quantity_change),
            reason=entry.reason,
            created_at=entry.created_at
        )

    def count_low_stock(self, company_id: UUID) -> int:
        return self.repository.count_stock_status(company_id, low_stock_only=True)
