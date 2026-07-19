import pytest
from uuid import UUID
from datetime import UTC, datetime
from fastapi import HTTPException

from app.db.models.company import Company
from app.db.models.product import Product
from app.db.models.user import User
from app.db.models.user_company import UserCompany, UserRole
from app.db.models.vendor import Vendor
from app.modules.purchase_orders.models import PurchaseOrder, POItem
from app.modules.purchase_orders.service import PurchaseOrderService
from app.modules.purchase_orders.schemas import PurchaseOrderInput, POItemInput, POReceiveInput, POReceiveItemInput
from app.modules.vendors.service import VendorService
from app.modules.inventory.models import StockLedger
from tests.test_inventory import engine, session, test_data


@pytest.fixture(scope="function")
def test_setup(session, test_data):
    company_id = test_data["company_a_id"]

    # Create vendor
    vendor = Vendor(
        company_id=company_id,
        name="PO Test Vendor",
        gstin="27ABCDE1234F1Z5",
        state="Maharashtra",
        address="123 Street",
    )
    session.add(vendor)

    # Create products
    product_1 = Product(
        company_id=company_id,
        name="PO Product 1",
        sku="PO-PRD-1",
        hsn_sac_code="8504",
        gst_rate=18.0,
        cost_price=100.0,
        selling_price=150.0,
        opening_stock=0.0
    )
    product_2 = Product(
        company_id=company_id,
        name="PO Product 2",
        sku="PO-PRD-2",
        hsn_sac_code="8504",
        gst_rate=12.0,
        cost_price=50.0,
        selling_price=80.0,
        opening_stock=0.0
    )
    session.add_all([product_1, product_2])
    session.flush()

    return {
        "company_id": company_id,
        "vendor_id": vendor.id,
        "product_1_id": product_1.id,
        "product_2_id": product_2.id,
        "admin_user_id": test_data["admin_user_id"]
    }


def test_create_purchase_order_success(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]
    p2 = test_setup["product_2_id"]

    service = PurchaseOrderService(session)
    payload = PurchaseOrderInput(
        vendorId=vendor_id,
        notes="First PO",
        items=[
            POItemInput(productId=p1, quantity=10.0, unitPrice=100.0),
            POItemInput(productId=p2, quantity=5.0, unitPrice=50.0)
        ]
    )

    po = service.create_purchase_order(company_id, payload)
    assert po.po_number.startswith("PO-")
    assert po.status == "draft"
    assert po.notes == "First PO"
    assert len(po.items) == 2
    assert po.subtotal == (10 * 100) + (5 * 50)  # 1250
    assert po.gst_total == (10 * 100 * 0.18) + (5 * 50 * 0.12)  # 180 + 30 = 210
    assert po.total_amount == 1460.0
    assert po.outstanding_amount == 0.00
    assert po.remaining_amount == 0.00

    # Verify vendor outstanding payables is still 0
    vendor_service = VendorService(session)
    assert vendor_service.get_outstanding(company_id, vendor_id) == 0.0


def test_update_purchase_order_success(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]
    p2 = test_setup["product_2_id"]

    service = PurchaseOrderService(session)
    
    # Create draft PO
    payload = PurchaseOrderInput(
        vendorId=vendor_id,
        items=[POItemInput(productId=p1, quantity=10.0, unitPrice=100.0)]
    )
    po = service.create_purchase_order(company_id, payload)
    
    # Edit PO
    edit_payload = PurchaseOrderInput(
        vendorId=vendor_id,
        notes="Updated Notes",
        items=[
            POItemInput(productId=p1, quantity=8.0, unitPrice=110.0),
            POItemInput(productId=p2, quantity=3.0, unitPrice=60.0)
        ]
    )
    updated = service.update_purchase_order(company_id, po.id, edit_payload)
    assert updated.notes == "Updated Notes"
    assert len(updated.items) == 2
    assert updated.items[0].quantity == 8.0
    assert updated.items[0].unit_price == 110.0


