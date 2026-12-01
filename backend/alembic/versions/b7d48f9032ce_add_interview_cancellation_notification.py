"""Add cancellation notifications with a reason."""

from alembic import op
import sqlalchemy as sa


revision = 'b7d48f9032ce'
down_revision = 'a6c37e8921bd'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('interview_notification_tasks', sa.Column('reason', sa.String(), nullable=True))
    op.drop_constraint('ck_interview_notification_tasks_kind', 'interview_notification_tasks', type_='check')
    op.create_check_constraint('ck_interview_notification_tasks_kind', 'interview_notification_tasks',
                               "kind IN ('interview_rescheduled', 'interview_confirmed', 'interview_cancelled')")


def downgrade() -> None:
    # Keep cancellation records, but prevent the previous worker from sending them.
    op.execute("UPDATE interview_notification_tasks SET kind = 'interview_rescheduled', "
               "old_start_at = new_start_at, status = 'failed', "
               "last_error = 'Cancellation notifications disabled by downgrade' "
               "WHERE kind = 'interview_cancelled'")
    op.drop_constraint('ck_interview_notification_tasks_kind', 'interview_notification_tasks', type_='check')
    op.create_check_constraint('ck_interview_notification_tasks_kind', 'interview_notification_tasks',
                               "kind IN ('interview_rescheduled', 'interview_confirmed')")
    op.drop_column('interview_notification_tasks', 'reason')
