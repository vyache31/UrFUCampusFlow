import { useCallback, useState } from 'react';
import { ArrowDownIcon, CloseIcon } from '../../common/Icons/Icons';
import type { BotInterview } from '../../../services/bot';
import './botCaseCard.css';

interface BotCaseCardProps {
  id: string;
  title: string;
  description: string;
  interviews: BotInterview[];
  onRemoveCase: () => void;
  onRemoveInterview?: (interviewId: string) => void;
  onUpdateInterview?: (interviewId: string, dateTime: string) => Promise<boolean>;
  onConfirmInterview?: (interviewId: string, eventLink: string) => Promise<boolean>;
  onCancelInterview?: (interviewId: string, reason: string) => Promise<boolean>;
  isUpdating?: boolean;
}

const formatInterviewDate = (dateStr: string | null): string =>
  dateStr ? new Date(dateStr).toLocaleDateString('ru-RU', {
    timeZone: 'Asia/Yekaterinburg',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }) : 'Время не назначено';

const toInterviewInput = (dateStr: string | null): string =>
  dateStr ? new Date(new Date(dateStr).getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 16) : '';

const interviewStatuses: Record<BotInterview['status_code'], string> = {
  IN_REVIEW: 'Ожидает подтверждения',
  CONFIRMED: 'Подтверждено',
  CANCELLED: 'Отменено',
};

const InterviewsTable = ({
  interviews,
  onRemove,
  onUpdate,
  onConfirm,
  onCancel,
  isUpdating,
}: {
  interviews: BotInterview[];
  onRemove?: (id: string) => void;
  onUpdate?: (id: string, dateTime: string) => Promise<boolean>;
  onConfirm?: (id: string, eventLink: string) => Promise<boolean>;
  onCancel?: (id: string, reason: string) => Promise<boolean>;
  isUpdating: boolean;
}) => {
  const [editing, setEditing] = useState<{ id: string; dateTime: string } | null>(null);
  const [confirming, setConfirming] = useState<{ id: string; eventLink: string } | null>(null);
  const [cancelling, setCancelling] = useState<{ id: string; reason: string } | null>(null);

  return (
  <div className="interviews-section">
    <div className="interviews-title">Записи на интервью</div>
    <div className="interviews-table">
      <div className="interviews-header">
        <span>Команда</span>
        <span>Дата и время (Екатеринбург)</span>
        <span />
      </div>
      {interviews.map(interview => (
        <div key={interview.id} className="interview-row">
          <div className="interview-team">
            <span>{interview.team_name}</span>
            <span className={`interview-status interview-status--${interview.status_code.toLowerCase()}`}>
              {interviewStatuses[interview.status_code]}
            </span>
          </div>
          <div className="interview-datetime">
            {editing?.id === interview.id && interview.status_code !== 'CANCELLED' ? (
              <form className="interview-time-form" onSubmit={async event => {
                event.preventDefault();
                if (!onUpdate || isUpdating) return;
                if (await onUpdate(interview.id, `${editing.dateTime}:00+05:00`)) setEditing(null);
              }}>
                <label htmlFor={`interview-time-${interview.id}`}>Новое время (Екатеринбург, UTC+5)</label>
                <input id={`interview-time-${interview.id}`} type="datetime-local" required step={1800}
                  value={editing.dateTime} disabled={isUpdating} autoFocus
                  onChange={event => setEditing({ id: interview.id, dateTime: event.target.value })} />
                <div className="interview-time-actions">
                  <button type="submit" disabled={isUpdating}>{isUpdating ? 'Сохранение…' : 'Сохранить'}</button>
                  <button type="button" disabled={isUpdating} onClick={() => setEditing(null)}>Отмена</button>
                </div>
              </form>
            ) : (
              <>
                <span>{formatInterviewDate(interview.date_time)}</span>
                {onUpdate && interview.status_code !== 'CANCELLED' && (
                  <button className="reschedule-interview-btn" disabled={isUpdating}
                    onClick={() => {
                      setConfirming(null);
                      setCancelling(null);
                      setEditing({ id: interview.id, dateTime: toInterviewInput(interview.date_time) });
                    }}>
                    Перенести
                  </button>
                )}
              </>
            )}
            {confirming?.id === interview.id && interview.status_code === 'IN_REVIEW' ? (
              <form className="interview-time-form" onSubmit={async event => {
                event.preventDefault();
                if (!onConfirm || isUpdating) return;
                if (await onConfirm(interview.id, confirming.eventLink.trim())) setConfirming(null);
              }}>
                <label htmlFor={`interview-link-${interview.id}`}>Ссылка на встречу</label>
                <input id={`interview-link-${interview.id}`} type="url" required pattern="https?://.+"
                  placeholder="https://…" value={confirming.eventLink} disabled={isUpdating} autoFocus
                  onChange={event => setConfirming({ id: interview.id, eventLink: event.target.value })} />
                <div className="interview-time-actions">
                  <button type="submit" disabled={isUpdating}>{isUpdating ? 'Подтверждение…' : 'Подтвердить'}</button>
                  <button type="button" disabled={isUpdating} onClick={() => setConfirming(null)}>Назад</button>
                </div>
              </form>
            ) : onConfirm && interview.status_code === 'IN_REVIEW' && (
              <button className="reschedule-interview-btn" disabled={isUpdating} onClick={() => {
                setEditing(null);
                setCancelling(null);
                setConfirming({ id: interview.id, eventLink: interview.event_link || '' });
              }}>Подтвердить интервью</button>
            )}
            {interview.event_link && (
              <a href={interview.event_link} target="_blank" rel="noopener noreferrer">Ссылка на встречу</a>
            )}
            {cancelling?.id === interview.id && interview.status_code !== 'CANCELLED' ? (
              <form className="interview-time-form" onSubmit={async event => {
                event.preventDefault();
                if (!onCancel || isUpdating || !cancelling.reason.trim()) return;
                if (await onCancel(interview.id, cancelling.reason.trim())) setCancelling(null);
              }}>
                <label htmlFor={`interview-reason-${interview.id}`}>Причина отмены — будет отправлена студенту</label>
                <textarea id={`interview-reason-${interview.id}`} required maxLength={1000} rows={3}
                  value={cancelling.reason} disabled={isUpdating} autoFocus
                  onChange={event => setCancelling({ id: interview.id, reason: event.target.value })} />
                <div className="interview-time-actions">
                  <button type="submit" disabled={isUpdating || !cancelling.reason.trim()}>
                    {isUpdating ? 'Отмена…' : 'Отменить и уведомить'}
                  </button>
                  <button type="button" disabled={isUpdating} onClick={() => setCancelling(null)}>Назад</button>
                </div>
              </form>
            ) : onCancel && interview.status_code !== 'CANCELLED' && (
              <button className="reschedule-interview-btn" disabled={isUpdating}
                onClick={() => {
                  setEditing(null);
                  setConfirming(null);
                  setCancelling({ id: interview.id, reason: '' });
                }}>Отменить интервью</button>
            )}
          </div>
          {onRemove && (
            <button className="remove-interview-btn" disabled={isUpdating}
              aria-label={`Удалить интервью команды ${interview.team_name}`} onClick={() => onRemove(interview.id)}>
              <CloseIcon />
            </button>
          )}
        </div>
      ))}
    </div>
  </div>
  );
};

