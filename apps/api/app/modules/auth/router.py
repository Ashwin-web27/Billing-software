from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.schemas import (
    CompanyListResponse,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    SwitchCompanyRequest,
    SwitchCompanyResponse,
)
from app.modules.auth.service import (
    AccountLockedError,
    AuthService,
    AuthenticationError,
    CompanyAccessDeniedError,
)
from app.shared.middleware.authenticate import CurrentUser
from app.shared.middleware.rate_limiter import LoginRateLimiter, RateLimitExceededError


router = APIRouter(prefix="/auth", tags=["Auth"])


def auth_error() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"code": "UNAUTHORIZED", "message": "Invalid credentials or session"},
    )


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
