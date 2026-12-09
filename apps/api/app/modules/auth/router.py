from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.schemas import (
    CompanyListResponse,
    CreateCompanyRequest,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    RegisterRequest,
    RegisterResponse,
    ResendOtpRequest,
    ResendOtpResponse,
    SwitchCompanyRequest,
    SwitchCompanyResponse,
    UserCompanyResponse,
    VerifyEmailRequest,
    VerifyEmailResponse,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
)
from app.modules.auth.service import (
    AccountLockedError,
    AuthService,
    AuthenticationError,
    CompanyAccessDeniedError,
    CompanyAlreadyExistsError,
    EmailNotVerifiedError,
    InvalidOtpError,
    OtpCooldownError,
    OtpExpiredError,
    UserAlreadyExistsError,
    VerificationNotFoundError,
    UserNotFoundError,
)
from app.shared.middleware.authenticate import CurrentUser
from app.shared.middleware.rate_limiter import LoginRateLimiter, RateLimitExceededError


router = APIRouter(prefix="/auth", tags=["Auth"])
company_router = APIRouter(prefix="/companies", tags=["Account Switching"])


def auth_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"code": "UNAUTHORIZED", "message": "Invalid credentials or session"},
    )


# ----------------------------------------------------------------------
# Registration — public endpoints, no auth required (workflows.md §1.0)
# ----------------------------------------------------------------------

@router.post(
    "/register",
    response_model=RegisterResponse,
    response_model_by_alias=True,
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> RegisterResponse:
    try:
        return AuthService(db).register(payload)
    except UserAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DUPLICATE", "message": "An account with this email already exists."},
        ) from exc
    except CompanyAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DUPLICATE", "message": "A company with this GSTIN already exists."},
        ) from exc


@router.post("/verify-email", response_model=VerifyEmailResponse, response_model_by_alias=True)
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)) -> VerifyEmailResponse:
    try:
        user, membership, company, access_token, refresh_token = AuthService(db).verify_email(
            user_id=payload.user_id, otp=payload.otp
        )
    except VerificationNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "No pending verification for this account."},
        ) from exc
    except OtpExpiredError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OTP_EXPIRED", "message": "This code has expired. Request a new one."},
        ) from exc
    except InvalidOtpError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_OTP", "message": "That code isn't correct."},
        ) from exc

    return VerifyEmailResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=AuthService.serialize_user(user),
        active_company=AuthService.serialize_membership(membership, company),
    )


@router.post("/resend-otp", response_model=ResendOtpResponse, response_model_by_alias=True)
def resend_otp(payload: ResendOtpRequest, db: Session = Depends(get_db)) -> ResendOtpResponse:
    try:
        AuthService(db).resend_otp(user_id=payload.user_id)
    except OtpCooldownError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "RATE_LIMITED",
                "message": f"Please wait {exc.retry_after_seconds}s before requesting another code.",
            },
            headers={"Retry-After": str(exc.retry_after_seconds)},
        ) from exc
    except VerificationNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Account not found or already verified."},
        ) from exc

    return ResendOtpResponse(message="Verification code sent successfully.", expires_in_seconds=600)


# ----------------------------------------------------------------------
# Login
# ----------------------------------------------------------------------

@router.post("/login", response_model=LoginResponse, response_model_by_alias=True)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)) -> LoginResponse:
    client_ip = request.client.host if request.client else "unknown"
    try:
        LoginRateLimiter().enforce(client_ip)
    except RateLimitExceededError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "RATE_LIMITED", "message": "Too many login attempts. Try again later."},
        ) from exc

    try:
        user, companies, active_company, access_token, refresh_token = AuthService(db).login(
            email=str(payload.email), password=payload.password
        )
    except AccountLockedError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "RATE_LIMITED", "message": "Too many failed login attempts. Try again later."},
        ) from exc
    except EmailNotVerifiedError as exc:
        # Distinct from a generic auth failure — the password was correct.
        # The client should route to the OTP-entry screen, not show "wrong
        # password", and needs the user_id to call /auth/resend-otp.
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "EMAIL_NOT_VERIFIED",
                "message": "Please verify your email before logging in.",
                "userId": str(exc.user_id),
            },
        ) from exc
    except AuthenticationError as exc:
        raise auth_error() from exc

    return LoginResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        user=AuthService.serialize_user(user),
        companies=companies,
        active_company=active_company,
    )


