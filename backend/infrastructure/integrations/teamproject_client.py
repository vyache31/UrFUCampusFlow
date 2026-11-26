from typing import TypeVar

from httpx import AsyncClient, RequestError, TimeoutException
from pydantic import BaseModel, ValidationError

from application.exceptions.teamproject import (
    TeamProjectAuthenticationError,
    TeamProjectError,
    TeamProjectForbiddenError,
    TeamProjectNotFoundError,
    TeamProjectResponseError,
    TeamProjectTimeoutError,
)

from presentation.api.schemas.teamproject_schemas import (
    TeamProjectDetails,
    TeamProjectInfo,
    TeamProjectTeam,
)


ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


class TeamProjectClient:
    BASE_URL = "https://teamproject.urfu.ru/api/v2/workspaces"

    def __init__(self, httpx_client: AsyncClient):
        self.httpx_client = httpx_client

    @staticmethod
    def _build_headers(access_token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {access_token}"}

    async def _get(
        self, path: str, access_token: str, response_model: type[ResponseModel]
    ) -> ResponseModel:
        try:
            payload = await self.httpx_client.get(
                url=f"{self.BASE_URL}/{path}",
                headers=self._build_headers(access_token),
                timeout=30,
                follow_redirects=False,
            )
        except TimeoutException as exc:
            raise TeamProjectTimeoutError("TeamProject request timed out") from exc
        except RequestError as exc:
            raise TeamProjectError("Could not connect to TeamProject") from exc

        if payload.status_code == 401:
            raise TeamProjectAuthenticationError("TeamProject token is invalid or expired")
        if payload.status_code == 403:
            raise TeamProjectForbiddenError("Access to the TeamProject resource is forbidden")
        if payload.status_code == 404:
            raise TeamProjectNotFoundError("TeamProject resource not found")
        if payload.status_code != 200:
            raise TeamProjectResponseError(
                f"Unexpected TeamProject status: {payload.status_code}"
            )

        try:
            return response_model.model_validate_json(payload.content)
        except ValidationError as exc:
            raise TeamProjectResponseError("Invalid response from TeamProject") from exc

    async def get_project(self, instance_id: str, access_token: str) -> TeamProjectInfo:
        return await self._get(instance_id, access_token, TeamProjectInfo)

    async def get_project_details(
        self, instance_id: str, access_token: str
    ) -> TeamProjectDetails:
        return await self._get(f"{instance_id}/details", access_token, TeamProjectDetails)

    async def get_project_team(
        self, instance_id: str, access_token: str
    ) -> TeamProjectTeam:
        return await self._get(f"{instance_id}/team", access_token, TeamProjectTeam)
