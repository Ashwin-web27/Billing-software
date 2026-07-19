from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.modules.production.schemas import ProductionBatchRequest, ProductionBatchResponse
from app.modules.production.service import ProductionService
from app.shared.middleware.authenticate import CurrentUser, require_permission
router = APIRouter(prefix="/production-batches", tags=["Production"], dependencies=[require_permission("products")])
@router.get("", response_model=list[ProductionBatchResponse])
def list_batches(current_user: CurrentUser = None, db: Session = Depends(get_db)): return ProductionService(db).list_batches(current_user.company_id)
@router.post("", response_model=ProductionBatchResponse, status_code=status.HTTP_201_CREATED)
def create_batch(payload: ProductionBatchRequest, current_user: CurrentUser = None, db: Session = Depends(get_db)): return ProductionService(db).create_batch(current_user.company_id, current_user.user_id, current_user.role, payload)
