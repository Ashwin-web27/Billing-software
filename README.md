# Billing Software

## Prerequisites

Install the following:

- Git
- Docker Desktop (Docker Compose v2)

> No local installation of Python, Node.js, PostgreSQL, or Redis is required.

---

# Clone Repository

```bash
git clone <repository-url>

cd billingsoftware
```

---

# Build & Start

```bash
docker compose up -d --build
```

This command will:

- Build API image
- Build Web image
- Start PostgreSQL
- Start Redis
- Start API
- Start Web

---

# Verify Containers

```bash
docker compose ps
```

Expected:

```
billing-api
billing-web
billing-postgres
billing-redis
```

---

# Run Database Migrations

```bash
docker compose exec api alembic upgrade head
```

---

# Access Application

## Frontend

http://localhost:5173

## Backend API

http://localhost:8000

## Swagger

http://localhost:8000/docs

---

# Daily Development

## Start

```bash
docker compose up -d
```

## Stop

```bash
docker compose down
```

---

# View Logs

## All Services

```bash
docker compose logs -f
```

## API

```bash
docker compose logs -f api
```

## Web

```bash
docker compose logs -f web
```

## Database

```bash
docker compose logs -f postgres
```

---

# Running Commands Inside Containers

## API Container

```bash
docker compose exec api bash
```

Example:

```bash
alembic upgrade head
```

---

## Web Container

```bash
docker compose exec web sh
```

Example:

```bash
npm run build
```

---

# After Pulling Latest Changes

## If only source code changed

```bash
git pull

docker compose up -d
```

---

## If Dockerfile, package.json or requirements changed

```bash
git pull

docker compose up -d --build
```

---

# Database Migration

## Apply Latest Migrations

```bash
docker compose exec api alembic upgrade head
```

## Create New Migration

```bash
docker compose exec api alembic revision --autogenerate -m "migration name"
```

---

# Useful Commands

## Restart API

```bash
docker compose restart api
```

## Restart Web

```bash
docker compose restart web
```

## Restart Everything

```bash
docker compose restart
```

---

## Stop & Remove Containers

```bash
docker compose down
```

---

## Stop & Remove Containers, Networks and Volumes

> **Warning:** This will delete the local PostgreSQL database.

```bash
docker compose down -v
```

---

# Project Philosophy

- Docker-first development
- No local dependency installation
- All development happens inside Docker containers
- PostgreSQL, Redis, API and Web are fully containerized
