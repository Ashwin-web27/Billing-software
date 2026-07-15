FROM python:3.12-slim

# Prevent Python from writing .pyc files
ENV PYTHONDONTWRITEBYTECODE=1

# Send logs directly to stdout/stderr
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Install OS packages
RUN apt-get update && \
    apt-get install -y gcc libpq-dev && \
    rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY apps/api/requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY apps/api/ .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]