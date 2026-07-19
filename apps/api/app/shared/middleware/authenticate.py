from typing import Annotated

from fastapi import Depends, HTTPException, status, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.service import AuthenticatedUser, AuthenticationError, AuthService, TokenExpiredError


bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    token: Annotated[str | None, Query()] = None,
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    token_str = None
    if credentials and credentials.scheme.lower() == "bearer":
        token_str = credentials.credentials
    elif token:
        token_str = token

    if not token_str:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Missing or invalid access token"},
        )
    try:
        token_user = AuthService.decode_access_token(token_str)
        return AuthService(db).validate_access_session(token_user)
    except TokenExpiredError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "TOKEN_EXPIRED", "message": "Access token has expired"},
        ) from exc
    except AuthenticationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Missing or invalid access token"},
        ) from exc


CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]


def require_permission(feature: str):
    def dependency(current_user: CurrentUser) -> None:
        if current_user.role.lower() == "admin":
            return
        if feature not in current_user.permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail={"code": "FORBIDDEN", "message": f"You do not have access to the {feature} feature."},
            )
    return Depends(dependency)
