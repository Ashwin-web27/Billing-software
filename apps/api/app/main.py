from fastapi import FastAPI

from app.modules.auth.router import router as auth_router

app = FastAPI(
    title="Billing Software API",
    version="1.0.0",
)

app.include_router(auth_router)


@app.get("/")
def root():
    return {"message": "Billing Software API is running."}


@app.get("/health")
def health():
    return {"status": "healthy"}
