import re
from datetime import date, datetime
from typing import Annotated, ClassVar, Literal

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityInput = Literal["note", "call", "email"]
ActivityKind = Literal["note", "call", "email", "stage_change"]


def _strip(v):
    return v.strip() if isinstance(v, str) else v


def _blank_to_none(v):
    v = _strip(v)
    return v or None


WEBSITE = re.compile(r"^(https?://)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?([/?#]\S*)?$", re.IGNORECASE)
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _website(v: str | None) -> str | None:
    if v is not None and not WEBSITE.match(v):
        raise ValueError("Enter a web address like example.com")
    return v


def _email(v: str | None) -> str | None:
    if v is not None and not EMAIL.match(v):
        raise ValueError("Enter an email address like name@example.com")
    return v


Name = Annotated[str, BeforeValidator(_strip), Field(min_length=1)]
Text = Annotated[str | None, BeforeValidator(_blank_to_none)]
Website = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_website)]
Email = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_email)]
Description = Annotated[str, BeforeValidator(_strip), Field(min_length=1)]


class Patch(BaseModel):
    """Partial update: fields named in not_null may be left out but not set to null."""

    not_null: ClassVar[tuple[str, ...]] = ()

    @model_validator(mode="after")
    def _no_nulls(self):
        for f in self.not_null:
            if f in self.model_fields_set and getattr(self, f) is None:
                raise ValueError(f"{f} can't be null")
        return self


# Organizations
class OrganizationIn(BaseModel):
    name: Name
    website: Website = None
    industry: Text = None
    notes: Text = None


class OrganizationPatch(Patch):
    not_null = ("name",)
    name: Name | None = None
    website: Website = None
    industry: Text = None
    notes: Text = None


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    created_at: datetime
    updated_at: datetime


# Contacts
class ContactIn(BaseModel):
    name: Name
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: int | None = None
    status: Status = "lead"


class ContactPatch(Patch):
    not_null = ("name", "status")
    name: Name | None = None
    email: Email = None
    phone: Text = None
    job_title: Text = None
    organization_id: int | None = None
    status: Status | None = None


class ContactOut(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: Status
    organization_id: int | None
    organization_name: str | None
    deal_count: int
    created_at: datetime
    updated_at: datetime


# Deals
class DealIn(BaseModel):
    name: Name
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "new"
    value_cents: Annotated[int, Field(ge=0)] = 0
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    close_date: date | None = None


class DealPatch(Patch):
    not_null = ("name", "stage", "value_cents", "probability")
    name: Name | None = None
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage | None = None
    value_cents: Annotated[int, Field(ge=0)] | None = None
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    close_date: date | None = None


class DealMove(BaseModel):
    stage: Stage
    above_id: int | None = None
    below_id: int | None = None


class DealOut(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date | None
    is_late: bool
    position: float
    created_at: datetime
    updated_at: datetime


# Activities
class ActivityIn(BaseModel):
    type: ActivityInput
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityPatch(Patch):
    not_null = ("type", "description", "occurred_at", "done")
    type: ActivityInput | None = None
    description: Description | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None


class ActivityOut(BaseModel):
    id: int
    type: ActivityKind
    description: str | None
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    is_overdue: bool


# Lists and misc
class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class ContactPage(Page[ContactOut]):
    status_counts: dict[str, int]


class Timeline(BaseModel):
    items: list[ActivityOut]
    total: int
    has_more: bool


class OrganizationImpact(BaseModel):
    contacts: int
    deals: int


class ContactImpact(BaseModel):
    deals: int
    activities: int


class DealImpact(BaseModel):
    activities: int


class Column(BaseModel):
    stage: Stage
    count: int
    total_cents: int
    expected_cents: int
    deals: list[DealOut]


class Pipeline(BaseModel):
    open_total_cents: int
    open_expected_cents: int
    columns: list[Column]


class Month(BaseModel):
    month: str
    revenue_cents: int
    won: int
    lost: int
    pipeline_added_cents: int
    expected_added_cents: int


class FunnelStep(BaseModel):
    stage: Stage
    count: int
    value_cents: int


class FollowUps(BaseModel):
    overdue: list[ActivityOut]
    upcoming: list[ActivityOut]


class Dashboard(BaseModel):
    today: date
    revenue_this_month_cents: int
    revenue_last_month_cents: int
    open_pipeline_cents: int
    open_deal_count: int
    expected_revenue_cents: int
    win_rate: float | None
    won_count_12m: int
    lost_count_12m: int
    months: list[Month]
    funnel: list[FunnelStep]
    follow_ups: FollowUps
    recent: list[ActivityOut]


class OrgLookup(BaseModel):
    id: int
    name: str


class ContactLookup(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
