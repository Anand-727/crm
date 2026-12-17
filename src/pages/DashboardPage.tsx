import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity as ActivityIcon,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Circle,
  Clock,
  Dices,
  DollarSign,
  FileDown,
  Flame,
  PieChart as PieChartIcon,
  TrendingUp,
  X,
} from 'lucide-react';
import type { Activity, ActivityType, Deal } from '@shared/types';
import { ACTIVITY_TYPES } from '@shared/types';
import { api, type DashboardData } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ActivityTypeBadge } from '../components/Badges';
import { useToast } from '../components/Toast';
import { triggerConfetti } from '../components/ConfettiBurst';
import { useCrmDataSync } from '../utils/useCrmDataSync';
import { exportDashboardPdf } from '../utils/pdfExport';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  isDueToday,
  isOverdue,
} from '../utils/format';

type TaskFilter = 'open' | 'overdue' | 'completed' | 'all';
type ChartViewMode = 'bar' | 'trend';
type PipelineViewMode = 'grouped' | 'donut';

const STAGE_COLORS: Record<string, string> = {
  New: '#94a3b8',
  Qualified: '#209dd7',
  Proposal: '#ecad0a',
  Negotiation: '#753991',
  Won: '#10b981',
  Lost: '#ef4444',
};

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function QuirkyTooltip({
  active,
  payload,
  label,
  currency = false,
  hint,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  currency?: boolean;
  hint?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-white border-2 border-slate-900 rounded-lg shadow-[3px_3px_0_#0f172a] px-3 py-2 text-xs space-y-1">
      {label && <div className="font-display font-bold text-slate-900">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
            <span
              className="w-2.5 h-2.5 rounded-full border border-slate-900"
              style={{ backgroundColor: entry.color || '#209dd7' }}
            />
            <span>{entry.name}</span>
          </span>
          <span className="font-display font-bold text-slate-900 tabular-nums">
            {currency ? formatCurrency(Number(entry.value ?? 0)) : entry.value}
          </span>
        </div>
      ))}
      {hint && <div className="pt-0.5 text-[10px] font-semibold text-[#209dd7]">{hint}</div>}
    </div>
  );
}

