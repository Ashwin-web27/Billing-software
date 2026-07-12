# Contributing to Billing & Inventory Software

Thank you for contributing to this project! To keep development smooth, organized, and clean, please follow these guidelines.

## Development Workflow

This codebase is organized as a monorepo:
* **Backend**: Under `apps/api/` (Python FastAPI, SQLAlchemy, Alembic, pytest)
* **Frontend**: Under `apps/web/` (React Vite, TypeScript, MUI, Zustand)
* **Shared Configurations**: Under `docker/` (Docker-compose) and `packages/shared/` (TypeScript interfaces/validators/constants)

### 1. Modifying the Backend (`apps/api`)

* All new business features must go inside `apps/api/app/modules/<feature_name>/`.
* Every module should maintain its own:
  * `router.py` (FastAPI endpoints)
  * `service.py` (business logic)
  * `repository.py` (database access and operations only)
  * `schemas.py` (Pydantic payload definitions)
* Register any new database models inside `apps/api/app/db/models/__init__.py` so Alembic can detect them automatically.
* To run the test suite:
  ```bash
  cd apps/api
  pytest
  ```

### 2. Modifying the Frontend (`apps/web`)

* Frontend components and pages should match the modular domain layout of the backend where possible.
* Reusable components belong to `src/components/`.
* Global state stores belong to `src/store/` (Zustand).

### 3. Modifying Shared Packages (`packages/shared`)

* Shared TypeScript definitions, constant parameters, and Zod schemas should be placed here if they are reused between `apps/web` or any future mobile/microservice applications.
