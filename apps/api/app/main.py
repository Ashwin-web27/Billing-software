from fastapi import FastAPI

app = FastAPI(
    title="Billing Software API",
    version="1.0.0",
)


@app.get("/")
def root():
    return {"message": "Billing Software API is running."}


@app.get("/health")
def health():
    return {"status": "healthy"}