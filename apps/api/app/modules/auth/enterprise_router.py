"""
Enterprise authentication API endpoints.
"""

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.middleware.authenticate import get_current_user
from app.db.session import get_db
from app.db.models.company import User
from app.modules.auth.schemas import TokenResponse
from app.modules.auth.enterprise_schemas import (
    RefreshTokenRequest,
    SendVerificationRequest,
    VerifyEmailRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ChangePasswordRequest,
)
from app.modules.auth.enterprise_service import EnterpriseAuthService

router = APIRouter()


@router.post(
    "/refresh",
    response_model=TokenResponse,
    summary="Refresh access token using refresh token",
    description="Exchange a valid refresh token for a new access token and rotated refresh token.",
)
async def refresh_token_endpoint(
    req_in: RefreshTokenRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> TokenResponse:
    """Refresh session using refresh token."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    return await service.refresh_session(
        db,
        refresh_token=req_in.refresh_token,
        ip_address=ip_address,
        user_agent=user_agent
    )


@router.post(
    "/logout",
    status_code=status.HTTP_200_OK,
    summary="Log out of the current device session",
    description="Revokes the provided refresh token to terminate the session on this device.",
)
async def logout_endpoint(
    req_in: RefreshTokenRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Revoke refresh token and log activity if possible."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    # Extract user ID first to log LOGOUT activity if the token exists
    import hashlib
    token_hash = hashlib.sha256(req_in.refresh_token.encode("utf-8")).hexdigest()
    db_token = await service.refresh_repo.get_by_hash(db, token_hash)
    if db_token:
        await service.log_activity(
            db,
            user_id=db_token.user_id,
            action="LOGOUT",
            ip_address=ip_address,
            user_agent=user_agent
        )

    await service.revoke_session(db, refresh_token=req_in.refresh_token)
    return {"message": "Logged out successfully."}


@router.post(
    "/change-password",
    status_code=status.HTTP_200_OK,
    summary="Change password while authenticated",
    description="Update the logged-in user's password after validating their current password.",
)
async def change_password_endpoint(
    req_in: ChangePasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Change current authenticated user's password."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    await service.change_password(
        db,
        user=current_user,
        current_password=req_in.current_password,
        new_password=req_in.new_password,
        ip_address=ip_address,
        user_agent=user_agent
    )
    return {"message": "Password changed successfully."}


@router.post(
    "/forgot-password",
    status_code=status.HTTP_200_OK,
    summary="Request a password reset link/token",
    description="Generates a password reset token and saves request to DB. Returns success unconditionally.",
)
async def forgot_password_endpoint(
    req_in: ForgotPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Trigger forgot password token generation."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    token = await service.request_password_reset(db, email=req_in.email)

    if token:
        # Find user ID for activity logging
        user = await service.user_repo.get_by_email(db, req_in.email)
        if user:
            await service.log_activity(
                db,
                user_id=user.id,
                action="PASSWORD_RESET_REQUESTED",
                ip_address=ip_address,
                user_agent=user_agent
            )

    return {"message": "Password reset link has been sent to your email."}


@router.post(
    "/reset-password",
    status_code=status.HTTP_200_OK,
    summary="Reset password using reset token",
    description="Resets the password after validating the token.",
)
async def reset_password_endpoint(
    req_in: ResetPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Reset password using token."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    await service.reset_password(
        db,
        token=req_in.token,
        new_password=req_in.new_password,
        ip_address=ip_address,
        user_agent=user_agent
    )
    return {"message": "Password has been reset successfully."}


@router.post(
    "/send-verification",
    status_code=status.HTTP_200_OK,
    summary="Request an email verification token",
    description="Creates a new verification token for the user's email address.",
)
async def send_verification_endpoint(
    req_in: SendVerificationRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Trigger send verification token."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    await service.send_verification(db, email=req_in.email)

    # Log verification requested activity
    user = await service.user_repo.get_by_email(db, req_in.email)
    if user:
        await service.log_activity(
            db,
            user_id=user.id,
            action="VERIFICATION_REQUESTED",
            ip_address=ip_address,
            user_agent=user_agent
        )

    return {"message": "Verification link has been sent to your email."}


@router.post(
    "/verify-email",
    status_code=status.HTTP_200_OK,
    summary="Verify user email address using token",
    description="Validates the email verification token and marks the email address as verified.",
)
async def verify_email_endpoint(
    req_in: VerifyEmailRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Verify email using token."""
    ip_address = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")

    service = EnterpriseAuthService()
    await service.verify_email(
        db,
        token=req_in.token,
        ip_address=ip_address,
        user_agent=user_agent
    )
    return {"message": "Email verified successfully."}