const BotCaseCard = ({
  title,
  description,
  interviews,
  onRemoveCase,
  onRemoveInterview,
  onUpdateInterview,
  onConfirmInterview,
  onCancelInterview,
  isUpdating = false,
}: BotCaseCardProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleToggle = useCallback(() => setIsOpen(v => !v), []);

  const handleRemoveCaseClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onRemoveCase();
  };

  return (
    <div className={`bot-accordion-item ${isOpen ? 'open' : ''}`}>
      <div className="bot-accordion-card">
        <div className="bot-accordion-header">
          <div className="bot-accordion-header-left">
            <button className="bot-accordion-toggle" onClick={handleToggle}>
              <ArrowDownIcon />
            </button>
            <span className="bot-accordion-title">{title}</span>
          </div>
          <div className="bot-accordion-header-right">
            <button className="remove-curator-btn" onClick={handleRemoveCaseClick}>
              <CloseIcon />
            </button>
          </div>
        </div>

        {isOpen && (
          <div className="bot-accordion-body">
            <p className="bot-accordion-description">{description}</p>
            {interviews.length > 0 && (
              <InterviewsTable interviews={interviews} onRemove={onRemoveInterview}
                onUpdate={onUpdateInterview} onConfirm={onConfirmInterview}
                onCancel={onCancelInterview} isUpdating={isUpdating} />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default BotCaseCard;
