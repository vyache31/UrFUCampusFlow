from datetime import datetime
from typing import Annotated
from pydantic import AliasPath, BaseModel, ConfigDict, Field, HttpUrl, StringConstraints


class BotModeUpdate(BaseModel):
    mode: str


class BotModeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    mode: str
    updated_at: datetime | None


class BotCaseCreate(BaseModel):
    case_id: str


class BotCaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    case_id: str
    created_at: datetime


class RecruitmentCuratorCreate(BaseModel):
    curator_id: str


class RecruitmentCuratorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    created_at: datetime


class InterviewCreate(BaseModel):
    tg_user_id: int
    case_id: str
    team_name: str
    date_time: datetime

class InterviewTimeUpdate(BaseModel):
    date_time: datetime

class InterviewConfirm(BaseModel):
    event_link: HttpUrl


class InterviewCancel(BaseModel):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class InterviewCuratorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: str
    outlook_event_id: str | None


class InterviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    tg_user_id: int
    case_id: str
    team_name: str
    date_time: datetime | None
    created_at: datetime
    curators: list[InterviewCuratorResponse]
    status: int = Field(validation_alias='status_id')
    status_code: str = Field(validation_alias=AliasPath('status', 'code'))
    end_at: datetime | None
    event_link: str | None


class InterviewSlotResponse(BaseModel):
    start_at: datetime
    end_at: datetime
    curator_user_ids: list[str]
