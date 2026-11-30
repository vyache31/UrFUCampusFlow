import logging
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from aiogram import Bot
from aiogram.exceptions import (
    TelegramAPIError,
    TelegramNetworkError,
    TelegramRetryAfter,
    TelegramServerError,
    TelegramUnauthorizedError,
)

from application.interfaces.uow.bot_uow_protocol import BotUow
from application.services.const.interview_settings import INTERVIEW_TIMEZONE
from application.services.const.interview_status_workflow import INTERVIEW_STATUS_CANCELLED


logger = logging.getLogger(__name__)


class InterviewNotificationService:
    def __init__(self, uow: BotUow, bot: Bot) -> None:
        self.uow = uow
        self.bot = bot
        self.timezone = ZoneInfo(INTERVIEW_TIMEZONE)

    async def process_next(self) -> bool:
        async with self.uow as uow:
            task = await uow.interview_notification_tasks_repository.get_next_ready(
                now=datetime.now(UTC)
            )
            if task is None:
                return False
            interview = await uow.bot_repository.get_interview_by_id(task.interview_id)
            if interview is None or interview.status.code == INTERVIEW_STATUS_CANCELLED:
                task.status = 'failed'
                task.last_error = 'Interview is missing or cancelled'
                logger.info('Skipped notification %s: %s', task.id, task.last_error)
            else:
                old_time = task.old_start_at.astimezone(self.timezone)
                new_time = task.new_start_at.astimezone(self.timezone)
                task.attempts += 1
                try:
                    await self.bot.send_message(
                        chat_id=task.chat_id,
                        text=(
                            f'Время интервью команды «{interview.team_name}» изменено.\n'
                            f'Было: {old_time:%d.%m.%Y %H:%M}\n'
                            f'Стало: {new_time:%d.%m.%Y %H:%M}\n'
                            'Время указано по Екатеринбургу (UTC+5).'
                        ),
                    )
                except TelegramUnauthorizedError:
                    raise
                except (TelegramNetworkError, TelegramServerError, TelegramRetryAfter, TimeoutError) as exc:
                    task.last_error = f'{type(exc).__name__}: {exc}'
                    if task.attempts >= 5:
                        task.status = 'failed'
                    else:
                        delay = exc.retry_after if isinstance(exc, TelegramRetryAfter) else 15 * 2 ** (task.attempts - 1)
                        task.next_attempt_at = datetime.now(UTC) + timedelta(seconds=delay)
                    logger.warning('Notification %s: %s', task.id, task.last_error)
                except TelegramAPIError as exc:
                    task.status = 'failed'
                    task.last_error = f'{type(exc).__name__}: {exc}'
                    logger.warning('Notification %s failed: %s', task.id, task.last_error)
                else:
                    task.status = 'completed'
                    task.sent_at = datetime.now(UTC)
                    task.last_error = None
            await uow.interview_notification_tasks_repository.update(task)
            await uow.commit()
            return True
