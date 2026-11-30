from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    false,
)

metadata = MetaData(
    naming_convention={
        "ix": "ix_%(column_0_label)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "pk": "pk_%(table_name)s",
    }
)


def text() -> String:
    return String(collation="NOCASE")


def stamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False),
        Column("updated_at", DateTime, nullable=False),
    ]


def name_col() -> Column:
    return Column("name", text(), nullable=False)


def name_check() -> CheckConstraint:
    return CheckConstraint("length(trim(name)) > 0", name="name_not_blank")


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    name_col(),
    Column("website", text()),
    Column("industry", text()),
    Column("notes", text()),
    *stamps(),
    name_check(),
    Index("ix_organizations_name", "name"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    name_col(),
    Column("email", text()),
    Column("phone", text()),
    Column("job_title", text()),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("status", text(), nullable=False, server_default="lead"),
    *stamps(),
    name_check(),
    CheckConstraint("status IN ('lead','qualified','customer')", name="status_valid"),
    Index("ix_contacts_name", "name"),
    Index("ix_contacts_organization_id", "organization_id"),
    Index("ix_contacts_status", "status"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    name_col(),
    Column("organization_id", ForeignKey("organizations.id", ondelete="SET NULL")),
    Column("contact_id", ForeignKey("contacts.id", ondelete="SET NULL")),
    Column("stage", text(), nullable=False, server_default="new"),
    Column("value_cents", Integer, nullable=False, server_default="0"),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Float, nullable=False),
    *stamps(),
    name_check(),
    CheckConstraint(
        "stage IN ('new','qualified','proposal','negotiation','won','lost')",
        name="stage_valid",
    ),
    CheckConstraint("value_cents >= 0", name="value_not_negative"),
    CheckConstraint("probability BETWEEN 0 AND 100", name="probability_range"),
    Index("ix_deals_name", "name"),
    Index("ix_deals_organization_id", "organization_id"),
    Index("ix_deals_contact_id", "contact_id"),
    Index("ix_deals_stage_position", "stage", "position"),
    Index("ix_deals_close_date", "close_date"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", text(), nullable=False),
    Column("contact_id", ForeignKey("contacts.id", ondelete="CASCADE")),
    Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE")),
    Column("description", text()),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, server_default=false()),
    Column("from_stage", text()),
    Column("to_stage", text()),
    *stamps(),
    CheckConstraint("type IN ('note','call','email','stage_change')", name="type_valid"),
    CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="one_parent"),
    CheckConstraint(
        "type = 'stage_change' OR length(trim(coalesce(description,''))) > 0",
        name="description_required",
    ),
    CheckConstraint(
        "(type = 'stage_change') = (from_stage IS NOT NULL AND to_stage IS NOT NULL)"
        " AND (type = 'stage_change' OR (from_stage IS NULL AND to_stage IS NULL))",
        name="stages_on_stage_change",
    ),
    Index("ix_activities_contact_id", "contact_id"),
    Index("ix_activities_deal_id", "deal_id"),
    Index("ix_activities_occurred_at", "occurred_at"),
    Index("ix_activities_done_follow_up_date", "done", "follow_up_date"),
)
