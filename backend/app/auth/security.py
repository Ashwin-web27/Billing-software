from fastapi.security import OAuth2PasswordBearer

from app.core.config import get_settings

settings = get_settings()

# Define the OAuth2 scheme using OAuth2PasswordBearer
# The tokenUrl points to our login route relative to the OpenAPI root
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_PREFIX.lstrip('/')}/auth/login"
)
