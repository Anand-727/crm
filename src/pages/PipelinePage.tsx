import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { Building2, Calendar, Flame, GripVertical, Plus, Trophy, User } from 'lucide-react';
import {
  DEAL_STAGES,
  type Contact,
  type Deal,
  type DealInput,
  type DealStage,
  type Organization,
} from '@shared/types';
import { api } from '../api/client';
import { FilterBar, type ActiveFilterChip } from '../components/FilterBar';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toast';
import { triggerConfetti } from '../components/ConfettiBurst';
import { useCrmDataSync } from '../utils/useCrmDataSync';
import { formatCurrency, formatDate, todayIsoDate } from '../utils/format';

type CloseWindowFilter = 'all' | 'overdue' | 'next_30' | 'this_month';

const stageHeaderBadgeColor: Record<DealStage, string> = {
  New: 'bg-[#f4f1ea] text-slate-900 border-slate-900',
  Qualified: 'bg-sky-100 text-[#1882b4] border-slate-900',
  Proposal: 'bg-[#ecad0a]/35 text-slate-900 border-slate-900',
  Negotiation: 'bg-white text-[#753991] border-[#753991]',
  Won: 'bg-emerald-100 text-emerald-900 border-slate-900',
  Lost: 'bg-rose-100 text-rose-900 border-slate-900',
};

const stageDotColor: Record<DealStage, string> = {
  New: 'bg-slate-400',
  Qualified: 'bg-[#209dd7]',
  Proposal: 'bg-[#ecad0a]',
  Negotiation: 'bg-[#753991]',
  Won: 'bg-emerald-500',
  Lost: 'bg-rose-500',
};

const stageSubtitles: Record<DealStage, string> = {
  New: 'Fresh leads',
  Qualified: 'Real fit',
  Proposal: 'Deck sent',
  Negotiation: 'Redlines',
  Won: 'Closed!',
  Lost: 'Next time',
};

const defaultProbabilities: Record<DealStage, number> = {
  New: 20,
  Qualified: 40,
  Proposal: 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

const pipelineCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCorners(args);
};

