from typing import TypeVar

from httpx import AsyncClient, RequestError, TimeoutException
from config import settings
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
    TeamProjectAuthenticationResponse,
    TeamProjectCatalogItem,
    TeamProjectDetails,
    TeamProjectInfo,
    TeamProjectTeam,
    Period,
    TeamProjectCatalogResponse
)


ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


class _OAuthErrorResponse(BaseModel):
    error: str


class TeamProjectClient:
    BASE_URL = "https://teamproject.urfu.ru/api/v2"

    def __init__(self, httpx_client: AsyncClient):
        self.httpx_client = httpx_client

    @staticmethod
    def _build_headers(access_token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {access_token}"}

    async def authenticate(
        self, username: str, password: str
    ) -> TeamProjectAuthenticationResponse:
        data = {
            'grant_type': 'password',
            'client_id': 'teampro',
            'username': username,
            'password': password,
        }

        try:
            payload = await self.httpx_client.post(
                url=settings.TEAMPROJECT_TOKEN_URL,
                data=data,
                follow_redirects=False,
            )

        except TimeoutException as exc:
            raise TeamProjectTimeoutError("TeamProject request timed out") from exc
        except RequestError as exc:
            raise TeamProjectError("Could not connect to TeamProject") from exc

        if payload.status_code in (400, 401):
            try:
                error = _OAuthErrorResponse.model_validate_json(payload.content)
            except ValidationError as exc:
                raise TeamProjectResponseError("Invalid error response from TeamProject") from exc

            if error.error == "invalid_grant":
                raise TeamProjectAuthenticationError(
                    "TeamProject rejected the credentials or requires additional login steps"
                )

        if payload.status_code == 403:
            raise TeamProjectForbiddenError("Access to the TeamProject resource is forbidden")
        if payload.status_code == 404:
            raise TeamProjectNotFoundError("TeamProject resource not found")

        if payload.status_code != 200:
            raise TeamProjectResponseError(
                f"Unexpected TeamProject status: {payload.status_code}"
            )

        try:
            return TeamProjectAuthenticationResponse.model_validate_json(payload.content)

        except ValidationError as exc:
            raise TeamProjectResponseError("Invalid response from TeamProject") from exc


    async def _get(
        self, path: str, access_token: str, response_model: type[ResponseModel], params: dict[str, str | int] | None = None
    ) -> ResponseModel:
        try:
            payload = await self.httpx_client.get(
                url=f"{self.BASE_URL}/{path}",
                headers=self._build_headers(access_token),
                params=params,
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

    async def get_projects(
        self,
        access_token: str,
        period_schema: Period,
        page: int,
        page_size: int
    ) -> TeamProjectCatalogResponse:
        return await self._get(
            path='catalog',
            access_token=access_token,
            response_model=TeamProjectCatalogResponse,
            params={
                "status": "active",
                "year": period_schema.year,
                "semester": period_schema.term,
                "page": page,
                "size": page_size,
            }
        )


    async def get_project(self, instance_id: str, access_token: str) -> TeamProjectInfo:
        return await self._get(f"workspaces/{instance_id}", access_token, TeamProjectInfo)

    async def get_project_details(
        self, instance_id: str, access_token: str
    ) -> TeamProjectDetails:
        return await self._get(f"workspaces/{instance_id}/details", access_token, TeamProjectDetails)

    async def get_project_team(
        self, instance_id: str, access_token: str
    ) -> TeamProjectTeam:
        return await self._get(f"workspaces/{instance_id}/team", access_token, TeamProjectTeam)
