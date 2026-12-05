from application.exceptions.base import ApplicationValidationError
from application.interfaces.integrations.teamproject_client_protocol import TeamProjectClientProtocol
from presentation.api.schemas.teamproject_schemas import (
    Period,
    Student,
    TeamProjectCatalogItem,
)


class TeamProjectStudentsService:

    def __init__(self, client: TeamProjectClientProtocol) -> None:
        self.client = client

    async def get_students_from_platform(
        self,
        year: int,
        term: int,
        username: str,
        password: str,
        page_size: int
    ) -> list[Student]:
        if page_size <= 0:
            raise ApplicationValidationError("Page size must be greater than zero")

        token_schema = await self.client.authenticate(
            username=username,
            password=password
        )

        period_schema = Period(
            year=year,
            term=term
        )

        project_responses: list[TeamProjectCatalogItem] = []

        projects = await self.client.get_projects(
            access_token=token_schema.access_token,
            period_schema=period_schema,
            page=1,
            page_size=page_size
        )

        total = projects.total
        total_pages = (total + page_size - 1) // page_size

        project_responses.extend(projects.items)

        for page_num in range(2, total_pages + 1):
            projects = await self.client.get_projects(
                access_token=token_schema.access_token,
                period_schema=period_schema,
                page=page_num,
                page_size=page_size
            )

            project_responses.extend(projects.items)

        students: list[Student] = []

        students_set: set[str] = set()

        teamproject_project_ids = [item.id for item in project_responses]

        for instance_id in teamproject_project_ids:
            project_students = await self.client.get_project_team(
                instance_id=instance_id,
                access_token=token_schema.access_token
            )

            for thematic_group in project_students.thematic_groups:
                for student in thematic_group.students:
                    if student.user_id in students_set:
                        continue
                    students_set.add(student.user_id)
                    students.append(student)

        return students
