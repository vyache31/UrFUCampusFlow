from typing import Protocol
from presentation.api.schemas.teamproject_schemas import TeamProjectInfo, TeamProjectDetails, TeamProjectTeam


class TeamProjectClientProtocol(Protocol):

    async def get_project(self, instance_id: str, access_token: str) -> TeamProjectInfo:
        ...

    async def get_project_details(self, instance_id: str, access_token: str) -> TeamProjectDetails:
        ...

    async def get_project_team(self, instance_id: str, access_token: str) -> TeamProjectTeam:
        ...