function DealCardContent({ deal, isOverlay = false }: { deal: Deal; isOverlay?: boolean }) {
  const isHot = deal.stage !== 'Won' && deal.stage !== 'Lost' && deal.probability >= 75;
  const isWon = deal.stage === 'Won';
  const today = new Date().toISOString().slice(0, 10);
  const isOverdueClose =
    deal.stage !== 'Won' && deal.stage !== 'Lost' && Boolean(deal.close_date) && deal.close_date! < today;

  return (
    <div
      className={`bg-white border-2 border-slate-900 rounded-lg p-3 transition-all select-none ${
        isOverlay
          ? 'shadow-[6px_6px_0_#0f172a] rotate-2'
          : 'shadow-[2px_2px_0_#0f172a] hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#0f172a]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/deals/${deal.id}`}
          draggable={false}
          onClick={(e) => e.stopPropagation()}
          className="text-sm font-semibold text-slate-900 hover:text-[#209dd7] leading-snug line-clamp-2"
        >
          {deal.name}
        </Link>
        <GripVertical className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
      </div>

      <div className="mt-2 flex items-center justify-between gap-1 text-xs">
        <span className="font-semibold text-slate-900 tabular-nums">
          {formatCurrency(deal.value)}
        </span>
        <div className="flex items-center gap-1">
          {isHot && (
            <span
              title="High close probability"
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#ecad0a]/35 border border-slate-900 text-slate-900 font-bold text-[10px]"
            >
              <Flame className="w-3 h-3 text-[#c99106]" />
              <span>Hot</span>
            </span>
          )}
          {isWon && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-100 border border-slate-900 text-emerald-900 font-bold text-[10px] -rotate-2">
              <Trophy className="w-3 h-3" />
              <span>WON</span>
            </span>
          )}
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium tabular-nums">
            {deal.probability}%
          </span>
        </div>
      </div>

      <div className="mt-2.5 space-y-1 text-xs text-slate-500">
        {deal.organization_name && (
          <div className="flex items-center gap-1.5 truncate">
            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{deal.organization_name}</span>
          </div>
        )}
        {deal.contact_name && (
          <div className="flex items-center gap-1.5 truncate">
            <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{deal.contact_name}</span>
          </div>
        )}
        {deal.close_date && (
          <div className={`flex items-center justify-between gap-1.5 ${isOverdueClose ? 'text-rose-600 font-semibold' : ''}`}>
            <div className="flex items-center gap-1.5">
              <Calendar className={`w-3.5 h-3.5 shrink-0 ${isOverdueClose ? 'text-rose-500' : 'text-slate-400'}`} />
              <span>{formatDate(deal.close_date)}</span>
            </div>
            {isOverdueClose && (
              <span className="px-1.5 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-700 text-[10px] font-bold">
                Overdue
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableDealCard({ deal }: { deal: Deal }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `deal-${deal.id}`,
    data: { deal },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`cursor-grab active:cursor-grabbing touch-none ${
        isDragging ? 'opacity-30' : ''
      }`}
    >
      <DealCardContent deal={deal} />
    </div>
  );
}

function StageColumn({
  stage,
  deals,
  onQuickAdd,
}: {
  stage: DealStage;
  deals: Deal[];
  onQuickAdd: (stage: DealStage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: stage,
    data: { stage },
  });

  const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
  const expectedValue = Math.round(
    deals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0)
  );
  const ratioPct = totalValue > 0 ? Math.min(100, Math.round((expectedValue / totalValue) * 100)) : 0;

  return (
    <div
      ref={setNodeRef}
      data-testid={`pipeline-column-${stage}`}
      className={`flex flex-col rounded-xl border-2 border-slate-900 transition-colors min-h-[460px] shadow-[3px_3px_0_#0f172a] ${
        isOver ? 'bg-sky-100/80' : 'bg-white/70'
      }`}
    >
      <div className="p-3 border-b-2 border-slate-900 bg-white rounded-t-[10px]">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full border border-slate-900 shrink-0 ${stageDotColor[stage]}`} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-display font-bold text-slate-900 truncate">{stage}</span>
                <span
                  className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[11px] font-bold border tabular-nums ${stageHeaderBadgeColor[stage]}`}
                >
                  {deals.length}
                </span>
              </div>
              <div className="text-[10px] font-medium text-slate-500 leading-none mt-0.5">
                {stageSubtitles[stage]}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onQuickAdd(stage)}
            aria-label={`Add deal to ${stage}`}
            title={`Add deal to ${stage}`}
            className="p-1 rounded text-slate-400 hover:text-[#209dd7] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
          <span className="font-medium text-slate-700">{formatCurrency(totalValue)}</span>
          <span>Exp {formatCurrency(expectedValue)}</span>
        </div>

        <div className="mt-1.5 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#209dd7] transition-all duration-300"
            style={{ width: `${ratioPct}%` }}
          />
        </div>
      </div>

      <div className="p-2.5 space-y-2.5 flex-1">
        {deals.length === 0 ? (
          <div
            className={`h-24 rounded-md border border-dashed flex items-center justify-center text-xs transition-colors ${
              isOver
                ? 'border-[#209dd7] text-[#209dd7] bg-white/70'
                : 'border-slate-300 text-slate-400'
            }`}
          >
            {isOver ? `Drop into ${stage}` : 'No deals'}
          </div>
        ) : (
          deals.map((deal) => <DraggableDealCard key={deal.id} deal={deal} />)
        )}
      </div>
    </div>
  );
}

