from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.db.models.product import Product
from app.modules.inventory.repository import InventoryRepository
from app.modules.production.models import ProductionBatch, ProductionInput
from app.modules.production.schemas import ProductionBatchRequest, ProductionBatchResponse, ProductionInputResponse

class ProductionService:
    def __init__(self, db: Session): self.db, self.inventory = db, InventoryRepository(db)

    def create_batch(self, company_id: UUID, user_id: UUID, user_role: str, payload: ProductionBatchRequest) -> ProductionBatchResponse:
        if user_role.lower() != "admin": raise HTTPException(status_code=403, detail={"code":"FORBIDDEN", "message":"Only administrators can record production."})
        output = self.db.query(Product).filter(Product.id == payload.finished_product_id, Product.company_id == company_id, Product.deleted_at.is_(None)).first()
        if not output or output.product_type != "finished_good": raise HTTPException(status_code=400, detail={"code":"VALIDATION_ERROR", "message":"Production output must be a finished good."})
        quantities: dict[UUID, float] = {}
        for entry in payload.inputs: quantities[entry.product_id] = quantities.get(entry.product_id, 0) + entry.quantity_consumed
        if payload.finished_product_id in quantities: raise HTTPException(status_code=400, detail={"code":"VALIDATION_ERROR", "message":"A finished good cannot be its own production input."})
        inputs: list[tuple[Product, float]] = []
        for product_id, quantity in quantities.items():
            product = self.db.query(Product).filter(Product.id == product_id, Product.company_id == company_id, Product.deleted_at.is_(None)).first()
            if not product or product.product_type != "raw_material": raise HTTPException(status_code=400, detail={"code":"VALIDATION_ERROR", "message":"Production inputs must be raw materials."})
            available = self.inventory.get_product_stock(company_id, product_id)
            if available < quantity: raise HTTPException(status_code=400, detail={"code":"INSUFFICIENT_STOCK", "message":f"Insufficient stock for {product.name}. Available: {available}."})
            inputs.append((product, quantity))
        batch = ProductionBatch(company_id=company_id, finished_product_id=output.id, quantity_produced=payload.quantity_produced, notes=payload.notes, created_by=user_id)
        self.db.add(batch); self.db.flush()
        for product, quantity in inputs:
            self.db.add(ProductionInput(batch_id=batch.id, product_id=product.id, quantity_consumed=quantity))
            self.inventory.create_ledger_entry(company_id, product.id, "production_consumption", -quantity, batch.id, f"Consumed in production batch {batch.id}", user_id)
        self.inventory.create_ledger_entry(company_id, output.id, "production_output", payload.quantity_produced, batch.id, f"Produced in production batch {batch.id}", user_id)
        self.db.commit(); self.db.refresh(batch)
        return self._response(batch, output, inputs)

    def list_batches(self, company_id: UUID) -> list[ProductionBatchResponse]:
        batches = self.db.query(ProductionBatch).filter(ProductionBatch.company_id == company_id).order_by(ProductionBatch.created_at.desc()).all()
        result=[]
        for batch in batches:
            output=self.db.query(Product).filter(Product.id == batch.finished_product_id).one()
            inputs=[(self.db.query(Product).filter(Product.id == item.product_id).one(), float(item.quantity_consumed)) for item in batch.inputs]
            result.append(self._response(batch, output, inputs))
        return result

    @staticmethod
    def _response(batch, output, inputs):
        return ProductionBatchResponse(id=batch.id, finished_product_id=output.id, finished_product_name=output.name, quantity_produced=float(batch.quantity_produced), notes=batch.notes, created_at=batch.created_at, inputs=[ProductionInputResponse(product_id=p.id, product_name=p.name, quantity_consumed=q) for p,q in inputs])
