from uuid import UUID
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.products.schemas import ProductInput, ProductResponse, ProductListResponse
from app.modules.products.service import ProductService
from app.shared.middleware.authenticate import CurrentUser, require_permission

router = APIRouter(
    prefix="/products",
    tags=["Products"],
    dependencies=[require_permission("products")]
)


@router.get("", response_model=ProductListResponse)
def list_products(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> ProductListResponse:
    return ProductService(db).list_products(
        company_id=current_user.company_id,
        page=page,
        limit=limit,
        search=search,
    )


@router.get("/low-stock", response_model=list[ProductResponse])
def list_low_stock(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    return ProductService(db).list_low_stock(current_user.company_id)


@router.get("/search", response_model=list[ProductResponse])
def search_products(
    barcode: str | None = Query(default=None),
    q: str | None = Query(default=None),
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> list[ProductResponse]:
    return ProductService(db).search_products(
        company_id=current_user.company_id,
        barcode=barcode,
        q=q,
    )


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> ProductResponse:
    return ProductService(db).create_product(current_user.company_id, payload)


@router.get("/{id}", response_model=ProductResponse)
def get_product(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> ProductResponse:
    return ProductService(db).get_product(current_user.company_id, id)


@router.put("/{id}", response_model=ProductResponse)
def update_product(
    id: UUID,
    payload: ProductInput,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
) -> ProductResponse:
    return ProductService(db).update_product(current_user.company_id, id, payload)


@router.delete("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    ProductService(db).delete_product(current_user.company_id, id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{id}/barcode")
def get_product_barcode(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    image_bytes = ProductService(db).get_barcode_image(current_user.company_id, id)
    return Response(content=image_bytes, media_type="image/png")


@router.post("/{id}/barcode/print", status_code=status.HTTP_202_ACCEPTED)
def print_product_barcode(
    id: UUID,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db),
):
    # Queue a barcode label print job (mocked/returns accepted for Phase 1)
    return Response(status_code=status.HTTP_202_ACCEPTED)
