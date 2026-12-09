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
from app.db.models.company import Company
from app.db.models.email_verification import EmailVerification, VerificationPurpose
from app.db.models.refresh_token import RefreshToken
from app.db.models.user import User
from app.db.models.user_company import UserCompany, UserRole
from app.modules.auth.repository import AuthRepository
from app.modules.auth.schemas import (
    AuthUserResponse,
    RegisterRequest,
    RegisterResponse,
    UserCompanyResponse,
)

pwd_context = CryptContext(schemes=["bcrypt_sha256"], deprecated="auto")
MAX_FAILED_LOGIN_ATTEMPTS = 5
ACCOUNT_LOCK_DURATION = timedelta(minutes=15)
OTP_EXPIRY = timedelta(minutes=10)
OTP_RESEND_COOLDOWN = timedelta(seconds=60)


class UserAlreadyExistsError(Exception):
    """A user with the supplied email already exists."""


class UserNotFoundError(Exception):
    """The requested user was not found."""


class CompanyAlreadyExistsError(Exception):
    """A company with the supplied GSTIN already exists."""


class AuthenticationError(Exception):
    """Credentials, token, or account status is invalid."""


class TokenExpiredError(AuthenticationError):
    """The access token was validly signed but has expired."""


class AccountLockedError(Exception):
    """The user has exceeded the permitted login attempts."""


class CompanyAccessDeniedError(Exception):
    """The user is not a member of the requested company."""


class EmailNotVerifiedError(AuthenticationError):
    """Credentials were correct, but the account's email isn't verified yet."""

    def __init__(self, user_id: UUID):
        super().__init__()
        self.user_id = user_id


class VerificationNotFoundError(Exception):
    """No pending email verification exists for this user."""


class InvalidOtpError(Exception):
    """The supplied OTP does not match the one on record."""


class OtpExpiredError(Exception):
    """A matching OTP existed but its expiry window has passed."""


