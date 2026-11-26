from fastapi import Depends, Header
from httpx import AsyncClient

from application.interfaces.integrations.teamproject_client_protocol import TeamProjectClientProtocol
from infrastructure.integrations.teamproject_client import TeamProjectClient
from presentation.api.dependencies.http_client_dependency import get_http_session


def get_teamproject_client(
    client: AsyncClient = Depends(get_http_session),
) -> TeamProjectClientProtocol:
    return TeamProjectClient(httpx_client=client)


def get_teamproject_token(
    token: str = Header(
        alias="X-TeamProject-Token",
        min_length=1,
        pattern=r"^[A-Za-z0-9._~+/-]+=*$",
        description="TeamProject access token without the Bearer prefix",
    ),
) -> str:
    return token
