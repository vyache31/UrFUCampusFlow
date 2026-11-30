from datetime import datetime
from typing import Protocol

from infrastructure.db.models import InterviewNotificationTasks


class InterviewNotificationTasksRepositoryProtocol(Protocol):
    async def create(self, task: InterviewNotificationTasks) -> InterviewNotificationTasks:
        ...

    async def get_next_ready(self, now: datetime) -> InterviewNotificationTasks | None:
        ...

    async def update(self, task: InterviewNotificationTasks) -> InterviewNotificationTasks:
        ...
