import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Briefcase, FileDown, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  DEAL_STAGES,
  type Contact,
  type Deal,
  type DealInput,
  type DealStage,
  type Organization,
} from '@shared/types';
import { api } from '../api/client';
import { DataTable } from '../components/DataTable';
import { FilterBar, type ActiveFilterChip } from '../components/FilterBar';
import { DealStageBadge } from '../components/Badges';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useCrmDataSync } from '../utils/useCrmDataSync';
import { formatCurrency, formatDate, todayIsoDate } from '../utils/format';
import { exportDealsPdf } from '../utils/pdfExport';

type CloseWindow = 'all' | 'overdue' | 'next_30' | 'this_month' | 'custom';

const defaultProbabilities: Record<DealStage, number> = {
  New: 20,
  Qualified: 40,
  Proposal: 60,
  Negotiation: 80,
  Won: 100,
  Lost: 0,
};

const emptyForm: DealInput = {
  name: '',
  organization_id: null,
  contact_id: null,
  stage: 'New',
  value: 25000,
  probability: 20,
  close_date: '',
};

export function DealsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');
  const [selectedStages, setSelectedStages] = useState<DealStage[]>([]);
  const [orgFilter, setOrgFilter] = useState('');
  const [contactFilter, setContactFilter] = useState('');
  const [minValue, setMinValue] = useState('');
  const [maxValue, setMaxValue] = useState('');
  const [minProb, setMinProb] = useState('');
  const [closeWindow, setCloseWindow] = useState<CloseWindow>('all');
  const [closeFrom, setCloseFrom] = useState('');
  const [closeTo, setCloseTo] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [form, setForm] = useState<DealInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Deal | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadDeals = useCallback(async (searchTerm: string) => {
    try {
      const data = await api.listDeals(searchTerm);
      setDeals(data);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([api.listOrganizations(), api.listContacts()]).then(([orgs, ctc]) => {
      setOrganizations(orgs);
      setContacts(ctc);
    });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDeals(search);
    }, 120);
    return () => clearTimeout(timer);
  }, [search, loadDeals]);

  const refresh = useCallback(() => void loadDeals(search), [loadDeals, search]);
  useCrmDataSync(refresh);

  function toggleStage(stage: DealStage) {
    setSelectedStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  }

  const filteredDeals = useMemo(() => {
    const minValNum = minValue ? Number(minValue) : null;
    const maxValNum = maxValue ? Number(maxValue) : null;
    const minProbNum = minProb ? Number(minProb) : null;
    const today = todayIsoDate(0);
    const in30 = todayIsoDate(30);
    const thisMonth = today.slice(0, 7);

    return deals.filter((d) => {
      if (selectedStages.length > 0 && !selectedStages.includes(d.stage)) return false;
      if (orgFilter && d.organization_id !== Number(orgFilter)) return false;
      if (contactFilter && d.contact_id !== Number(contactFilter)) return false;
      if (minValNum !== null && !Number.isNaN(minValNum) && d.value < minValNum) return false;
      if (maxValNum !== null && !Number.isNaN(maxValNum) && d.value > maxValNum) return false;
      if (minProbNum !== null && !Number.isNaN(minProbNum) && d.probability < minProbNum) {
        return false;
      }

      if (closeWindow === 'overdue' && (!d.close_date || d.close_date >= today)) return false;
      if (
        closeWindow === 'next_30' &&
        (!d.close_date || d.close_date < today || d.close_date > in30)
      ) {
        return false;
      }
      if (closeWindow === 'this_month' && !d.close_date.startsWith(thisMonth)) return false;
      if (closeWindow === 'custom') {
        if (closeFrom && (!d.close_date || d.close_date < closeFrom)) return false;
        if (closeTo && (!d.close_date || d.close_date > closeTo)) return false;
      }

      return true;
    });
  }, [
    deals,
    selectedStages,
    orgFilter,
    contactFilter,
    minValue,
    maxValue,
    minProb,
    closeWindow,
    closeFrom,
    closeTo,
  ]);

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    for (const st of selectedStages) {
      chips.push({
        key: `stage-${st}`,
        label: `Stage: ${st}`,
        onRemove: () => toggleStage(st),
      });
    }
    if (orgFilter) {
      const name = organizations.find((o) => o.id === Number(orgFilter))?.name ?? 'Selected';
      chips.push({
        key: 'org',
        label: `Organization: ${name}`,
        onRemove: () => setOrgFilter(''),
      });
    }
    if (contactFilter) {
      const name = contacts.find((c) => c.id === Number(contactFilter))?.name ?? 'Selected';
      chips.push({
        key: 'contact',
        label: `Contact: ${name}`,
        onRemove: () => setContactFilter(''),
      });
    }
    if (minValue) {
      chips.push({
        key: 'minValue',
        label: `Min: ${formatCurrency(Number(minValue))}`,
        onRemove: () => setMinValue(''),
      });
    }
    if (maxValue) {
      chips.push({
        key: 'maxValue',
        label: `Max: ${formatCurrency(Number(maxValue))}`,
        onRemove: () => setMaxValue(''),
      });
    }
    if (minProb) {
      chips.push({
        key: 'minProb',
        label: `Probability >= ${minProb}%`,
        onRemove: () => setMinProb(''),
      });
    }
    if (closeWindow !== 'all') {
      const label =
        closeWindow === 'overdue'
          ? 'Close: Overdue'
          : closeWindow === 'next_30'
            ? 'Close: Next 30 days'
            : closeWindow === 'this_month'
              ? 'Close: This month'
              : `Close: ${closeFrom || '...'} to ${closeTo || '...'}`;
      chips.push({
        key: 'closeWindow',
        label,
        onRemove: () => {
          setCloseWindow('all');
          setCloseFrom('');
          setCloseTo('');
        },
      });
    }
    return chips;
  }, [
    selectedStages,
    orgFilter,
    contactFilter,
    minValue,
    maxValue,
    minProb,
    closeWindow,
    closeFrom,
    closeTo,
    organizations,
    contacts,
  ]);

  function clearAllFilters() {
    setSearch('');
    setSelectedStages([]);
    setOrgFilter('');
    setContactFilter('');
    setMinValue('');
    setMaxValue('');
    setMinProb('');
    setCloseWindow('all');
    setCloseFrom('');
    setCloseTo('');
  }

  const totalValue = useMemo(
    () => filteredDeals.reduce((sum, d) => sum + d.value, 0),
    [filteredDeals]
  );
  const expectedValue = useMemo(
    () =>
      Math.round(filteredDeals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0)),
    [filteredDeals]
  );

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(deal: Deal) {
    setEditing(deal);
    setForm({
      name: deal.name,
      organization_id: deal.organization_id,
      contact_id: deal.contact_id,
      stage: deal.stage,
      value: deal.value,
      probability: deal.probability,
      close_date: deal.close_date,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Deal name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateDeal(editing.id, form);
        showToast(`Updated "${form.name.trim()}"`);
      } else {
        await api.createDeal(form);
        showToast(`Created "${form.name.trim()}"`);
      }
      setModalOpen(false);
      await loadDeals(search);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api.deleteDeal(deleting.id);
      showToast(`Deleted "${deleting.name}"`);
      setDeleting(null);
      await loadDeals(search);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns = useMemo<ColumnDef<Deal, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Deal',
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5 font-medium text-slate-900">
            <div className="w-8 h-8 rounded-lg bg-white border-2 border-slate-900 text-[#753991] flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
            <span className="group-hover:text-[#209dd7] transition-colors">
              {row.original.name}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'stage',
        header: 'Stage',
        cell: ({ row }) => <DealStageBadge stage={row.original.stage} />,
      },
      {
        accessorKey: 'value',
        header: 'Value',
        cell: ({ row }) => (
          <span className="font-semibold text-slate-900 tabular-nums">
            {formatCurrency(row.original.value)}
          </span>
        ),
      },
      {
        accessorKey: 'probability',
        header: 'Probability',
        cell: ({ row }) => (
          <span className="text-slate-600 tabular-nums">{row.original.probability}%</span>
        ),
      },
      {
        accessorKey: 'close_date',
        header: 'Close Date',
        cell: ({ row }) => (
          <span className="text-slate-600 whitespace-nowrap">
            {formatDate(row.original.close_date)}
          </span>
        ),
      },
      {
        accessorKey: 'organization_name',
        header: 'Organization',
        cell: ({ row }) =>
          row.original.organization_id && row.original.organization_name ? (
            <Link
              to={`/organizations/${row.original.organization_id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[#209dd7] hover:underline font-medium"
            >
              {row.original.organization_name}
            </Link>
          ) : (
            <span className="text-slate-400">—</span>
          ),
      },
      {
        accessorKey: 'contact_name',
        header: 'Primary Contact',
        cell: ({ row }) =>
          row.original.contact_id && row.original.contact_name ? (
            <Link
              to={`/contacts/${row.original.contact_id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[#209dd7] hover:underline"
            >
              {row.original.contact_name}
            </Link>
          ) : (
            <span className="text-slate-400">—</span>
          ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => (
          <div
            className="flex items-center justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label={`Edit ${row.original.name}`}
              onClick={() => openEditModal(row.original)}
              className="p-1.5 rounded-md text-slate-500 hover:text-[#209dd7] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => setDeleting(row.original)}
              className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ),
      },
    ],
    []
  );

  const hasFilters = Boolean(search || activeFilters.length > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-slate-900">Deals</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Every pitch in flight, dollar by dollar.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const label =
                activeFilters.length > 0
                  ? activeFilters.map((f) => f.label).join(' · ')
                  : search
                    ? `Search: "${search}"`
                    : 'All Deals';
              exportDealsPdf(filteredDeals, label);
              showToast('Deals PDF downloaded');
            }}
            className="quirky-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-[#209dd7]" />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="quirky-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Deal</span>
          </button>
        </div>
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search deals by name, stage, organization, or contact..."
        activeFilters={activeFilters}
        onClearAll={clearAllFilters}
        summaryText={
          <>
            {filteredDeals.length} {filteredDeals.length === 1 ? 'deal' : 'deals'} ·{' '}
            <span className="text-slate-800 font-semibold">{formatCurrency(totalValue)}</span>{' '}
            <span>({formatCurrency(expectedValue)} weighted)</span>
          </>
        }
        quickFilters={
          <div className="inline-flex flex-wrap items-center rounded-lg border-2 border-slate-900 bg-white shadow-[2px_2px_0_#0f172a] p-0.5">
            <button
              type="button"
              onClick={() => setSelectedStages([])}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                selectedStages.length === 0
                  ? 'bg-[#209dd7] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {DEAL_STAGES.map((st) => {
              const active = selectedStages.includes(st);
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => toggleStage(st)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#209dd7] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        }
        advancedFilters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                Primary Contact
              </label>
              <select
                value={contactFilter}
                onChange={(e) => setContactFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="">All contacts</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={String(contact.id)}>
                    {contact.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Value Range (USD)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={minValue}
                  onChange={(e) => setMinValue(e.target.value)}
                  placeholder="Min $"
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={maxValue}
                  onChange={(e) => setMaxValue(e.target.value)}
                  placeholder="Max $"
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Min Probability
              </label>
              <select
                value={minProb}
                onChange={(e) => setMinProb(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="">Any probability</option>
                <option value="25">25% or higher</option>
                <option value="50">50% or higher</option>
                <option value="75">75% or higher</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Close Date Window
              </label>
              <select
                value={closeWindow}
                onChange={(e) => setCloseWindow(e.target.value as CloseWindow)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="all">Any time</option>
                <option value="overdue">Overdue</option>
                <option value="next_30">Next 30 days</option>
                <option value="this_month">This month</option>
                <option value="custom">Custom range</option>
              </select>
            </div>

            {closeWindow === 'custom' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Custom Close Dates
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={closeFrom}
                    onChange={(e) => setCloseFrom(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  />
                  <input
                    type="date"
                    value={closeTo}
                    onChange={(e) => setCloseTo(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  />
                </div>
              </div>
            )}
          </div>
        }
      />

      <DataTable
        data={filteredDeals}
        columns={columns}
        loading={initialLoading}
        onRowClick={(deal) => navigate(`/deals/${deal.id}`)}
        emptyMessage="No deals match your filters."
        emptyAction={
          hasFilters ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-medium text-[#209dd7] hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          ) : undefined
        }
      />

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Deal' : 'Add Deal'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Deal Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Enterprise Observability Rollout"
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
                  setForm({
                    ...form,
                    stage,
                    probability: defaultProbabilities[stage],
                  });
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

          {formError && <p className="text-xs text-rose-600">{formError}</p>}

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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Deal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Deal"
        message={`Are you sure you want to delete "${deleting?.name}"?`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
