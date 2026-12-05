from pydantic import BaseModel, ConfigDict, Field, SecretStr
from pydantic.alias_generators import to_camel

from presentation.api.schemas.student import StudentResponse


class TeamProjectSchema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Project(TeamProjectSchema):
    title: str
    passport_number: str


class Period(TeamProjectSchema):
    year: int
    term: int


class ProgramHead(TeamProjectSchema):
    fullname: str
    email: str | None


class ProgramSummary(TeamProjectSchema):
    code: str
    title: str


class Program(ProgramSummary):
    program_head: ProgramHead


class Contacts(TeamProjectSchema):
    email: str | None
    phone: str | None


class Customer(TeamProjectSchema):
    fullname: str
    avatar_url: str | None
    contacts: Contacts
    organization: str


class Curator(TeamProjectSchema):
    user_id: str
    fullname: str
    avatar_url: str | None
    contacts: Contacts


class Student(TeamProjectSchema):
    id: int
    user_id: str
    student_id: str
    fullname: str
    avatar_url: str | None
    contacts: Contacts
    group_name: str
    role: str | None
    competency_based_role: str | None


class ThematicGroup(TeamProjectSchema):
    is_main: bool
    program: ProgramSummary
    curator: Curator
    students: list[Student]
    competency_based_roles: list[str]
    permissions: dict[str, bool]


class TeamProjectInfo(TeamProjectSchema):
    id: str
    instance_number: int
    project: Project
    permissions: dict[str, bool]
    roles: dict[str, bool]


class TeamProjectDetails(TeamProjectSchema):
    title: str
    description: str
    goal: str
    result: str
    criteria: str
    passport_number: str
    kind: str
    level: str
    category: str
    customer_organization_name: str
    customer_person_name: str
    short_title: str
    title_for_diploma: str
    period: Period
    program: Program


class TeamProjectTeam(TeamProjectSchema):
    customer: Customer
    thematic_groups: list[ThematicGroup]


class TeamProjectAuthenticationResponse(BaseModel):
    access_token: str = Field(min_length=1, pattern=r"^\S+$", repr=False)


class TeamProjectCatalogItem(TeamProjectSchema):
    id: str
    title: str

class TeamProjectCatalogResponse(TeamProjectSchema):
    items: list[TeamProjectCatalogItem]
    total: int


class TeamProjectImportResult(BaseModel):
    created: int = Field(ge=0)
    skipped: int = Field(ge=0)
    created_students: list[StudentResponse] = Field(default_factory=list)


class TeamProjectImportRequest(BaseModel):
    username: str = Field(min_length=1, pattern=r"\S", repr=False)
    password: SecretStr = Field(min_length=1)
    year: int = Field(ge=1, le=9999)
    term: int = Field(ge=1, le=2)
    university_id: int = Field(gt=0)
