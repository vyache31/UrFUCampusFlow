from typing import Protocol
from application.interfaces.repositories import (
    BotRepositoryProtocol,
    InterviewNotificationTasksRepositoryProtocol,
    UserRepositoryProtocol
)
from application.interfaces.uow.uow_protocol import UoWProtocol


class BotUow(UoWProtocol, Protocol):
    bot_repository: BotRepositoryProtocol
    interview_notification_tasks_repository: InterviewNotificationTasksRepositoryProtocol
    user_repository: UserRepositoryProtocol
