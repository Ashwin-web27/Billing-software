"""
Reusable pagination, search, sorting, and filtering utilities.

Provides:
- ``PaginationParams``: FastAPI dependency for query parameters.
- ``PaginatedResponse``: Generic envelope for paginated API responses.
"""

import math
from typing import Generic, Optional, Sequence, TypeVar

from fastapi import Query
from pydantic import BaseModel


T = TypeVar("T")


class PaginationParams:
    """
    FastAPI-injectable dependency that extracts standard pagination,
    search, and sorting query parameters.

    Usage::

        @router.get("/items")
        async def list_items(params: PaginationParams = Depends()):
            ...
    """

    def __init__(
        self,
        page: int = Query(1, ge=1, description="Page number (1-indexed)"),
        page_size: int = Query(
            20, ge=1, le=1000, description="Items per page (max 1000)"
        ),
        search: Optional[str] = Query(
            None, max_length=255, description="Search term"
        ),
        sort_by: Optional[str] = Query(
            None, max_length=50, description="Column name to sort by"
        ),
        sort_order: str = Query(
            "asc",
            pattern="^(asc|desc)$",
            description="Sort direction: asc or desc",
        ),
    ) -> None:
        self.page = page
        self.page_size = page_size
        self.search = search.strip() if search else None
        self.sort_by = sort_by
        self.sort_order = sort_order

    @property
    def skip(self) -> int:
        """Calculate the SQL OFFSET value."""
        return (self.page - 1) * self.page_size


class PaginatedResponse(BaseModel, Generic[T]):
    """
    Generic paginated response envelope.

    Attributes:
        items: List of records for the current page.
        total: Total number of matching records.
        page: Current page number.
        page_size: Number of items per page.
        total_pages: Total number of pages.
    """

    items: Sequence[T]
    total: int
    page: int
    page_size: int
    total_pages: int
    summary: Optional[dict] = None

    @classmethod
    def create(
        cls,
        items: Sequence[T],
        total: int,
        page: int,
        page_size: int,
        summary: Optional[dict] = None,
    ) -> "PaginatedResponse[T]":
        """Factory method to compute total_pages automatically."""
        total_pages = math.ceil(total / page_size) if page_size > 0 else 0
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
            summary=summary,
        )
