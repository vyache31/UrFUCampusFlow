from uuid import UUID

from fastapi import APIRouter, Depends, Response

from application.interfaces.integrations.teamproject_client_protocol import TeamProjectClientProtocol
from application.services.teamproject_import_service import TeamProjectImportService
from presentation.api.dependencies.auth_depends import get_current_auth_user
from presentation.api.dependencies.teamproject_depends import (
    get_teamproject_client,
    get_teamproject_import_service,
    get_teamproject_token,
)
from presentation.api.schemas.teamproject_schemas import (
    TeamProjectDetails,
    TeamProjectInfo,
    TeamProjectImportRequest,
    TeamProjectImportResult,
    TeamProjectTeam,
)


router = APIRouter(
    prefix="/teamproject",
    tags=["TeamProject"],
    dependencies=[Depends(get_current_auth_user)],
    responses={
        401: {"description": "Authentication in this system is required"},
        403: {"description": "TeamProject access is forbidden"},
        404: {"description": "TeamProject resource not found"},
        424: {"description": "TeamProject credentials or token were rejected"},
        502: {"description": "TeamProject is unavailable or returned an invalid response"},
        504: {"description": "TeamProject request timed out"},
    },
)


@router.post("/import/students", response_model=TeamProjectImportResult)
async def import_students(
    schema: TeamProjectImportRequest,
    response: Response,
    service: TeamProjectImportService = Depends(get_teamproject_import_service),
) -> TeamProjectImportResult:
    response.headers["Cache-Control"] = "no-store"
    return await service.import_students(
        year=schema.year,
        term=schema.term,
        username=schema.username.strip(),
        password=schema.password.get_secret_value(),
        university_id=schema.university_id,
    )


@router.get("/projects/{instance_id}", response_model=TeamProjectInfo)
async def get_project(
    instance_id: UUID,
    token: str = Depends(get_teamproject_token),
    client: TeamProjectClientProtocol = Depends(get_teamproject_client),
) -> TeamProjectInfo:
    return await client.get_project(instance_id=str(instance_id), access_token=token)


@router.get("/projects/{instance_id}/details", response_model=TeamProjectDetails)
async def get_project_details(
    instance_id: UUID,
    token: str = Depends(get_teamproject_token),
    client: TeamProjectClientProtocol = Depends(get_teamproject_client),
) -> TeamProjectDetails:
    return await client.get_project_details(instance_id=str(instance_id), access_token=token)


@router.get("/projects/{instance_id}/team", response_model=TeamProjectTeam)
async def get_project_team(
    instance_id: UUID,
    token: str = Depends(get_teamproject_token),
    client: TeamProjectClientProtocol = Depends(get_teamproject_client),
) -> TeamProjectTeam:
    return await client.get_project_team(instance_id=str(instance_id), access_token=token)
