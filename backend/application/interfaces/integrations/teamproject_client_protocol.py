from typing import Protocol
from presentation.api.schemas.teamproject_schemas import (
    TeamProjectAuthenticationResponse,
    TeamProjectCatalogResponse,
    TeamProjectDetails,
    TeamProjectInfo,
    TeamProjectTeam,
    Period
)


class TeamProjectClientProtocol(Protocol):

    async def authenticate(
        self, username: str, password: str
    ) -> TeamProjectAuthenticationResponse:
        ...

    async def get_projects(
        self,
        access_token: str,
        period_schema: Period,
        page: int,
        page_size: int
    ) -> TeamProjectCatalogResponse:
        ...

    async def get_project(self, instance_id: str, access_token: str) -> TeamProjectInfo:
        ...

    async def get_project_details(self, instance_id: str, access_token: str) -> TeamProjectDetails:
        ...

    async def get_project_team(self, instance_id: str, access_token: str) -> TeamProjectTeam:
        ...
