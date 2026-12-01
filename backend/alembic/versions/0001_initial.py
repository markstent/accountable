"""initial schema

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def text() -> sa.String:
    return sa.String(collation="NOCASE")


def stamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", text(), nullable=False),
        sa.Column("website", text()),
        sa.Column("industry", text()),
        sa.Column("notes", text()),
        *stamps(),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_organizations_name_not_blank"),
        sa.PrimaryKeyConstraint("id", name="pk_organizations"),
    )
    op.create_index("ix_organizations_name", "organizations", ["name"])

    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", text(), nullable=False),
        sa.Column("email", text()),
        sa.Column("phone", text()),
        sa.Column("job_title", text()),
        sa.Column("organization_id", sa.Integer()),
        sa.Column("status", text(), nullable=False, server_default="lead"),
        *stamps(),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_contacts_name_not_blank"),
        sa.CheckConstraint(
            "status IN ('lead','qualified','customer')", name="ck_contacts_status_valid"
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
            name="fk_contacts_organization_id_organizations",
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_contacts"),
    )
    op.create_index("ix_contacts_name", "contacts", ["name"])
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_index("ix_contacts_status", "contacts", ["status"])

    op.create_table(
        "deals",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", text(), nullable=False),
        sa.Column("organization_id", sa.Integer()),
        sa.Column("contact_id", sa.Integer()),
        sa.Column("stage", text(), nullable=False, server_default="new"),
        sa.Column("value_cents", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date()),
        sa.Column("position", sa.Float(), nullable=False),
        *stamps(),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_deals_name_not_blank"),
        sa.CheckConstraint(
            "stage IN ('new','qualified','proposal','negotiation','won','lost')",
            name="ck_deals_stage_valid",
        ),
        sa.CheckConstraint("value_cents >= 0", name="ck_deals_value_not_negative"),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability_range"),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
            name="fk_deals_organization_id_organizations",
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["contact_id"],
            ["contacts.id"],
            name="fk_deals_contact_id_contacts",
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_deals"),
    )
    op.create_index("ix_deals_name", "deals", ["name"])
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])
    op.create_index("ix_deals_close_date", "deals", ["close_date"])

    op.create_table(
        "activities",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("type", text(), nullable=False),
        sa.Column("contact_id", sa.Integer()),
        sa.Column("deal_id", sa.Integer()),
        sa.Column("description", text()),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("from_stage", text()),
        sa.Column("to_stage", text()),
        *stamps(),
        sa.CheckConstraint(
            "type IN ('note','call','email','stage_change')", name="ck_activities_type_valid"
        ),
        sa.CheckConstraint(
            "(contact_id IS NULL) <> (deal_id IS NULL)", name="ck_activities_one_parent"
        ),
        sa.CheckConstraint(
            "type = 'stage_change' OR length(trim(coalesce(description,''))) > 0",
            name="ck_activities_description_required",
        ),
        sa.CheckConstraint(
            "(type = 'stage_change') = (from_stage IS NOT NULL AND to_stage IS NOT NULL)"
            " AND (type = 'stage_change' OR (from_stage IS NULL AND to_stage IS NULL))",
            name="ck_activities_stages_on_stage_change",
        ),
        sa.ForeignKeyConstraint(
            ["contact_id"],
            ["contacts.id"],
            name="fk_activities_contact_id_contacts",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["deal_id"],
            ["deals.id"],
            name="fk_activities_deal_id_deals",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_activities"),
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])
    op.create_index("ix_activities_occurred_at", "activities", ["occurred_at"])
    op.create_index("ix_activities_done_follow_up_date", "activities", ["done", "follow_up_date"])


def downgrade() -> None:
    for table in ("activities", "deals", "contacts", "organizations"):
        op.drop_table(table)
