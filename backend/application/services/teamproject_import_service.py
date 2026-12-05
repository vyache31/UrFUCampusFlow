import uuid
from datetime import UTC, datetime

from application.exceptions.resources import UniversityNotFoundError
from application.interfaces.uow.student_uow_protocol import StudentUoWProtocol
from application.services.teamproject_students_service import TeamProjectStudentsService
from infrastructure.db.models import Students
from presentation.api.schemas.student import StudentResponse
from presentation.api.schemas.teamproject_schemas import TeamProjectImportResult


class TeamProjectImportService:
    def __init__(
        self, students_service: TeamProjectStudentsService, uow: StudentUoWProtocol
    ) -> None:
        self.students_service = students_service
        self.uow = uow

    async def import_students(
        self,
        year: int,
        term: int,
        username: str,
        password: str,
        university_id: int,
        page_size: int = 100,
    ) -> TeamProjectImportResult:
        students = await self.students_service.get_students_from_platform(
            year=year,
            term=term,
            username=username,
            password=password,
            page_size=page_size,
        )

        created = 0
        skipped = 0
        created_students: list[StudentResponse] = []
        async with self.uow as uow:
            repository = uow.student_repository
            if not await repository.verify_university(university_id):
                raise UniversityNotFoundError("University not found")

            for student in students:
                existing = await repository.get_by_teamproject_id(student.user_id)
                if existing is not None:
                    skipped += 1
                    continue

                saved_student = await repository.create_student(
                    Students(
                        id=str(uuid.uuid4()),
                        name=student.fullname,
                        group=student.group_name,
                        university_id=university_id,
                        teamproject_id=student.user_id,
                        created_at=datetime.now(UTC),
                    )
                )
                created_students.append(StudentResponse.model_validate(saved_student))
                created += 1

            await uow.commit()

        return TeamProjectImportResult(
            created=created, skipped=skipped, created_students=created_students
        )