class OtpCooldownError(Exception):
    """A new OTP was requested before the resend cooldown elapsed."""

    def __init__(self, retry_after_seconds: int):
        super().__init__()
        self.retry_after_seconds = retry_after_seconds


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: UUID
    company_id: UUID
    role: str
    permissions: list[str]
    session_id: UUID | None = None


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.repository = AuthRepository(db)

    # ------------------------------------------------------------------
    # Password / token helpers
    # ------------------------------------------------------------------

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
    def _generate_otp() -> str:
        return f"{secrets.randbelow(1_000_000):06d}"

    @staticmethod
    def _hash_otp(otp: str) -> str:
        return hashlib.sha256(otp.encode("utf-8")).hexdigest()

    @staticmethod
    def _mask_email(email: str) -> str:
        """j***@example.com — enough for the user to recognize their own inbox."""
        local, _, domain = email.partition("@")
        if len(local) <= 2:
            masked_local = local[0] + "*" * max(len(local) - 1, 1)
        else:
            masked_local = local[0] + "*" * (len(local) - 2) + local[-1]
        return f"{masked_local}@{domain}"

    @staticmethod
    def _role_value(membership: UserCompany) -> str:
        return membership.role.lower()

    @staticmethod
    def _permissions_value(membership: UserCompany) -> list[str]:
        ALL_PERMISSIONS = ["dashboard", "customers", "vendors", "products", "settings"]
        if membership.role.lower() == "admin":
            return ALL_PERMISSIONS
        return membership.permissions if membership.permissions is not None else ALL_PERMISSIONS

    @classmethod
    def serialize_membership(cls, membership: UserCompany, company: Company) -> UserCompanyResponse:
        return UserCompanyResponse(
            company_id=company.id,
            company_name=company.name,
            gstin=company.gstin,
            role=cls._role_value(membership),
            is_default=membership.is_default,
            is_active=company.is_active,
            permissions=cls._permissions_value(membership),
        )

    @staticmethod
    def serialize_user(user: User) -> AuthUserResponse:
        return AuthUserResponse(id=user.id, name=user.full_name, email=user.email)

    def _create_access_token(self, *, user_id: UUID, company_id: UUID, role: str, permissions: list[str], session_id: UUID | None) -> str:
        now = datetime.now(UTC)
        payload = {
            "sub": str(user_id),
            "user_id": str(user_id),
            "company_id": str(company_id),
            "role": role,
            "permissions": permissions,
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

    def _issue_session(self, *, user: User, membership: UserCompany, company: Company) -> tuple[str, str]:
        """Shared by verify_email and login — one place that mints a token pair."""
        raw_refresh_token, stored_refresh_token = self._create_refresh_token(
            user_id=user.id, company_id=company.id,
        )
        access_token = self._create_access_token(
            user_id=user.id,
            company_id=company.id,
            role=self._role_value(membership),
            permissions=self._permissions_value(membership),
            session_id=stored_refresh_token.id,
        )
        return access_token, raw_refresh_token

    def _seed_default_tax_rates(self, company_id: UUID) -> None:
        from app.db.models.tax_rate import TaxRate
        default_rates = [
            {"name": "GST Exempt", "rate": 0.0},
            {"name": "GST 0.25%", "rate": 0.25},
            {"name": "GST 3%", "rate": 3.0},
            {"name": "GST 5%", "rate": 5.0},
            {"name": "GST 18%", "rate": 18.0},
            {"name": "GST 40%", "rate": 40.0},
        ]
        for dr in default_rates:
            self.db.add(
                TaxRate(
                    company_id=company_id,
                    name=dr["name"],
                    rate=dr["rate"],
                    is_active=True,
                )
            )

    # ------------------------------------------------------------------
    # Registration (workflows.md §1.0)
    # ------------------------------------------------------------------

    def register(self, request: RegisterRequest) -> RegisterResponse:
        if self.repository.get_user_by_email(request.email.lower()):
            raise UserAlreadyExistsError()
        if request.company_gstin and self.repository.get_company_by_gstin(request.company_gstin):
            raise CompanyAlreadyExistsError()

        otp = self._generate_otp()

        company = Company(
            name=request.company_name,
            gstin=request.company_gstin,
            state=request.company_state,
        )
        user = User(
            full_name=request.owner_name,
            email=request.email.lower(),
            phone=request.phone,
            password_hash=self.hash_password(request.password),
        )

        try:
            company = self.repository.create_company(company)
            self._seed_default_tax_rates(company.id)
            user = self.repository.create_user(user)

            membership = UserCompany(
                user_id=user.id,
                company_id=company.id,
                role=UserRole.ADMIN,
                is_default=True,
            )
            self.repository.create_user_company(membership)

            verification = EmailVerification(
                user_id=user.id,
                otp_hash=self._hash_otp(otp),
                purpose=VerificationPurpose.REGISTER,
                expires_at=datetime.now(UTC) + OTP_EXPIRY,
            )
            self.repository.create_email_verification(verification)

            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

        self._deliver_otp(user.email, otp, context="Registration")

        return RegisterResponse(
            message="Verification code sent successfully.",
            user_id=user.id,
            email_masked=self._mask_email(user.email),
            expires_in_seconds=int(OTP_EXPIRY.total_seconds()),
        )

    def create_company(
        self, *, current_user: AuthenticatedUser, company_name: str, company_gstin: str | None, company_state: str
    ) -> UserCompanyResponse:
        """Create an additional business for the current verified user."""
        if company_gstin and self.repository.get_company_by_gstin(company_gstin):
            raise CompanyAlreadyExistsError()

        try:
            company = self.repository.create_company(
                Company(name=company_name, gstin=company_gstin, state=company_state)
            )
            self._seed_default_tax_rates(company.id)
            membership = self.repository.create_user_company(
                UserCompany(
                    user_id=current_user.user_id,
                    company_id=company.id,
                    role=UserRole.ADMIN,
                    is_default=False,
                )
            )
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return self.serialize_membership(membership, company)

    def verify_email(self, *, user_id: UUID, otp: str) -> tuple[User, UserCompany, Company, str, str]:
        user = self.repository.get_user_by_id(user_id)
        if not user:
            raise VerificationNotFoundError()

        verification = self.repository.get_email_verification(user_id, VerificationPurpose.REGISTER)
        if not verification:
            raise VerificationNotFoundError()

        if verification.expires_at <= datetime.now(UTC):
            raise OtpExpiredError()

        # Constant-time comparison — this is a secret credential, same as a password.
        if not secrets.compare_digest(verification.otp_hash, self._hash_otp(otp)):
            raise InvalidOtpError()

        self.repository.mark_email_verification_verified(verification)
        self.repository.mark_email_verified(user)

        default = self.repository.get_default_user_company(user.id)
        if not default:
            # Should be unreachable: registration always creates the default
            # membership in the same transaction as the user row itself.
            self.db.rollback()
            raise AuthenticationError()
        membership, company = default

        access_token, raw_refresh_token = self._issue_session(user=user, membership=membership, company=company)
        self.db.commit()
        return user, membership, company, access_token, raw_refresh_token

    def resend_otp(self, *, user_id: UUID) -> User:
        user = self.repository.get_user_by_id(user_id)
        if not user or user.email_verified:
            # Either the account doesn't exist, or there's nothing left to
            # verify — both are "not found" from the caller's point of view.
            raise VerificationNotFoundError()

        existing = self.repository.get_email_verification(user_id, VerificationPurpose.REGISTER)
        if existing:
            elapsed = (datetime.now(UTC) - existing.created_at).total_seconds()
            remaining = OTP_RESEND_COOLDOWN.total_seconds() - elapsed
            if remaining > 0:
                raise OtpCooldownError(retry_after_seconds=int(remaining) + 1)

        otp = self._generate_otp()
        verification = EmailVerification(
            user_id=user.id,
            otp_hash=self._hash_otp(otp),
            purpose=VerificationPurpose.REGISTER,
            expires_at=datetime.now(UTC) + OTP_EXPIRY,
        )
        self.repository.create_email_verification(verification)
        self.db.commit()

        # The previous OTP is never explicitly revoked — it doesn't need to
        # be. verify_email always reads the most recently created unverified
        # row, so the old one becomes unreachable the moment this one exists.
        self._deliver_otp(user.email, otp, context="Resent")
        return user

    @staticmethod
    def _deliver_otp(email: str, otp: str, *, context: str) -> None:
        # Deliver via local/configured SMTP server
        from app.shared.utils.email import send_otp_email_async
        send_otp_email_async(email, otp, context)

        if settings.env == "development":
            print(f"[DEV ONLY] {context} OTP for {email}: {otp}")

    # ------------------------------------------------------------------
    # Login (workflows.md §1.1)
    # ------------------------------------------------------------------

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

        if not user.email_verified:
            # Correct password, but workflows.md §1.0 is explicit: no JWT
            # until the OTP is confirmed. Carries user_id so the client can
            # go straight to the "verify your email" screen and offer resend,
            # instead of a dead-end "invalid credentials" message.
            self.db.commit()
            raise EmailNotVerifiedError(user.id)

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

        access_token, raw_refresh_token = self._issue_session(user=user, membership=membership, company=company)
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
            permissions=self._permissions_value(user_company),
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
        if not company.is_active and self._role_value(user_company) != "admin":
            from fastapi import HTTPException, status
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "BUSINESS_INACTIVE",
                    "message": "This business is inactive. Please contact your administrator."
                }
            )
        access_token = self._create_access_token(
            user_id=current_user.user_id,
            company_id=company_id,
            role=self._role_value(user_company),
            permissions=self._permissions_value(user_company),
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

    def validate_access_session(self, token_user: AuthenticatedUser) -> AuthenticatedUser:
        """Resolve JWT claims against the live session and company membership.

        Access tokens contain a snapshot of the selected company, role, and
        permissions.  Those claims must not keep working after the session is
        revoked, the user is deactivated, or their company membership changes.
        """
        if not token_user.session_id:
            raise AuthenticationError()

        session = self.repository.get_refresh_token_by_id(token_user.session_id)
        if (
            not session
            or session.revoked
            or session.expires_at <= datetime.now(UTC)
            or session.user_id != token_user.user_id
            or session.company_id != token_user.company_id
        ):
            raise AuthenticationError()

        user = self.repository.get_user_by_id(token_user.user_id)
        if not user or not user.is_active or not user.email_verified:
            raise AuthenticationError()

        membership = self.repository.get_user_company(token_user.user_id, token_user.company_id)
        if not membership:
            raise AuthenticationError()

        user_company, company = membership
        if not company.is_active and self._role_value(user_company) != "admin":
            from fastapi import HTTPException, status
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={
                    "code": "BUSINESS_INACTIVE",
                    "message": "This business is inactive. Please contact your administrator."
                }
            )

        return AuthenticatedUser(
            user_id=user.id,
            company_id=user_company.company_id,
            role=self._role_value(user_company),
            permissions=self._permissions_value(user_company),
            session_id=session.id,
        )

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
                permissions=list(payload.get("permissions", [])),
                session_id=UUID(payload["sid"]) if payload.get("sid") else None,
            )
        except ExpiredSignatureError as exc:
            raise TokenExpiredError() from exc
        except (JWTError, KeyError, ValueError, TypeError) as exc:
            raise AuthenticationError() from exc

    def forgot_password(self, email: str) -> tuple[str, int]:
        user = self.repository.get_user_by_email(email.lower())
        if not user or not user.is_active:
            raise UserNotFoundError()

        otp = self._generate_otp()
        verification = EmailVerification(
            user_id=user.id,
            otp_hash=self._hash_otp(otp),
            purpose=VerificationPurpose.PASSWORD_RESET,
            expires_at=datetime.now(UTC) + OTP_EXPIRY,
        )
        self.repository.create_email_verification(verification)
        self.db.commit()

        self._deliver_otp(user.email, otp, context="Password Reset")
        return self._mask_email(user.email), int(OTP_EXPIRY.total_seconds())

    def reset_password(self, email: str, otp: str, new_password: str) -> None:
        user = self.repository.get_user_by_email(email.lower())
        if not user or not user.is_active:
            raise UserNotFoundError()

        verification = self.repository.get_email_verification(user.id, VerificationPurpose.PASSWORD_RESET)
        if not verification:
            raise VerificationNotFoundError()

        if verification.expires_at <= datetime.now(UTC):
            raise OtpExpiredError()

        if not secrets.compare_digest(verification.otp_hash, self._hash_otp(otp)):
            raise InvalidOtpError()

        user.password_hash = self.hash_password(new_password)
        self.repository.mark_email_verification_verified(verification)
        self.db.commit()

