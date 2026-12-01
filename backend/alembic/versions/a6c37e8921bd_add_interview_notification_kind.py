"""Add confirmation notifications alongside reschedule notifications."""

from alembic import op
import sqlalchemy as sa


revision = 'a6c37e8921bd'
down_revision = '32f661f9dc34'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('interview_notification_tasks', sa.Column(
        'kind', sa.String(), server_default='interview_rescheduled', nullable=False,
    ))
    op.add_column('interview_notification_tasks', sa.Column('event_link', sa.String(), nullable=True))
    op.alter_column('interview_notification_tasks', 'old_start_at',
                    existing_type=sa.DateTime(timezone=True), nullable=True)
    op.create_check_constraint('ck_interview_notification_tasks_kind', 'interview_notification_tasks',
                               "kind IN ('interview_rescheduled', 'interview_confirmed')")


def downgrade() -> None:
    # The previous worker cannot interpret pending confirmation notifications.
    op.execute("UPDATE interview_notification_tasks SET status = 'failed', "
               "last_error = 'Confirmation notifications disabled by downgrade' "
               "WHERE kind = 'interview_confirmed' AND status = 'pending'")
    op.execute('UPDATE interview_notification_tasks SET old_start_at = new_start_at '
               'WHERE old_start_at IS NULL')
    op.drop_constraint('ck_interview_notification_tasks_kind', 'interview_notification_tasks', type_='check')
    op.alter_column('interview_notification_tasks', 'old_start_at',
                    existing_type=sa.DateTime(timezone=True), nullable=False)
    op.drop_column('interview_notification_tasks', 'event_link')
    op.drop_column('interview_notification_tasks', 'kind')
