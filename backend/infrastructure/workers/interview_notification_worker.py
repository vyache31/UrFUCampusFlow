import asyncio
import logging
import signal

from aiogram import Bot
from sqlalchemy.exc import InterfaceError, OperationalError
from sqlalchemy.exc import TimeoutError as SQLAlchemyTimeoutError

from application.services.interview_notification_service import InterviewNotificationService
from config import settings
from infrastructure.db.database import SessionLocal, engine
from infrastructure.db.uow.bot_uow import SqlAlchemyBotUoW


logger = logging.getLogger(__name__)


async def main() -> None:
    current_task = asyncio.current_task()
    if current_task is None:
        raise RuntimeError('Worker must run inside an asyncio task')
    loop = asyncio.get_running_loop()
    for sign in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sign, current_task.cancel)

    try:
        async with Bot(token=settings.BOT_TOKEN) as bot:
            service = InterviewNotificationService(SqlAlchemyBotUoW(SessionLocal), bot)
            while True:
                try:
                    processed = await service.process_next()
                except (ConnectionError, TimeoutError, SQLAlchemyTimeoutError, OperationalError, InterfaceError):
                    logger.exception('Interview notification worker database connection failed')
                    await asyncio.sleep(5)
                else:
                    if not processed:
                        await asyncio.sleep(5)
    except asyncio.CancelledError:
        logger.info('Interview notification worker stopped')
    finally:
        await engine.dispose()


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
