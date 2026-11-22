from typing import Protocol


class TeamprojectClientProtocol(Protocol):

    @staticmethod
    def _build_headers(access_token: str) -> dict[str, str]:
        ...

    async def get_project(self, instance_id: str, access_token: str) -> dict:
        ...

    async def get_project_details(self, instance_id: str, access_token: str) -> dict:
        ...

    async def get_project_team(self, instance_id: str, access_token: str) -> dict:
        ...
