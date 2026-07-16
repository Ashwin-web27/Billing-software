"""Authentication and company-switching business logic."""

from __future__ import annotations

import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from uuid import UUID

from jose import ExpiredSignatureError, JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.config import settings
from app.db.models.refresh_token import RefreshToken
from app.db.models.user import User
from app.db.models.user_company import UserCompany
from app.modules.auth.repository import AuthRepository
from app.modules.auth.schemas import AuthUserResponse, UserCompanyResponse


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
MAX_FAILED_LOGIN_ATTEMPTS = 5
ACCOUNT_LOCK_DURATION = timedelta(minutes=15)


class AuthenticationError(Exception):
    """Credentials, token, or account status is invalid."""


class TokenExpiredError(AuthenticationError):
    """The access token was validly signed but has expired."""


class AccountLockedError(Exception):
    """The user has exceeded the permitted login attempts."""


class CompanyAccessDeniedError(Exception):
    """The user is not a member of the requested company."""


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: UUID
    company_id: UUID
    role: str
    session_id: UUID | None = None


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = AuthRepository(db)

    @staticmethod
    def hash_password(password: str) -> str:
        return pwd_context.hash(password)

    @staticmethod
    def verify_password(password: str, password_hash: str) -> bool:
        return pwd_context.verify(password, password_hash)

    @staticmethod
    def _hash_refresh_token(token: str) -> str:
        return hashlib.sha256(token.encode("utf-8")).hexdigest()

    @staticmethod
    def _role_value(membership: UserCompany) -> str:
        return membership.role.value.lower()

    @classmethod
    def serialize_membership(cls, membership: UserCompany, company) -> UserCompanyResponse:
        return UserCompanyResponse(
            company_id=company.id,
            company_name=company.name,
            gstin=company.gstin,
            role=cls._role_value(membership),
            is_default=membership.is_default,
        )

    @staticmethod
    def serialize_user(user: User) -> AuthUserResponse:
        return AuthUserResponse(id=user.id, name=user.full_name, email=user.email)

    def _create_access_token(
        self,
        *,
        user_id: UUID,
        company_id: UUID,
        role: str,
        session_id: UUID | None,
    ) -> str:
        now = datetime.now(UTC)
        payload = {
            "sub": str(user_id),
            "user_id": str(user_id),
            "company_id": str(company_id),
            "role": role,
            "type": "access",
            "iat": now,
            "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
        }
        if session_id:
            payload["sid"] = str(session_id)
        return jwt.encode(payload, settings.jwt_signing_key, algorithm=settings.jwt_algorithm)

    def _create_refresh_token(self, *, user_id: UUID, company_id: UUID) -> tuple[str, RefreshToken]:
        raw_token = secrets.token_urlsafe(48)
        refresh_token = RefreshToken(
            user_id=user_id,
            company_id=company_id,
            token_hash=self._hash_refresh_token(raw_token),
            expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days),
        )
        self.repository.create_refresh_token(refresh_token)
        return raw_token, refresh_token

    def login(self, *, email: str, password: str) -> tuple[User, list[UserCompanyResponse], UserCompanyResponse, str, str]:
        user = self.repository.get_user_by_email(email.lower())
        now = datetime.now(UTC)
        if not user or not user.is_active:
            raise AuthenticationError()

        if user.locked_until:
            if user.locked_until > now:
                raise AccountLockedError()
            # The lock window has elapsed. Start a fresh attempt window.
            self.repository.reset_login_failures(user)

        if not self.verify_password(password, user.password_hash):
            lock_at = now + ACCOUNT_LOCK_DURATION if user.failed_attempt_count + 1 >= MAX_FAILED_LOGIN_ATTEMPTS else None
            self.repository.record_login_failure(user, lock_at)
            self.db.commit()
            if lock_at:
                raise AccountLockedError()
            raise AuthenticationError()

        self.repository.reset_login_failures(user)
        memberships = self.repository.list_user_companies(user.id)
        if not memberships:
            # A login without a company cannot receive a tenant-scoped token.
            self.db.commit()
            raise AuthenticationError()

        companies = [self.serialize_membership(membership, company) for membership, company in memberships]
        if len(companies) == 1:
            membership, company = memberships[0]
        else:
            default_membership = self.repository.get_default_user_company(user.id)
            membership, company = default_membership if default_membership else memberships[0]
        selected = self.serialize_membership(membership, company)

        raw_refresh_token, stored_refresh_token = self._create_refresh_token(
            user_id=user.id,
            company_id=company.id,
        )
        # A default company-scoped token is issued so that the authenticated
        # client can call the protected company-switch endpoint immediately.
        access_token = self._create_access_token(
            user_id=user.id,
            company_id=company.id,
            role=self._role_value(membership),
            session_id=stored_refresh_token.id,
        )
        self.db.commit()
        return user, companies, selected, access_token, raw_refresh_token

    def refresh_access_token(self, raw_refresh_token: str) -> str:
        token = self.repository.get_refresh_token(self._hash_refresh_token(raw_refresh_token))
        if not token or token.revoked or token.expires_at <= datetime.now(UTC):
            raise AuthenticationError()

        membership = self.repository.get_user_company(token.user_id, token.company_id)
        if not membership:
            raise AuthenticationError()
        user_company, _ = membership
        return self._create_access_token(
            user_id=token.user_id,
            company_id=token.company_id,
            role=self._role_value(user_company),
            session_id=token.id,
        )

    def list_companies(self, user_id: UUID) -> list[UserCompanyResponse]:
        return [
            self.serialize_membership(membership, company)
            for membership, company in self.repository.list_user_companies(user_id)
        ]

    def switch_company(self, current_user: AuthenticatedUser, company_id: UUID) -> tuple[str, UserCompanyResponse]:
        membership = self.repository.get_user_company(current_user.user_id, company_id)
        if not membership:
            raise CompanyAccessDeniedError()
        user_company, company = membership
        access_token = self._create_access_token(
            user_id=current_user.user_id,
            company_id=company_id,
            role=self._role_value(user_company),
            session_id=current_user.session_id,
        )
        if current_user.session_id:
            # Refresh tokens stay the same when switching, but their active
            # company must follow the new access-token scope.
            self.repository.set_refresh_token_company(current_user.session_id, company_id)
            self.db.commit()
        return access_token, self.serialize_membership(user_company, company)

    def logout(self, current_user: AuthenticatedUser) -> None:
        if current_user.session_id:
            self.repository.revoke_refresh_token_by_id(current_user.session_id)
            self.db.commit()

    @staticmethod
    def decode_access_token(token: str) -> AuthenticatedUser:
        try:
            payload = jwt.decode(token, settings.jwt_verification_key, algorithms=[settings.jwt_algorithm])
            if payload.get("type") != "access":
                raise AuthenticationError()
            return AuthenticatedUser(
                user_id=UUID(payload["user_id"]),
                company_id=UUID(payload["company_id"]),
                role=str(payload["role"]),
                session_id=UUID(payload["sid"]) if payload.get("sid") else None,
            )
        except ExpiredSignatureError as exc:
            raise TokenExpiredError() from exc
        except (JWTError, KeyError, ValueError, TypeError) as exc:
            raise AuthenticationError() from exc
