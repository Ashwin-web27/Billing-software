from uuid import UUID
from fastapi import APIRouter, Depends, BackgroundTasks, status
from sqlalchemy.orm import Session
from uuid6 import uuid7

from app.db.session import get_db, SessionLocal
from app.shared.middleware.authenticate import CurrentUser, require_permission
from app.modules.notifications.schemas import (
    NotificationSendRequest,
    NotificationLogResponse,
    NotificationHistoryListResponse
)
from app.modules.notifications.service import NotificationService, send_notification_task

router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
    dependencies=[require_permission("customers")]
)

@router.post("/send", status_code=status.HTTP_202_ACCEPTED)
def send_notification(
    payload: NotificationSendRequest,
    background_tasks: BackgroundTasks,
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
):
    """
    Creates a queued notification log and triggers asynchronous dispatch
    via a background task thread, resolving without blocking client UI.
    """
    log_id = uuid7()
    
    # Save queued log in database
    service = NotificationService(db)
    service.create_log(
        id=log_id,
        company_id=current_user.company_id,
        channel=payload.channel,
        recipient=payload.recipient,
        document_type=payload.document_type,
        document_id=payload.document_id
    )

    # Queue actual sending task asynchronously
    background_tasks.add_task(send_notification_task, log_id, SessionLocal)

    return {"message": "Notification dispatch job queued.", "logId": log_id}


@router.get("/history", response_model=NotificationHistoryListResponse)
def get_notification_history(
    current_user: CurrentUser = None,
    db: Session = Depends(get_db)
) -> NotificationHistoryListResponse:
    """Retrieves list of notification logs sent by this company."""
    service = NotificationService(db)
    logs, total = service.list_history(current_user.company_id)
    
    # Map to schema response
    data = [NotificationLogResponse.from_orm(log) for log in logs]
    
    return NotificationHistoryListResponse(data=data, total=total)