function getTimeGreeting(name?: string): string {
  const hour = new Date().getHours();
  const firstName = name ? name.split(' ')[0] : 'there';
  if (hour < 12) return `Morning hustle, ${firstName}`;
  if (hour < 17) return `Afternoon deal check, ${firstName}`;
  return `Evening closer, ${firstName}`;
}

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [allDeals, setAllDeals] = useState<Deal[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('open');
  const [activityFilter, setActivityFilter] = useState<ActivityType | 'all'>('all');
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  // Interactive graph state
  const [dealsChartMode, setDealsChartMode] = useState<ChartViewMode>('bar');
  const [revenueChartMode, setRevenueChartMode] = useState<ChartViewMode>('bar');
  const [pipelineChartMode, setPipelineChartMode] = useState<PipelineViewMode>('grouped');
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [selectedStage, setSelectedStage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [res, dealsList] = await Promise.all([api.getDashboard(), api.listDeals()]);
      setData(res);
      setAllDeals(dealsList);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useCrmDataSync(load);

  async function handleExportPdf() {
    if (!data) return;
    setExportingPdf(true);
    try {
      const deals = await api.listDeals();
      exportDashboardPdf(data, deals);
      showToast('Sales report PDF downloaded');
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setExportingPdf(false);
    }
  }

  async function toggleTask(task: Activity) {
    const nextDone = !task.done;
    // Optimistic update
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, done: nextDone } : t)),
          }
        : prev
    );

    try {
      await api.updateActivity(task.id, { done: nextDone });
      if (nextDone) {
        triggerConfetti('small');
        showToast('Follow-up marked complete!');
      } else {
        showToast('Follow-up reopened');
      }
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
      await load();
    }
  }

  async function rescheduleTask(task: Activity, days: number) {
    const base = new Date();
    base.setDate(base.getDate() + days);
    const nextDate = base.toISOString().slice(0, 10);
    try {
      await api.updateActivity(task.id, { due_date: nextDate });
      showToast(`Follow-up rescheduled to ${formatDate(nextDate)}`);
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
    }
  }

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    switch (taskFilter) {
      case 'open':
        return data.tasks.filter((t) => !t.done);
      case 'overdue':
        return data.tasks.filter((t) => isOverdue(t.due_date, t.done));
      case 'completed':
        return data.tasks.filter((t) => t.done);
      case 'all':
        return data.tasks;
    }
  }, [data, taskFilter]);

  const filteredActivities = useMemo(() => {
    if (!data) return [];
    if (activityFilter === 'all') return data.recentActivities;
    return data.recentActivities.filter((act) => act.type === activityFilter);
  }, [data, activityFilter]);

  const monthWonDeals = useMemo(() => {
    if (!selectedMonth) return [];
    return allDeals.filter((d) => {
      if (d.stage !== 'Won') return false;
      const dateStr = d.close_date || d.updated_at.slice(0, 10);
      return dateStr.startsWith(selectedMonth);
    });
  }, [allDeals, selectedMonth]);

  const stageDeals = useMemo(() => {
    if (!selectedStage) return [];
    return allDeals.filter((d) => d.stage === selectedStage);
  }, [allDeals, selectedStage]);

  if (initialLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-lg animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const { summary, monthlyWon, pipelineByStage, recentActivities, tasks } = data;
  const openTasks = tasks.filter((t) => !t.done);
  const overdueCount = openTasks.filter((t) => isOverdue(t.due_date, t.done)).length;
  const lostDealsCount =
    pipelineByStage.find((p) => p.stage === 'Lost')?.count ?? 0;
  const closedTotal = summary.wonDealsCount + lostDealsCount;
  const winRate = closedTotal > 0 ? Math.round((summary.wonDealsCount / closedTotal) * 100) : 0;

  const completedTasksCount = tasks.length - openTasks.length;
  const completionPct = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 100;
  const momentumLabel =
    openTasks.length === 0
      ? 'Inbox Zero Hero'
      : overdueCount === 0
        ? 'On Track'
        : winRate >= 60
          ? 'Closer Mode'
          : 'Time to Hustle';
  const spotlightTask = openTasks.length > 0 ? openTasks[spotlightIndex % openTasks.length] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {getTimeGreeting(user?.name)} — here&apos;s your deal radar and follow-up scoreboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="quirky-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-[#209dd7]" />
            <span>{exportingPdf ? 'Exporting...' : 'Download PDF'}</span>
          </button>
          <Link
            to="/pipeline"
            className="quirky-btn-secondary px-3.5 py-2 text-sm font-semibold rounded-lg"
          >
            View Pipeline
          </Link>
          <Link
            to="/deals"
            className="quirky-btn-primary px-4 py-2 text-sm font-bold rounded-lg"
          >
            Manage Deals
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="quirky-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-bold text-slate-600 uppercase tracking-wider">
              Open Pipeline
            </span>
            <div className="w-9 h-9 rounded-lg bg-sky-100 border-2 border-slate-900 text-[#1882b4] flex items-center justify-center">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalPipelineValue)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-600">
            {summary.openDealsCount} active deals in play
          </div>
        </div>

        <div className="quirky-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-bold text-slate-600 uppercase tracking-wider">
              Expected Revenue
            </span>
            <div className="w-9 h-9 rounded-lg bg-white border-2 border-slate-900 text-[#753991] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalExpectedRevenue)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-600">
            Probability-weighted forecast
          </div>
        </div>

        <div className="quirky-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-bold text-slate-600 uppercase tracking-wider">
              Revenue Won
            </span>
            <div className="w-9 h-9 rounded-lg bg-[#ecad0a] border-2 border-slate-900 text-slate-900 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {formatCurrency(summary.totalWonRevenue)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-600">
            {summary.wonDealsCount} won · {winRate}% win rate
          </div>
        </div>

        <div className="quirky-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-display font-bold text-slate-600 uppercase tracking-wider">
              Accounts & Tasks
            </span>
            <div className="w-9 h-9 rounded-lg bg-[#f4f1ea] border-2 border-slate-900 text-slate-800 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 text-2xl font-display font-bold text-slate-900 tabular-nums">
            {summary.counts.organizations} / {summary.counts.contacts}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-600">
            {openTasks.length} open tasks
            {overdueCount > 0 && (
              <span className="ml-1.5 font-bold text-rose-600">
                ({overdueCount} overdue)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Fun Daily Momentum & Next Move Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 quirky-card-sm p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#ecad0a]" />
              <span className="text-xs font-display font-bold uppercase tracking-wider text-slate-700">
                Follow-up Momentum
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ecad0a] border-2 border-slate-900 text-slate-900 -rotate-1">
              {momentumLabel}
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5 tabular-nums">
              <span>
                {completedTasksCount} of {tasks.length} follow-ups cleared
              </span>
              <span>{completionPct}%</span>
            </div>
            <div className="h-3 w-full rounded-full border-2 border-slate-900 bg-[#f4f1ea] overflow-hidden">
              <div
                className="h-full bg-[#209dd7] transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 quirky-card-sm p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-display font-bold uppercase tracking-wider text-slate-700">
                Next Best Move
              </span>
              {spotlightTask && (
                <span className="text-[11px] font-bold text-[#753991]">
                  · Due {formatDate(spotlightTask.due_date)}
                </span>
              )}
            </div>
            {spotlightTask ? (
              <p className="text-sm font-medium text-slate-800 truncate">
                {spotlightTask.contact_name ? `${spotlightTask.contact_name}: ` : ''}
                {spotlightTask.description}
              </p>
            ) : (
              <p className="text-sm font-medium text-slate-600">
                All follow-up tasks are cleared! Great time to prospect or review your pipeline.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {openTasks.length > 1 && (
              <button
                type="button"
                onClick={() => setSpotlightIndex((i) => i + 1)}
                className="quirky-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5 text-[#753991]" />
                <span>Shuffle</span>
              </button>
            )}
            {spotlightTask && (spotlightTask.deal_id || spotlightTask.contact_id) && (
              <Link
                to={
                  spotlightTask.deal_id
                    ? `/deals/${spotlightTask.deal_id}`
                    : `/contacts/${spotlightTask.contact_id}`
                }
                className="quirky-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold"
              >
                Jump In →
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row 1: Deals Won & Revenue Won per Month */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="quirky-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Deals Won per Month
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Click any month bar to inspect those closed deals.
              </p>
            </div>
            <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDealsChartMode('bar')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer ${
                  dealsChartMode === 'bar'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Bars</span>
              </button>
              <button
                type="button"
                onClick={() => setDealsChartMode('trend')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer ${
                  dealsChartMode === 'trend'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Trend</span>
              </button>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {dealsChartMode === 'bar' ? (
                <BarChart data={monthlyWon} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#0f172a' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#f4f1ea' }}
                    content={<QuirkyTooltip hint="Click bar to inspect deals" />}
                  />
                  <Bar
                    dataKey="dealsWon"
                    name="Deals Won"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                    animationDuration={450}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const monthKey = (entry as unknown as { month?: string }).month;
                      if (monthKey) {
                        setSelectedMonth((prev) => (prev === monthKey ? null : monthKey));
                      }
                    }}
                  >
                    {monthlyWon.map((item) => (
                      <Cell
                        key={item.month}
                        fill={selectedMonth === item.month ? '#ecad0a' : '#209dd7'}
                        stroke="#0f172a"
                        strokeWidth={selectedMonth === item.month ? 2 : 1.5}
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <AreaChart data={monthlyWon} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#0f172a' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<QuirkyTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="dealsWon"
                    name="Deals Won"
                    stroke="#0f172a"
                    strokeWidth={2.5}
                    fill="#209dd7"
                    fillOpacity={0.25}
                    activeDot={{ r: 6, fill: '#ecad0a', stroke: '#0f172a', strokeWidth: 2 }}
                    animationDuration={450}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="quirky-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-slate-900">
                Revenue Won per Month
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Total USD banked from won deals each month.
              </p>
            </div>
            <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setRevenueChartMode('bar')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer ${
                  revenueChartMode === 'bar'
                    ? 'bg-[#ecad0a] text-slate-900'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Bars</span>
              </button>
              <button
                type="button"
                onClick={() => setRevenueChartMode('trend')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer ${
                  revenueChartMode === 'trend'
                    ? 'bg-[#ecad0a] text-slate-900'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Trend</span>
              </button>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {revenueChartMode === 'bar' ? (
                <BarChart data={monthlyWon} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#0f172a' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    cursor={{ fill: '#f4f1ea' }}
                    content={<QuirkyTooltip currency hint="Click bar to inspect deals" />}
                  />
                  <Bar
                    dataKey="revenueWon"
                    name="Revenue Won"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                    animationDuration={450}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const monthKey = (entry as unknown as { month?: string }).month;
                      if (monthKey) {
                        setSelectedMonth((prev) => (prev === monthKey ? null : monthKey));
                      }
                    }}
                  >
                    {monthlyWon.map((item) => (
                      <Cell
                        key={item.month}
                        fill={selectedMonth === item.month ? '#209dd7' : '#ecad0a'}
                        stroke="#0f172a"
                        strokeWidth={selectedMonth === item.month ? 2 : 1.5}
                      />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <AreaChart data={monthlyWon} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#0f172a' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                  />
                  <Tooltip content={<QuirkyTooltip currency />} />
                  <Area
                    type="monotone"
                    dataKey="revenueWon"
                    name="Revenue Won"
                    stroke="#0f172a"
                    strokeWidth={2.5}
                    fill="#ecad0a"
                    fillOpacity={0.35}
                    activeDot={{ r: 6, fill: '#209dd7', stroke: '#0f172a', strokeWidth: 2 }}
                    animationDuration={450}
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Month Drilldown Panel */}
      {selectedMonth && (
        <div className="quirky-card-sm p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#ecad0a] border-2 border-slate-900 text-xs font-display font-bold text-slate-900">
                {monthlyWon.find((m) => m.month === selectedMonth)?.label ?? selectedMonth}
              </span>
              <span className="text-sm font-display font-bold text-slate-900">
                Deals Won ({monthWonDeals.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMonth(null)}
              className="p-1 rounded border-2 border-transparent hover:border-slate-900 text-slate-600 cursor-pointer"
              aria-label="Close month drilldown"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {monthWonDeals.length === 0 ? (
            <p className="text-xs text-slate-600">No deals closed won in this month.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {monthWonDeals.map((d) => (
                <Link
                  key={d.id}
                  to={`/deals/${d.id}`}
                  className="p-3 rounded-lg border-2 border-slate-900 bg-[#f4f1ea]/60 hover:bg-[#ecad0a]/20 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{d.name}</div>
                    <div className="text-[11px] text-slate-600 truncate">
                      {d.organization_name || 'Direct'} · {formatDate(d.close_date)}
                    </div>
                  </div>
                  <span className="text-xs font-display font-bold text-emerald-800 tabular-nums shrink-0">
                    {formatCurrency(d.value)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pipeline Visualization: Total vs Expected Revenue by Stage */}
      <div className="quirky-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Pipeline Value vs. Expected Revenue by Stage
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Click any bar, slice, or stage card to inspect its deals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPipelineChartMode('grouped')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer ${
                  pipelineChartMode === 'grouped'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Bars</span>
              </button>
              <button
                type="button"
                onClick={() => setPipelineChartMode('donut')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-bold transition-colors cursor-pointer ${
                  pipelineChartMode === 'donut'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <PieChartIcon className="w-3.5 h-3.5" />
                <span>Donut</span>
              </button>
            </div>

            <Link
              to="/pipeline"
              className="text-xs font-bold text-[#209dd7] hover:underline"
            >
              Open Pipeline Board →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2 h-72">
            <ResponsiveContainer width="100%" height="100%">
              {pipelineChartMode === 'grouped' ? (
                <BarChart
                  data={pipelineByStage}
                  margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="stage"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#0f172a' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    cursor={{ fill: '#f4f1ea' }}
                    content={<QuirkyTooltip currency hint="Click to drill into stage" />}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="totalValue"
                    name="Total Value"
                    fill="#209dd7"
                    stroke="#0f172a"
                    strokeWidth={1.5}
                    radius={[5, 5, 0, 0]}
                    animationDuration={450}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const st = (entry as unknown as { stage?: string }).stage;
                      if (st) setSelectedStage((prev) => (prev === st ? null : st));
                    }}
                  />
                  <Bar
                    dataKey="expectedValue"
                    name="Expected Revenue"
                    fill="#753991"
                    stroke="#0f172a"
                    strokeWidth={1.5}
                    radius={[5, 5, 0, 0]}
                    animationDuration={450}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const st = (entry as unknown as { stage?: string }).stage;
                      if (st) setSelectedStage((prev) => (prev === st ? null : st));
                    }}
                  />
                </BarChart>
              ) : (
                <PieChart>
                  <Tooltip content={<QuirkyTooltip currency hint="Click slice to inspect stage" />} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Pie
                    data={pipelineByStage.filter((p) => p.totalValue > 0)}
                    dataKey="expectedValue"
                    nameKey="stage"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={96}
                    paddingAngle={3}
                    stroke="#0f172a"
                    strokeWidth={2}
                    animationDuration={450}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const st = (entry as unknown as { stage?: string }).stage;
                      if (st) setSelectedStage((prev) => (prev === st ? null : st));
                    }}
                  >
                    {pipelineByStage
                      .filter((p) => p.totalValue > 0)
                      .map((entry) => (
                        <Cell
                          key={entry.stage}
                          fill={STAGE_COLORS[entry.stage] ?? '#209dd7'}
                          opacity={selectedStage && selectedStage !== entry.stage ? 0.45 : 1}
                        />
                      ))}
                  </Pie>
                </PieChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="space-y-2.5">
            {pipelineByStage.map((item) => {
              const pct =
                item.totalValue > 0
                  ? Math.min(100, Math.round((item.expectedValue / item.totalValue) * 100))
                  : 0;
              const isSelected = selectedStage === item.stage;
              return (
                <button
                  key={item.stage}
                  type="button"
                  onClick={() => setSelectedStage(isSelected ? null : item.stage)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border-2 border-slate-900 text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#ecad0a]/30 shadow-[3px_3px_0_#0f172a] -translate-y-0.5'
                      : 'bg-[#f4f1ea]/70 hover:bg-[#ecad0a]/15'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-slate-900"
                        style={{ backgroundColor: STAGE_COLORS[item.stage] ?? '#209dd7' }}
                      />
                      <span className="font-bold text-slate-900">{item.stage}</span>
                      <span className="text-slate-600">({item.count})</span>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-bold text-slate-900">
                        {formatCurrency(item.totalValue)}
                      </span>
                      <span className="text-slate-600 ml-2">
                        · Exp {formatCurrency(item.expectedValue)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#753991] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stage Drilldown Panel */}
        {selectedStage && (
          <div className="pt-4 border-t-2 border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#209dd7] text-white border-2 border-slate-900 text-xs font-display font-bold">
                  {selectedStage}
                </span>
                <span className="text-sm font-display font-bold text-slate-900">
                  {stageDeals.length} {stageDeals.length === 1 ? 'deal' : 'deals'} in stage
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStage(null)}
                className="p-1 rounded border-2 border-transparent hover:border-slate-900 text-slate-600 cursor-pointer"
                aria-label="Close stage drilldown"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {stageDeals.length === 0 ? (
              <p className="text-xs text-slate-600">No deals currently in {selectedStage}.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {stageDeals.map((d) => (
                  <Link
                    key={d.id}
                    to={`/deals/${d.id}`}
                    className="p-3 rounded-lg border-2 border-slate-900 bg-[#f4f1ea]/60 hover:bg-[#ecad0a]/20 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{d.name}</div>
                      <div className="text-[11px] text-slate-600 truncate">
                        {d.organization_name || 'Direct'} · {d.probability}% prob
                      </div>
                    </div>
                    <span className="text-xs font-display font-bold text-slate-900 tabular-nums shrink-0">
                      {formatCurrency(d.value)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Follow-up Tasks & Recent Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="quirky-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#ecad0a]" />
              <span>Follow-up Tasks</span>
            </h2>

            <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-0.5 text-xs">
              {(
                [
                  { id: 'open', label: `Open (${openTasks.length})` },
                  { id: 'overdue', label: `Overdue (${overdueCount})` },
                  { id: 'completed', label: 'Done' },
                  { id: 'all', label: 'All' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTaskFilter(tab.id)}
                  className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                    taskFilter === tab.id
                      ? 'bg-[#209dd7] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No follow-up tasks in this view.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {filteredTasks.map((task) => {
                const overdue = isOverdue(task.due_date, task.done);
                const dueToday = isDueToday(task.due_date, task.done);
                return (
                  <div
                    key={task.id}
                    className="p-3 rounded-lg border-2 border-slate-200 hover:border-slate-900 bg-[#f4f1ea]/50 transition-colors flex items-start gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      aria-label={task.done ? 'Mark incomplete' : 'Mark complete'}
                      className="mt-0.5 text-slate-400 hover:text-[#209dd7] transition-colors shrink-0 cursor-pointer"
                    >
                      {task.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ActivityTypeBadge type={task.type} />
                        <span
                          className={`text-xs font-medium ${
                            task.done
                              ? 'text-emerald-700'
                              : overdue
                                ? 'text-rose-600'
                                : dueToday
                                  ? 'text-amber-800'
                                  : 'text-amber-700'
                          }`}
                        >
                          {task.done
                            ? `Done · ${formatDate(task.due_date)}`
                            : overdue
                              ? `Overdue · ${formatDate(task.due_date)}`
                              : dueToday
                                ? `Due today`
                                : `Due ${formatDate(task.due_date)}`}
                        </span>
                      </div>

                      <p
                        className={`mt-1.5 text-sm ${
                          task.done ? 'line-through text-slate-400' : 'text-slate-800'
                        }`}
                      >
                        {task.description}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                        {task.contact_id && task.contact_name && (
                          <Link
                            to={`/contacts/${task.contact_id}`}
                            className="text-[#209dd7] hover:underline font-medium"
                          >
                            {task.contact_name}
                          </Link>
                        )}
                        {task.deal_id && task.deal_name && (
                          <Link
                            to={`/deals/${task.deal_id}`}
                            className="text-[#753991] hover:underline font-medium"
                          >
                            {task.deal_name}
                          </Link>
                        )}
                        {!task.done && (
                          <div className="ml-auto flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => rescheduleTask(task, 1)}
                              title="Reschedule to tomorrow"
                              className="px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:border-slate-900 text-[11px] font-semibold text-slate-700 cursor-pointer"
                            >
                              +1d
                            </button>
                            <button
                              type="button"
                              onClick={() => rescheduleTask(task, 7)}
                              title="Reschedule to next week"
                              className="px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:border-slate-900 text-[11px] font-semibold text-slate-700 cursor-pointer"
                            >
                              +7d
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="quirky-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-[#209dd7]" />
              <span>Recent Activity</span>
            </h2>
            <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-[#f4f1ea] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActivityFilter('all')}
                className={`px-2.5 py-1 rounded font-medium transition-colors cursor-pointer ${
                  activityFilter === 'all'
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              {ACTIVITY_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setActivityFilter(t)}
                  className={`px-2.5 py-1 rounded font-medium capitalize transition-colors cursor-pointer ${
                    activityFilter === t
                      ? 'bg-[#209dd7] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No recent activity matches this filter.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {filteredActivities.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-lg border-2 border-slate-200 hover:border-slate-900 bg-[#f4f1ea]/50 transition-colors space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ActivityTypeBadge type={act.type} />
                    <span
                      title={formatDateTime(act.occurred_at)}
                      className="text-xs text-slate-500"
                    >
                      {formatRelativeTime(act.occurred_at)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{act.description}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {act.contact_id && act.contact_name && (
                      <Link
                        to={`/contacts/${act.contact_id}`}
                        className="text-[#209dd7] hover:underline font-medium"
                      >
                        {act.contact_name}
                      </Link>
                    )}
                    {act.deal_id && act.deal_name && (
                      <Link
                        to={`/deals/${act.deal_id}`}
                        className="text-[#753991] hover:underline font-medium"
                      >
                        {act.deal_name}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