def test_delete_purchase_order_success(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]

    service = PurchaseOrderService(session)
    po = service.create_purchase_order(
        company_id, 
        PurchaseOrderInput(vendorId=vendor_id, items=[POItemInput(productId=p1, quantity=10.0, unitPrice=100.0)])
    )

    # Delete PO
    service.delete_purchase_order(company_id, po.id)
    
    # Verify not found in active listings
    with pytest.raises(HTTPException) as exc:
        service.get_purchase_order(company_id, po.id)
    assert exc.value.status_code == 404


def test_send_purchase_order_success(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]

    service = PurchaseOrderService(session)
    po = service.create_purchase_order(
        company_id,
        PurchaseOrderInput(vendorId=vendor_id, items=[POItemInput(productId=p1, quantity=10.0, unitPrice=100.0)])
    )
    
    # Mark as sent
    sent_po = service.send_purchase_order(company_id, po.id)
    assert sent_po.status == "sent"


def test_receive_goods_partial_and_full(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]
    p2 = test_setup["product_2_id"]
    user_id = test_setup["admin_user_id"]

    service = PurchaseOrderService(session)
    vendor_service = VendorService(session)

    # 1. Create and send PO (quantity: 10 of p1, 5 of p2)
    po = service.create_purchase_order(
        company_id,
        PurchaseOrderInput(
            vendorId=vendor_id,
            items=[
                POItemInput(productId=p1, quantity=10.0, unitPrice=100.0),
                POItemInput(productId=p2, quantity=5.0, unitPrice=50.0)
            ]
        )
    )
    service.send_purchase_order(company_id, po.id)

    # 2. Receive partially (4 of p1, 2 of p2)
    receive_payload = POReceiveInput(
        items=[
            POReceiveItemInput(productId=p1, quantityReceived=4.0),
            POReceiveItemInput(productId=p2, quantityReceived=2.0)
        ]
    )
    po_recv_1 = service.receive_goods(company_id, po.id, receive_payload, user_id)
    
    assert po_recv_1.status == "partially_received"
    # Outstanding payables is computed based on received goods with GST
    # p1: 4 * 100 * 1.18 = 472.0
    # p2: 2 * 50 * 1.12 = 112.0
    # Total: 584.0
    assert po_recv_1.outstanding_amount == 584.0
    assert po_recv_1.remaining_amount == 584.0

    # Verify StockLedger contains two receipt entries
    entries = session.query(StockLedger).filter(
        StockLedger.reference_id == po.id,
        StockLedger.transaction_type == "purchase"
    ).all()
    assert len(entries) == 2
    assert float(entries[0].quantity_change) + float(entries[1].quantity_change) == 6.0

    # Verify vendor outstanding payables aggregates to 584
    assert vendor_service.get_outstanding(company_id, vendor_id) == 584.0

    # 3. Receive remaining (6 of p1, 3 of p2)
    receive_payload_2 = POReceiveInput(
        items=[
            POReceiveItemInput(productId=p1, quantityReceived=6.0),
            POReceiveItemInput(productId=p2, quantityReceived=3.0)
        ]
    )
    po_recv_2 = service.receive_goods(company_id, po.id, receive_payload_2, user_id)

    assert po_recv_2.status == "received"
    # p1: 10 * 100 * 1.18 = 1180.0
    # p2: 5 * 50 * 1.12 = 280.0
    # Total: 1460.0
    assert po_recv_2.outstanding_amount == 1460.0
    assert po_recv_2.remaining_amount == 1460.0

    # Verify vendor outstanding payables matches the complete PO total
    assert vendor_service.get_outstanding(company_id, vendor_id) == 1460.0


def test_receive_goods_invalid_draft_fails(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]
    user_id = test_setup["admin_user_id"]

    service = PurchaseOrderService(session)
    po = service.create_purchase_order(
        company_id,
        PurchaseOrderInput(vendorId=vendor_id, items=[POItemInput(productId=p1, quantity=10.0, unitPrice=100.0)])
    )

    # Attempt receipt on draft PO should raise validation error
    receive_payload = POReceiveInput(items=[POReceiveItemInput(productId=p1, quantityReceived=5.0)])
    with pytest.raises(HTTPException) as exc:
        service.receive_goods(company_id, po.id, receive_payload, user_id)
    assert exc.value.status_code == 400
    assert "draft" in exc.value.detail["message"].lower()


