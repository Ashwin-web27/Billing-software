"""Tests for live validation of JWT-backed access sessions."""

import os
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4

import pytest

# Allow these unit tests to run without a developer .env file.  They never
# create an engine connection because the repository is replaced below.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("DATABASE_URL", "postgresql://unused")
os.environ.setdefault("REDIS_URL", "redis://unused")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret")

from app.modules.auth.service import (  # noqa: E402
    AuthService,
    AuthenticatedUser,
    AuthenticationError,
)


class FakeAuthRepository:
    def __init__(self, *, user, session, membership):
        self.user = user
        self.session = session
        self.membership = membership

    def get_refresh_token_by_id(self, _token_id):
        return self.session

    def get_user_by_id(self, _user_id):
        return self.user

    def get_user_company(self, _user_id, _company_id):
        return self.membership


def make_service(*, user, session, membership) -> AuthService:
    service = AuthService.__new__(AuthService)
    service.repository = FakeAuthRepository(user=user, session=session, membership=membership)
    return service


def make_context(*, role="STAFF", permissions=None):
    user_id = uuid4()
    company_id = uuid4()
    session_id = uuid4()
    user = SimpleNamespace(id=user_id, is_active=True, email_verified=True)
    session = SimpleNamespace(
        id=session_id,
        user_id=user_id,
        company_id=company_id,
        revoked=False,
        expires_at=datetime.now(UTC) + timedelta(days=1),
    )
    membership = (SimpleNamespace(company_id=company_id, role=role, permissions=permissions), object())
    token_user = AuthenticatedUser(
        user_id=user_id,
        company_id=company_id,
        role="admin",  # Deliberately stale claim.
        permissions=["settings"],
        session_id=session_id,
    )
    return user, session, membership, token_user


def test_live_membership_replaces_stale_role_and_permissions():
    user, session, membership, token_user = make_context(permissions=["products"])

    current_user = make_service(user=user, session=session, membership=membership).validate_access_session(token_user)

    assert current_user.role == "staff"
    assert current_user.permissions == ["products"]


@pytest.mark.parametrize("invalid_state", ["revoked", "expired", "removed", "company_changed"])
def test_invalid_session_or_removed_membership_rejects_access(invalid_state):
    user, session, membership, token_user = make_context()
    if invalid_state == "revoked":
        session.revoked = True
    elif invalid_state == "expired":
        session.expires_at = datetime.now(UTC) - timedelta(seconds=1)
    elif invalid_state == "removed":
        membership = None
    elif invalid_state == "company_changed":
        session.company_id = uuid4()

    service = make_service(user=user, session=session, membership=membership)
    with pytest.raises(AuthenticationError):
        service.validate_access_session(token_user)
