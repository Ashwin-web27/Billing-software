from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.db.models.company import Company
from app.db.models.email_verification import (
    EmailVerification,
    VerificationPurpose,
)
from app.db.models.refresh_token import RefreshToken
from app.db.models.user import User
from app.db.models.user_company import UserCompany


class AuthRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email)
        return self.db.scalar(stmt)

    def get_company_by_gstin(self, gstin: str) -> Company | None:
        return self.db.scalar(select(Company).where(Company.gstin == gstin))

    # ------------------------------------------------------------------
    # Registration
    # ------------------------------------------------------------------

    def get_user_by_id(self, user_id: UUID) -> User | None:
        return self.db.get(User, user_id)

    def create_user(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        self.db.refresh(user)
        return user

    def create_company(self, company: Company) -> Company:
        self.db.add(company)
        self.db.flush()
        self.db.refresh(company)
        return company

    def create_user_company(self, user_company: UserCompany) -> UserCompany:
        self.db.add(user_company)
        self.db.flush()
        self.db.refresh(user_company)
        return user_company

    def mark_email_verified(self, user: User) -> None:
        user.email_verified = True

    def create_email_verification(
        self,
        verification: EmailVerification,
    ) -> EmailVerification:
        self.db.add(verification)
        self.db.flush()
        self.db.refresh(verification)
        return verification

    def get_email_verification(
        self,
        user_id: UUID,
        purpose: VerificationPurpose,
    ) -> EmailVerification | None:
        stmt = (
            select(EmailVerification)
            .where(
                EmailVerification.user_id == user_id,
                EmailVerification.purpose == purpose,
                EmailVerification.verified_at.is_(None),
            )
            .order_by(EmailVerification.created_at.desc())
        )
        return self.db.scalar(stmt)

    def mark_email_verification_verified(
        self,
        verification: EmailVerification,
    ) -> None:
        verification.verified_at = datetime.now(UTC)

    def list_user_companies(self, user_id: UUID) -> list[tuple[UserCompany, Company]]:
        stmt = (
            select(UserCompany, Company)
            .join(Company, Company.id == UserCompany.company_id)
            .where(UserCompany.user_id == user_id)
            .order_by(UserCompany.is_default.desc(), Company.name)
        )
        return list(self.db.execute(stmt).all())

    def get_user_company(self, user_id: UUID, company_id: UUID) -> tuple[UserCompany, Company] | None:
        stmt = (
            select(UserCompany, Company)
            .join(Company, Company.id == UserCompany.company_id)
            .where(UserCompany.user_id == user_id, UserCompany.company_id == company_id)
        )
        return self.db.execute(stmt).one_or_none()

    def get_default_user_company(self, user_id: UUID) -> tuple[UserCompany, Company] | None:
        stmt = (
            select(UserCompany, Company)
            .join(Company, Company.id == UserCompany.company_id)
            .where(UserCompany.user_id == user_id, UserCompany.is_default.is_(True))
        )
        return self.db.execute(stmt).one_or_none()

    def create_refresh_token(self, refresh_token: RefreshToken) -> RefreshToken:
        self.db.add(refresh_token)
        self.db.flush()
        self.db.refresh(refresh_token)
        return refresh_token

    def revoke_refresh_token(self, token_hash: str) -> None:
        stmt = (
            select(RefreshToken)
            .where(RefreshToken.token_hash == token_hash)
        )

        token = self.db.scalar(stmt)

        if token:
            token.revoked = True

    def get_refresh_token(self, token_hash: str) -> RefreshToken | None:
        return self.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash))

    def get_refresh_token_by_id(self, token_id: UUID) -> RefreshToken | None:
        return self.db.get(RefreshToken, token_id)

    def revoke_refresh_token_by_id(self, token_id: UUID) -> None:
        token = self.db.get(RefreshToken, token_id)
        if token:
            token.revoked = True

    def set_refresh_token_company(self, token_id: UUID, company_id: UUID) -> None:
        token = self.db.get(RefreshToken, token_id)
        if token and not token.revoked:
            token.company_id = company_id

    def reset_login_failures(self, user: User) -> None:
        user.failed_attempt_count = 0
        user.locked_until = None

    def record_login_failure(self, user: User, locked_until: datetime | None) -> None:
        user.failed_attempt_count += 1
        if locked_until:
            user.locked_until = locked_until
