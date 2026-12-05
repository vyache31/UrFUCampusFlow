from fastapi import Depends, Header
from httpx import AsyncClient

from application.interfaces.integrations.teamproject_client_protocol import TeamProjectClientProtocol
from application.services.teamproject_import_service import TeamProjectImportService
from application.services.teamproject_students_service import TeamProjectStudentsService
from infrastructure.db.database import SessionLocal
from infrastructure.db.uow.student_uow import SqlAlchemyStudentUoW
from infrastructure.integrations.teamproject_client import TeamProjectClient
from presentation.api.dependencies.http_client_dependency import get_http_session


def get_teamproject_client(
    client: AsyncClient = Depends(get_http_session),
) -> TeamProjectClientProtocol:
    return TeamProjectClient(httpx_client=client)


def get_teamproject_students_service(
    client: TeamProjectClientProtocol = Depends(get_teamproject_client),
) -> TeamProjectStudentsService:
    return TeamProjectStudentsService(client)


def get_teamproject_import_service(
    students_service: TeamProjectStudentsService = Depends(get_teamproject_students_service),
) -> TeamProjectImportService:
    return TeamProjectImportService(students_service, SqlAlchemyStudentUoW(SessionLocal))


def get_teamproject_token(
    token: str = Header(
        alias="X-TeamProject-Token",
        min_length=1,
        pattern=r"^[A-Za-z0-9._~+/-]+=*$",
        description="TeamProject access token without the Bearer prefix",
    ),
) -> str:
    return token
