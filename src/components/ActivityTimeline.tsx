import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import type { Activity, ActivityType } from '@shared/types';
import { ACTIVITY_TYPES } from '@shared/types';
import { api } from '../api/client';
import { ActivityTypeBadge } from './Badges';
import { useToast } from './Toast';
import { triggerConfetti } from './ConfettiBurst';
import {
  formatDate,
  formatDateTime,
  formatRelativeTime,
  isDueToday,
  isOverdue,
  todayIsoDate,
} from '../utils/format';

interface ActivityTimelineProps {
  activities: Activity[];
  contactId?: number | null;
  dealId?: number | null;
  onChanged: () => void;
}

export function ActivityTimeline({
  activities,
  contactId = null,
  dealId = null,
  onChanged,
}: ActivityTimelineProps) {
  const { showToast } = useToast();
  const [type, setType] = useState<ActivityType>('note');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | ActivityType>('all');

  const visibleActivities =
    filterType === 'all' ? activities : activities.filter((a) => a.type === filterType);

  async function submitActivity() {
    if (!description.trim()) {
      setError('Please enter a description.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.createActivity({
        type,
        contact_id: contactId,
        deal_id: dealId,
        description: description.trim(),
        due_date: dueDate || null,
        done: false,
      });
      setDescription('');
      setDueDate('');
      showToast(dueDate ? 'Activity and follow-up task logged' : 'Activity logged');
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitActivity();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void submitActivity();
    }
  }

  async function handleToggleDone(activity: Activity) {
    try {
      await api.updateActivity(activity.id, { done: !activity.done });
      if (!activity.done) {
        triggerConfetti('small');
        showToast('Follow-up completed!');
      } else {
        showToast('Task marked open');
      }
      onChanged();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteActivity(id);
      showToast('Activity deleted');
      onChanged();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  return (
    <div className="quirky-card p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-display font-bold text-slate-900">
          Activity & Follow-ups ({activities.length})
        </h2>
        <span className="text-xs font-semibold text-slate-500">Newest first</span>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3 pb-5 border-b-2 border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-0.5">
            {ACTIVITY_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`px-3 py-1 rounded-md text-xs font-bold capitalize transition-colors cursor-pointer ${
                  type === t
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-medium text-slate-500 hidden sm:inline">
            Ctrl/Cmd + Enter to log
          </span>
        </div>

        <textarea
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          rows={3}
          placeholder={`Jot down a ${type}...`}
          className="w-full px-3 py-2 text-sm bg-white border-2 border-slate-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#209dd7]/40"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 font-medium">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span>Follow-up:</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-2 py-1 text-xs border-2 border-slate-900 rounded-md bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setDueDate(todayIsoDate(1))}
              className="px-2 py-1 rounded-md border-2 border-slate-900 bg-[#f4f1ea] hover:bg-[#ecad0a]/30 text-slate-800 font-semibold transition-colors cursor-pointer"
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => setDueDate(todayIsoDate(7))}
              className="px-2 py-1 rounded-md border-2 border-slate-900 bg-[#f4f1ea] hover:bg-[#ecad0a]/30 text-slate-800 font-semibold transition-colors cursor-pointer"
            >
              Next week
            </button>
            {dueDate && (
              <button
                type="button"
                onClick={() => setDueDate('')}
                className="text-slate-600 hover:text-slate-900 underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="quirky-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-lg disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? 'Saving...' : 'Log Activity'}</span>
          </button>
        </div>

        {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
      </form>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-lg border border-slate-300 bg-[#f4f1ea] p-0.5">
          {(['all', ...ACTIVITY_TYPES] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                filterType === t
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          Showing {visibleActivities.length} of {activities.length}
        </span>
      </div>

      <div className="mt-3 space-y-3">
        {visibleActivities.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            {activities.length === 0
              ? 'No activities logged yet. Add a note, call, or email above.'
              : `No ${filterType} activities logged yet.`}
          </p>
        ) : (
          visibleActivities.map((activity) => {
            const overdue = isOverdue(activity.due_date, activity.done);
            const dueToday = isDueToday(activity.due_date, activity.done);
            return (
              <div
                key={activity.id}
                className="p-3.5 rounded-lg border-2 border-slate-200 hover:border-slate-900 bg-[#f4f1ea]/60 transition-colors flex items-start justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ActivityTypeBadge type={activity.type} />
                    <span
                      title={formatDateTime(activity.occurred_at)}
                      className="text-xs font-medium text-slate-500"
                    >
                      {formatRelativeTime(activity.occurred_at)}
                    </span>
                    {activity.contact_id && !contactId && activity.contact_name && (
                      <Link
                        to={`/contacts/${activity.contact_id}`}
                        className="text-xs font-bold text-[#209dd7] hover:underline"
                      >
                        {activity.contact_name}
                      </Link>
                    )}
                    {activity.deal_id && !dealId && activity.deal_name && (
                      <Link
                        to={`/deals/${activity.deal_id}`}
                        className="text-xs font-bold text-[#753991] hover:underline"
                      >
                        {activity.deal_name}
                      </Link>
                    )}
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      activity.done && activity.due_date
                        ? 'line-through text-slate-400'
                        : 'text-slate-800'
                    }`}
                  >
                    {activity.description}
                  </p>

                  {activity.due_date && (
                    <div className="pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleDone(activity)}
                        className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md border-2 border-slate-900 transition-colors cursor-pointer ${
                          activity.done
                            ? 'bg-emerald-100 text-emerald-900'
                            : overdue
                              ? 'bg-rose-100 text-rose-900'
                              : dueToday
                                ? 'bg-[#ecad0a] text-slate-900'
                                : 'bg-[#ecad0a]/30 text-slate-900'
                        }`}
                      >
                        {activity.done ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Circle className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {activity.done
                            ? `Completed (due ${formatDate(activity.due_date)})`
                            : overdue
                              ? `Overdue: ${formatDate(activity.due_date)}`
                              : dueToday
                                ? `Due today (${formatDate(activity.due_date)})`
                                : `Follow-up due ${formatDate(activity.due_date)}`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(activity.id)}
                  aria-label="Delete activity"
                  className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
