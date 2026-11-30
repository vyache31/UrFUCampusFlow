from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from infrastructure.db.models import InterviewNotificationTasks


class InterviewNotificationTasksRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(self, task: InterviewNotificationTasks) -> InterviewNotificationTasks:
        self.db.add(task)
        await self.db.flush()
        await self.db.refresh(task)
        return task

    async def get_next_ready(self, now: datetime) -> InterviewNotificationTasks | None:
        result = await self.db.execute(
            select(InterviewNotificationTasks)
            .where(
                InterviewNotificationTasks.status == 'pending',
                InterviewNotificationTasks.next_attempt_at <= now,
            )
            .order_by(
                InterviewNotificationTasks.next_attempt_at,
                InterviewNotificationTasks.created_at,
                InterviewNotificationTasks.id,
            )
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        return result.scalar_one_or_none()

    async def update(self, task: InterviewNotificationTasks) -> InterviewNotificationTasks:
        await self.db.flush()
        return task