def test_receive_goods_over_receipt_fails(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]
    user_id = test_setup["admin_user_id"]

    service = PurchaseOrderService(session)
    po = service.create_purchase_order(
        company_id,
        PurchaseOrderInput(vendorId=vendor_id, items=[POItemInput(productId=p1, quantity=10.0, unitPrice=100.0)])
    )
    service.send_purchase_order(company_id, po.id)

    # Attempt to receive 12 items on a 10 items PO should raise over-receipt validation error
    receive_payload = POReceiveInput(items=[POReceiveItemInput(productId=p1, quantityReceived=12.0)])
    with pytest.raises(HTTPException) as exc:
        service.receive_goods(company_id, po.id, receive_payload, user_id)
    assert exc.value.status_code == 400
    assert "over-receipt" in exc.value.detail["message"].lower()


def test_receive_goods_duplicate_item_over_receipt_fails(session, test_setup):
    company_id = test_setup["company_id"]
    service = PurchaseOrderService(session)
    po = service.create_purchase_order(company_id, PurchaseOrderInput(
        vendorId=test_setup["vendor_id"],
        items=[POItemInput(productId=test_setup["product_1_id"], quantity=10.0, unitPrice=100.0)],
    ))
    service.send_purchase_order(company_id, po.id)
    with pytest.raises(HTTPException) as exc:
        service.receive_goods(company_id, po.id, POReceiveInput(items=[
            POReceiveItemInput(productId=test_setup["product_1_id"], quantityReceived=6.0),
            POReceiveItemInput(productId=test_setup["product_1_id"], quantityReceived=6.0),
        ]), test_setup["admin_user_id"])
    assert exc.value.status_code == 400


def test_close_partially_received_with_shortfall(session, test_setup):
    company_id = test_setup["company_id"]
    admin_id = test_setup["admin_user_id"]
    service = PurchaseOrderService(session)
    po = service.create_purchase_order(company_id, PurchaseOrderInput(
        vendorId=test_setup["vendor_id"],
        items=[POItemInput(productId=test_setup["product_1_id"], quantity=10.0, unitPrice=100.0)],
    ))
    service.send_purchase_order(company_id, po.id)
    service.receive_goods(company_id, po.id, POReceiveInput(items=[
        POReceiveItemInput(productId=test_setup["product_1_id"], quantityReceived=6.0),
    ]), admin_id)

    from app.modules.purchase_orders.schemas import POCloseShortfallInput
    closed = service.close_with_shortfall(company_id, po.id, admin_id, "admin", POCloseShortfallInput(reason="Vendor confirmed the balance will not be supplied."))
    assert closed.status == "closed_with_shortfall"
    assert closed.closure_reason == "Vendor confirmed the balance will not be supplied."
    assert closed.closed_by == admin_id

    with pytest.raises(HTTPException) as exc:
        service.receive_goods(company_id, po.id, POReceiveInput(items=[
            POReceiveItemInput(productId=test_setup["product_1_id"], quantityReceived=1.0),
        ]), admin_id)
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException) as exc:
        service.update_purchase_order(company_id, po.id, PurchaseOrderInput(
            vendorId=test_setup["vendor_id"],
            items=[POItemInput(productId=test_setup["product_1_id"], quantity=10.0, unitPrice=100.0)],
        ))
    assert exc.value.status_code == 400


def test_pdf_generation_is_valid(session, test_setup):
    company_id = test_setup["company_id"]
    vendor_id = test_setup["vendor_id"]
    p1 = test_setup["product_1_id"]

    service = PurchaseOrderService(session)
    po = service.create_purchase_order(
        company_id,
        PurchaseOrderInput(vendorId=vendor_id, items=[POItemInput(productId=p1, quantity=10.0, unitPrice=100.0)])
    )
    
    # Generate pdf
    pdf_bytes = service.generate_po_pdf(company_id, po.id)
    assert isinstance(pdf_bytes, bytes)
    assert len(pdf_bytes) > 0
    # PDF starts with signature %PDF
    assert pdf_bytes.startswith(b"%PDF")
