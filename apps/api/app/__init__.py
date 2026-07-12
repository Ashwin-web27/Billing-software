"""Billing & Inventory Software — Backend Application Package."""

# Monkeypatch bcrypt to fix passlib compatibility with bcrypt >= 4.0.0
try:
    import bcrypt
    _original_hashpw = bcrypt.hashpw

    def _patched_hashpw(password, salt):
        if isinstance(password, str):
            password_bytes = password.encode("utf-8")
        else:
            password_bytes = password
        # Truncate password to 72 bytes to avoid ValueError in newer bcrypt versions
        if len(password_bytes) > 72:
            password_bytes = password_bytes[:72]
        return _original_hashpw(password_bytes, salt)

    bcrypt.hashpw = _patched_hashpw
except ImportError:
    pass