export function PipelinePage() {
  const { showToast } = useToast();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);
  const [search, setSearch] = useState('');
  const [orgFilter, setOrgFilter] = useState('');
  const [minValue, setMinValue] = useState('');
  const [closeWindow, setCloseWindow] = useState<CloseWindowFilter>('all');
  const [initialLoading, setInitialLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<DealInput>({
    name: '',
    stage: 'New',
    value: 25000,
    probability: 20,
    close_date: '',
  });
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor)
  );

  const loadData = useCallback(async () => {
    try {
      const [dealsData, orgsData, contactsData] = await Promise.all([
        api.listDeals(),
        api.listOrganizations(),
        api.listContacts(),
      ]);
      setDeals(dealsData);
      setOrganizations(orgsData);
      setContacts(contactsData);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useCrmDataSync(loadData);

  const visibleDeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minNum = minValue ? Number(minValue) : null;
    const today = todayIsoDate(0);
    const in30 = todayIsoDate(30);
    const thisMonth = today.slice(0, 7);

    return deals.filter((d) => {
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !(d.organization_name ?? '').toLowerCase().includes(q) &&
        !(d.contact_name ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (orgFilter && d.organization_id !== Number(orgFilter)) return false;
      if (minNum !== null && !Number.isNaN(minNum) && d.value < minNum) return false;
      if (closeWindow === 'overdue' && (!d.close_date || d.close_date >= today)) return false;
      if (
        closeWindow === 'next_30' &&
        (!d.close_date || d.close_date < today || d.close_date > in30)
      ) {
        return false;
      }
      if (closeWindow === 'this_month' && !d.close_date.startsWith(thisMonth)) return false;
      return true;
    });
  }, [deals, search, orgFilter, minValue, closeWindow]);

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (orgFilter) {
      const orgName =
        organizations.find((o) => o.id === Number(orgFilter))?.name ?? 'Selected';
      chips.push({
        key: 'org',
        label: `Organization: ${orgName}`,
        onRemove: () => setOrgFilter(''),
      });
    }
    if (minValue) {
      chips.push({
        key: 'minValue',
        label: `Min Value: ${formatCurrency(Number(minValue))}`,
        onRemove: () => setMinValue(''),
      });
    }
    if (closeWindow !== 'all') {
      const labels: Record<Exclude<CloseWindowFilter, 'all'>, string> = {
        overdue: 'Close: Overdue',
        next_30: 'Close: Next 30 days',
        this_month: 'Close: This month',
      };
      chips.push({
        key: 'closeWindow',
        label: labels[closeWindow],
        onRemove: () => setCloseWindow('all'),
      });
    }
    return chips;
  }, [orgFilter, minValue, closeWindow, organizations]);

  function clearAllFilters() {
    setSearch('');
    setOrgFilter('');
    setMinValue('');
    setCloseWindow('all');
  }

  const dealsByStage = useMemo(() => {
    const map = new Map<DealStage, Deal[]>();
    for (const stage of DEAL_STAGES) {
      map.set(stage, []);
    }
    for (const deal of visibleDeals) {
      map.get(deal.stage)?.push(deal);
    }
    return map;
  }, [visibleDeals]);

  function openModalForStage(stage: DealStage) {
    setForm({
      name: '',
      organization_id: null,
      contact_id: null,
      stage,
      value: 25000,
      probability: defaultProbabilities[stage],
      close_date: '',
    });
    setModalOpen(true);
  }

  function handleDragStart(event: DragStartEvent) {
    const deal = event.active.data.current?.deal as Deal | undefined;
    if (deal) setActiveDeal(deal);
  }

  async function moveDealToStage(deal: Deal, targetStage: DealStage) {
    if (deal.stage === targetStage) return;

    const nextProb =
      targetStage === 'Won' ? 100 : targetStage === 'Lost' ? 0 : deal.probability;

    // Optimistic update
    setDeals((prev) =>
      prev.map((d) =>
        d.id === deal.id ? { ...d, stage: targetStage, probability: nextProb } : d
      )
    );

    try {
      const updated = await api.updateDeal(deal.id, { stage: targetStage });
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      if (targetStage === 'Won') {
        triggerConfetti('big');
        showToast(`Deal WON! "${deal.name}" closed!`);
      } else {
        showToast(`Moved "${deal.name}" to ${targetStage}`);
      }
    } catch (err) {
      showToast((err as Error).message, 'error');
      await loadData();
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over) return;

    const draggedDeal = active.data.current?.deal as Deal | undefined;
    const targetStage = over.id as DealStage;

    if (!draggedDeal || !DEAL_STAGES.includes(targetStage)) {
      return;
    }

    await moveDealToStage(draggedDeal, targetStage);
  }

  async function handleCreateDeal(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      await api.createDeal(form);
      setModalOpen(false);
      showToast(`Created "${form.name.trim()}"`);
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  const openDeals = visibleDeals.filter((d) => d.stage !== 'Won' && d.stage !== 'Lost');
  const totalOpenValue = openDeals.reduce((sum, d) => sum + d.value, 0);
  const totalExpectedValue = Math.round(
    openDeals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-slate-900">Pipeline</h1>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            Drag deal cards across stages like you mean it. Open pipeline:{' '}
            <span className="font-bold text-slate-900">{formatCurrency(totalOpenValue)}</span>{' '}
            ({formatCurrency(totalExpectedValue)} weighted).
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModalForStage('New')}
          className="quirky-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Deal</span>
        </button>
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter pipeline by deal, organization, or contact..."
        activeFilters={activeFilters}
        onClearAll={clearAllFilters}
        summaryText={`${visibleDeals.length} shown`}
        advancedFilters={
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Organization
              </label>
              <select
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="">All organizations</option>
                {organizations.map((org) => (
                  <option key={org.id} value={String(org.id)}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Minimum Value (USD)
              </label>
              <input
                type="number"
                min={0}
                step={5000}
                value={minValue}
                onChange={(e) => setMinValue(e.target.value)}
                placeholder="e.g. 25000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Close Window
              </label>
              <select
                value={closeWindow}
                onChange={(e) => setCloseWindow(e.target.value as CloseWindowFilter)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="all">Any close date</option>
                <option value="overdue">Overdue</option>
                <option value="next_30">Next 30 days</option>
                <option value="this_month">This month</option>
              </select>
            </div>
          </div>
        }
      />

      {initialLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {DEAL_STAGES.map((st) => (
            <div
              key={st}
              className="h-[460px] rounded-lg border border-slate-200 bg-slate-100/60 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pipelineCollisionDetection}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-stretch">
            {DEAL_STAGES.map((stage) => (
              <StageColumn
                key={stage}
                stage={stage}
                deals={dealsByStage.get(stage) ?? []}
                onQuickAdd={openModalForStage}
              />
            ))}
          </div>

          <DragOverlay>
            {activeDeal ? <DealCardContent deal={activeDeal} isOverlay /> : null}
          </DragOverlay>
        </DndContext>
      )}

      <Modal open={modalOpen} title="Add Deal" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreateDeal} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Deal Name</label>
            <input
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Stage</label>
              <select
                value={form.stage ?? 'New'}
                onChange={(e) => {
                  const stage = e.target.value as DealStage;
                  setForm({ ...form, stage, probability: defaultProbabilities[stage] });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                {DEAL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Value (USD)</label>
              <input
                type="number"
                min={0}
                step={100}
                value={form.value ?? 0}
                onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Probability (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.probability ?? 20}
                onChange={(e) => setForm({ ...form, probability: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Close Date</label>
              <input
                type="date"
                value={form.close_date ?? ''}
                onChange={(e) => setForm({ ...form, close_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Organization</label>
              <select
                value={form.organization_id ?? ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    organization_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                <option value="">None</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Primary Contact
              </label>
              <select
                value={form.contact_id ?? ''}
                onChange={(e) => {
                  const nextContactId = e.target.value ? Number(e.target.value) : null;
                  const matched = contacts.find((c) => c.id === nextContactId);
                  setForm({
                    ...form,
                    contact_id: nextContactId,
                    organization_id:
                      form.organization_id ?? matched?.organization_id ?? null,
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                <option value="">None</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#209dd7] rounded-md hover:bg-[#1882b4] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Create Deal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
