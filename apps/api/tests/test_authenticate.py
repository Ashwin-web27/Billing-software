"""Regression tests for the HTTP authentication dependency."""

import os
import sys
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("DATABASE_URL", "postgresql://unused")
os.environ.setdefault("REDIS_URL", "redis://unused")
os.environ.setdefault("JWT_SECRET_KEY", "test-secret")

from app.modules.auth.service import AuthenticatedUser  # noqa: E402
from app.shared.middleware import authenticate  # noqa: E402


def test_missing_bearer_token_returns_401() -> None:
    with pytest.raises(HTTPException) as exc:
        authenticate.get_current_user(credentials=None, db=object())

    assert exc.value.status_code == 401
    assert exc.value.detail["code"] == "UNAUTHORIZED"


def test_valid_bearer_token_is_used_for_decoding(monkeypatch: pytest.MonkeyPatch) -> None:
    expected_user = AuthenticatedUser(
        user_id=uuid4(),
        company_id=uuid4(),
        role="admin",
        permissions=[],
        session_id=uuid4(),
    )
    decoded_token: list[str] = []

    def decode_access_token(token: str) -> AuthenticatedUser:
        decoded_token.append(token)
        return expected_user

    monkeypatch.setattr(authenticate.AuthService, "decode_access_token", decode_access_token)
    monkeypatch.setattr(
        authenticate.AuthService,
        "validate_access_session",
        lambda _self, token_user: token_user,
    )

    current_user = authenticate.get_current_user(
        credentials=HTTPAuthorizationCredentials(scheme="Bearer", credentials="valid-token"),
        db=object(),
    )

    assert current_user == expected_user
    assert decoded_token == ["valid-token"]
