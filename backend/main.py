from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from application.exceptions.base import ApplicationError
from presentation.api.v1.endpoints import user, microsoft_oauth, difficulty_level, role, student, university, case, team, \
    iteration, auth, case_status, evaluation, websocket
from presentation.api.v1.endpoints import bot as bot_endpoints
from presentation.api.v1.endpoints import s3_files
from presentation.api.v1.endpoints import ai_chat
from presentation.api.v1.endpoints import teamproject
from presentation.api.exception_handlers import application_exception_handler
import httpx
import redis.asyncio as aioredis
from config import settings
import asyncio

from presentation.telegram.tg_routers import bot, dp
from presentation.telegram.tg_routers import router as tg_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http_client = httpx.AsyncClient(timeout=30)
    app.state.redis = aioredis.from_url(
        url=settings.REDIS_URL,
        decode_responses=True
    )

    dp.include_router(tg_router)
    polling_task = asyncio.create_task(dp.start_polling(bot))

    try:
        yield
    finally:
        polling_task.cancel()
        await bot.session.close()
        await app.state.http_client.aclose()
        await app.state.redis.aclose()


app = FastAPI(lifespan=lifespan)
app.add_exception_handler(ApplicationError, application_exception_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://172.18.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(bot_endpoints.router)
app.include_router(auth.router)
app.include_router(user.router)
app.include_router(team.router)
app.include_router(s3_files.router)
app.include_router(case.router)
app.include_router(ai_chat.router)
app.include_router(teamproject.router)
app.include_router(evaluation.router)
app.include_router(student.router)
app.include_router(university.router)
app.include_router(role.router)
app.include_router(case_status.router)
app.include_router(difficulty_level.router)
app.include_router(iteration.router)
app.include_router(microsoft_oauth.router)
app.include_router(websocket.router)
