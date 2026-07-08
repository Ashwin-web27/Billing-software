from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoicing import Customer
from app.repositories.invoicing import CustomerRepository
from app.services.base import BaseService
from app.services.customer_service import CustomerService
