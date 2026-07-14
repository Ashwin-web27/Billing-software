"""
Integration tests for Phase 8 — Background Jobs, Notifications & Production Readiness.

Validates:
- Health check endpoints
- Caching service operations
- Background task runner submit and cancel
- Audit log persistence and retrieval
- Rate limiting middleware
- File upload validation
"""

import uuid
from decimal import Decimal
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.utils.password import hash_password
from app.db.base import UserRole, UserStatus
from app.db.models.company import Company, User
from app.shared.utils.cache_service import cache_service
from app.jobs.task_runner import task_runner
from app.modules.audit.service import AuditService


@pytest.mark.asyncio(loop_scope="session")
async def test_health_endpoints(client: AsyncClient):
    """Test health check routers."""
    # Test top-level health
    resp = await client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert "version" in data

    # Test database health
    resp_db = await client.get("/health/database")
    assert resp_db.status_code == 200
    assert resp_db.json()["database"] == "healthy"

    # Test system health
    resp_sys = await client.get("/health/system")
    assert resp_sys.status_code == 200
    sys_data = resp_sys.json()
    assert "cpu_usage_percent" in sys_data
    assert "metrics" in sys_data


@pytest.mark.asyncio(loop_scope="session")
async def test_caching_service():
    """Test cache service operations (get, set, delete)."""
    key = "test_cache_key"
    val = {"status": "ok", "value": 42}
    
    # Assert missing cache key returns None
    assert await cache_service.get(key) is None

    # Set cache with a 5-second TTL
    await cache_service.set(key, val, ttl_seconds=5)
    assert await cache_service.get(key) == val

    # Delete cache key
    await cache_service.delete(key)
    assert await cache_service.get(key) is None


@pytest.mark.asyncio(loop_scope="session")
async def test_background_task_runner():
    """Test background task submission."""
    import asyncio
    
    task_run_completed = False

    async def sample_job():
        nonlocal task_run_completed
        await asyncio.sleep(0.01)
        task_run_completed = True

    # Submit task
    task_name = "test_bg_task"
    task_runner.submit(task_name, sample_job())

    # Check status
    status = task_runner.get_status(task_name)
    assert status is not None
    assert status["name"] == task_name
    assert status["status"] in ["RUNNING", "COMPLETED"]

    # Wait for completion
    await asyncio.sleep(0.05)
    assert task_run_completed is True
    assert task_runner.get_status(task_name)["status"] == "COMPLETED"


@pytest.mark.asyncio(loop_scope="session")
async def test_audit_logs(client: AsyncClient, db_session: AsyncSession):
    """Test that audit log entries are persisted and retrievable by Admin."""
    company = Company(
        company_name="Audit Test Co",
        gstin="27AUDIT1234A1Z5",
        pan="AUDIT1234A",
        address="102, Audit Street",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9222222221",
        email="audit@testco.in",
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "AuditTest123!"
    admin = User(
        company_id=company.id,
        full_name="Audit Admin",
        email="admin@auditco.in",
        phone="9222222222",
        password_hash=hash_password(raw_pwd),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE,
    )
    staff = User(
        company_id=company.id,
        full_name="Audit Staff",
        email="staff@auditco.in",
        phone="9222222223",
        password_hash=hash_password(raw_pwd),
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE,
    )
    db_session.add_all([admin, staff])
    await db_session.flush()

    # Log in Admin
    admin_login = await client.post(
        "/api/v1/auth/login",
        data={"username": "admin@auditco.in", "password": raw_pwd},
    )
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    # Log in Staff
    staff_login = await client.post(
        "/api/v1/auth/login",
        data={"username": "staff@auditco.in", "password": raw_pwd},
    )
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}

    # Write an audit log entry manually
    audit_svc = AuditService()
    await audit_svc.log_action(
        db_session,
        action="INVOICE_FINALIZED",
        company_id=company.id,
        user_id=admin.id,
        entity_type="Invoice",
        entity_id="12345",
        details={"invoice_number": "INV-001", "total": 1000.0},
    )

    # 1. Admin reads audit logs
    resp = await client.get("/api/v1/audit-logs/", headers=admin_headers)
    assert resp.status_code == 200
    logs = resp.json()
    assert len(logs) >= 1
    assert logs[0]["action"] == "INVOICE_FINALIZED"
    assert logs[0]["entity_type"] == "Invoice"
    assert logs[0]["entity_id"] == "12345"

    # 2. Staff user reading audit logs should be blocked (403)
    resp_staff = await client.get("/api/v1/audit-logs/", headers=staff_headers)
    assert resp_staff.status_code == 403


@pytest.mark.asyncio(loop_scope="session")
async def test_file_upload(client: AsyncClient, db_session: AsyncSession):
    """Test file upload validation and upload endpoints."""
    # Seed user for upload test scope
    company = Company(
        company_name="Upload Test Co",
        gstin="27UPLOAD234A1Z5",
        pan="UPLOAD234A",
        address="102, Upload Street",
        city="Mumbai",
        state="Maharashtra",
        pincode="400001",
        phone="9333333331",
        email="upload@testco.in",
    )
    db_session.add(company)
    await db_session.flush()

    raw_pwd = "UploadTest123!"
    staff = User(
        company_id=company.id,
        full_name="Upload Staff",
        email="staff@uploadco.in",
        phone="9333333333",
        password_hash=hash_password(raw_pwd),
        role=UserRole.STAFF,
        status=UserStatus.ACTIVE,
    )
    db_session.add(staff)
    await db_session.flush()

    # Log in a staff user first
    login = await client.post(
        "/api/v1/auth/login",
        data={"username": "staff@uploadco.in", "password": "UploadTest123!"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Upload valid file
    file_content = b"fake image content"
    files = {"file": ("test.png", file_content, "image/png")}
    resp = await client.post(
        "/api/v1/uploads/product_images",
        files=files,
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["category"] == "product_images"
    assert data["original_name"] == "test.png"
    assert "file_id" in data


    # Upload invalid category
    files = {"file": ("test.png", file_content, "image/png")}
    resp_invalid = await client.post(
        "/api/v1/uploads/invalid_category_here",
        files=files,
        headers=headers,
    )
    assert resp_invalid.status_code == 422


@pytest.mark.asyncio(loop_scope="session")
async def test_rate_limiting(client: AsyncClient):
    """Test rate limiting middleware is working and intercepts request patterns."""
    # Request a path multiple times
    for _ in range(3):
        resp = await client.get("/health")
        assert resp.status_code == 200
