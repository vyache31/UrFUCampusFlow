from httpx import AsyncClient, Response

from presentation.api.schemas.teamproject_schemas import (
    TeamProjectDetails,
    TeamProjectInfo,
    TeamProjectTeam,
)


class TeamProjectClient:
    BASE_URL = "https://teamproject.urfu.ru/api/v2/workspaces"

    def __init__(self, httpx_client: AsyncClient):
        self.httpx_client = httpx_client

    @staticmethod
    def _build_headers(access_token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {access_token}"}

    async def _get(self, path: str, access_token: str) -> Response:
        payload = await self.httpx_client.get(
            url=f"{self.BASE_URL}/{path}",
            headers=self._build_headers(access_token),
            timeout=30,
            follow_redirects=False,
        )

        payload.raise_for_status()

        if payload.status_code != 200:
            raise RuntimeError(f"Unexpected TeamProject status: {payload.status_code}")

        return payload

    async def get_project(self, instance_id: str, access_token: str) -> TeamProjectInfo:
        payload = await self._get(instance_id, access_token)

        return TeamProjectInfo.model_validate(payload.json())

    async def get_project_details(
        self, instance_id: str, access_token: str
    ) -> TeamProjectDetails:
        payload = await self._get(f"{instance_id}/details", access_token)

        return TeamProjectDetails.model_validate(payload.json())

    async def get_project_team(
        self, instance_id: str, access_token: str
    ) -> TeamProjectTeam:
        payload = await self._get(f"{instance_id}/team", access_token)

        return TeamProjectTeam.model_validate(payload.json())