@router.post("/refresh", response_model=RefreshTokenResponse, response_model_by_alias=True)
def refresh(payload: RefreshTokenRequest, db: Session = Depends(get_db)) -> RefreshTokenResponse:
    try:
        access_token = AuthService(db).refresh_access_token(payload.refresh_token)
    except AuthenticationError as exc:
        raise auth_error() from exc
    return RefreshTokenResponse(access_token=access_token)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(current_user: CurrentUser, db: Session = Depends(get_db)) -> Response:
    AuthService(db).logout(current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/companies", response_model=CompanyListResponse)
def list_companies(current_user: CurrentUser, db: Session = Depends(get_db)) -> CompanyListResponse:
    return CompanyListResponse(data=AuthService(db).list_companies(current_user.user_id))


@company_router.post("", response_model=UserCompanyResponse, status_code=status.HTTP_201_CREATED)
def create_company(
    payload: CreateCompanyRequest,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserCompanyResponse:
    try:
        company = AuthService(db).create_company(
            current_user=current_user,
            company_name=payload.company_name,
            company_gstin=payload.company_gstin,
            company_state=payload.company_state,
        )
    except CompanyAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "DUPLICATE", "message": "A company with this GSTIN already exists."},
        ) from exc
    # No access token is issued here. The client explicitly switches to the
    # new company, preserving the active company until it makes that choice.
    return company


@company_router.post("/{company_id}/deactivate", response_model=UserCompanyResponse)
def deactivate_company(
    company_id: str,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserCompanyResponse:
    from uuid import UUID
    from app.modules.company.service import CompanyService
    return CompanyService(db).deactivate_company(UUID(company_id), current_user)


@company_router.post("/{company_id}/reactivate", response_model=UserCompanyResponse)
def reactivate_company(
    company_id: str,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> UserCompanyResponse:
    from uuid import UUID
    from app.modules.company.service import CompanyService
    return CompanyService(db).reactivate_company(UUID(company_id), current_user)


@company_router.get("/{company_id}/deletion-preview")
def get_deletion_preview(
    company_id: str,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> dict:
    from uuid import UUID
    from app.modules.company.service import CompanyService
    return CompanyService(db).get_deletion_preview(UUID(company_id), current_user)


@company_router.delete("/{company_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_company(
    company_id: str,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> Response:
    from uuid import UUID
    from app.modules.company.service import CompanyService
    CompanyService(db).delete_company(UUID(company_id), current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)



@router.post("/switch-company", response_model=SwitchCompanyResponse, response_model_by_alias=True)
def switch_company(
    payload: SwitchCompanyRequest,
    current_user: CurrentUser,
    db: Session = Depends(get_db),
) -> SwitchCompanyResponse:
    try:
        access_token, company = AuthService(db).switch_company(current_user, payload.company_id)
    except CompanyAccessDeniedError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={"code": "COMPANY_ACCESS_DENIED", "message": "User is not a member of this company"},
        ) from exc
    return SwitchCompanyResponse(access_token=access_token, company=company)


@router.post("/forgot-password", response_model=ForgotPasswordResponse, response_model_by_alias=True)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)) -> ForgotPasswordResponse:
    try:
        email_masked, expires_in_seconds = AuthService(db).forgot_password(payload.email)
        return ForgotPasswordResponse(
            message="Verification code sent successfully.",
            email_masked=email_masked,
            expires_in_seconds=expires_in_seconds
        )
    except UserNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "No account found with this email address."},
        ) from exc


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    try:
        AuthService(db).reset_password(
            email=payload.email,
            otp=payload.otp,
            new_password=payload.new_password
        )
        return {"message": "Your password has been reset successfully."}
    except UserNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "No account found with this email address."},
        ) from exc
    except VerificationNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "No active password reset request found."},
        ) from exc
    except OtpExpiredError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "OTP_EXPIRED", "message": "This code has expired. Request a new one."},
        ) from exc
    except InvalidOtpError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_OTP", "message": "That code isn't correct."},
        ) from exc

