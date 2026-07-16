from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.modules.auth.router import company_router, router as auth_router

app = FastAPI(
    title="Billing Software API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(company_router)


@app.get("/")
def root():
    return {"message": "Billing Software API is running."}


@app.get("/health")
def health():
    return {"status": "healthy"}
