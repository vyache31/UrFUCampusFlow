from application.exceptions.base import ApplicationError


class TeamProjectError(ApplicationError):
    """TeamProject could not complete the request."""


class TeamProjectAuthenticationError(TeamProjectError):
    """The TeamProject access token is invalid or expired."""


class TeamProjectForbiddenError(TeamProjectError):
    """The TeamProject account cannot access the resource."""


class TeamProjectNotFoundError(TeamProjectError):
    """The requested TeamProject resource does not exist."""


class TeamProjectTimeoutError(TeamProjectError):
    """TeamProject did not respond within the timeout."""


class TeamProjectResponseError(TeamProjectError):
    """TeamProject returned an unexpected status or invalid response."""
