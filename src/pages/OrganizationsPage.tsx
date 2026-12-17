import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Building2, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Organization, OrganizationInput } from '@shared/types';
import { api } from '../api/client';
import { DataTable } from '../components/DataTable';
import { FilterBar, type ActiveFilterChip } from '../components/FilterBar';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useCrmDataSync } from '../utils/useCrmDataSync';

type OrgRelationFilter = 'all' | 'has_contacts' | 'has_deals' | 'no_deals';

const emptyForm: OrganizationInput = {
  name: '',
  website: '',
  industry: '',
  notes: '',
};

export function OrganizationsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [relationFilter, setRelationFilter] = useState<OrgRelationFilter>('all');
  const [initialLoading, setInitialLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [form, setForm] = useState<OrganizationInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadOrganizations = useCallback(async (searchTerm: string) => {
    try {
      const data = await api.listOrganizations(searchTerm);
      setOrganizations(data);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOrganizations(search);
    }, 120);
    return () => clearTimeout(timer);
  }, [search, loadOrganizations]);

  const refresh = useCallback(() => void loadOrganizations(search), [loadOrganizations, search]);
  useCrmDataSync(refresh);

  const industries = useMemo(() => {
    const set = new Set<string>();
    for (const org of organizations) {
      if (org.industry.trim()) set.add(org.industry.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [organizations]);

  const filteredOrganizations = useMemo(() => {
    return organizations.filter((org) => {
      if (industryFilter && org.industry.trim() !== industryFilter) return false;
      if (relationFilter === 'has_contacts' && (org.contact_count ?? 0) === 0) return false;
      if (relationFilter === 'has_deals' && (org.deal_count ?? 0) === 0) return false;
      if (relationFilter === 'no_deals' && (org.deal_count ?? 0) > 0) return false;
      return true;
    });
  }, [organizations, industryFilter, relationFilter]);

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (industryFilter) {
      chips.push({
        key: 'industry',
        label: `Industry: ${industryFilter}`,
        onRemove: () => setIndustryFilter(''),
      });
    }
    if (relationFilter !== 'all') {
      const labels: Record<Exclude<OrgRelationFilter, 'all'>, string> = {
        has_contacts: 'Has contacts',
        has_deals: 'Has deals',
        no_deals: 'No deals yet',
      };
      chips.push({
        key: 'relation',
        label: labels[relationFilter],
        onRemove: () => setRelationFilter('all'),
      });
    }
    return chips;
  }, [industryFilter, relationFilter]);

  function clearAllFilters() {
    setSearch('');
    setIndustryFilter('');
    setRelationFilter('all');
  }

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(org: Organization) {
    setEditing(org);
    setForm({
      name: org.name,
      website: org.website,
      industry: org.industry,
      notes: org.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Organization name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateOrganization(editing.id, form);
        showToast(`Updated "${form.name.trim()}"`);
      } else {
        await api.createOrganization(form);
        showToast(`Added "${form.name.trim()}"`);
      }
      setModalOpen(false);
      await loadOrganizations(search);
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
      await api.deleteOrganization(deleting.id);
      showToast(`Deleted "${deleting.name}"`);
      setDeleting(null);
      await loadOrganizations(search);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns = useMemo<ColumnDef<Organization, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Organization',
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5 font-medium text-slate-900">
            <div className="w-8 h-8 rounded-lg bg-[#ecad0a]/25 border-2 border-slate-900 text-slate-900 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <span className="group-hover:text-[#209dd7] transition-colors">
              {row.original.name}
            </span>
          </div>
        ),
      },
      {
        accessorKey: 'industry',
        header: 'Industry',
        cell: ({ row }) => row.original.industry || <span className="text-slate-400">—</span>,
      },
      {
        accessorKey: 'website',
        header: 'Website',
        cell: ({ row }) =>
          row.original.website ? (
            <a
              href={
                row.original.website.startsWith('http')
                  ? row.original.website
                  : `https://${row.original.website}`
              }
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[#209dd7] hover:underline"
            >
              <span>{row.original.website.replace(/^https?:\/\//, '')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <span className="text-slate-400">—</span>
          ),
      },
      {
        accessorKey: 'contact_count',
        header: 'Contacts',
        cell: ({ row }) => (
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-xs font-medium text-slate-700 tabular-nums">
            {row.original.contact_count ?? 0}
          </span>
        ),
      },
      {
        accessorKey: 'deal_count',
        header: 'Deals',
        cell: ({ row }) => (
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-xs font-medium text-slate-700 tabular-nums">
            {row.original.deal_count ?? 0}
          </span>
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
          <h1 className="text-3xl font-display font-bold tracking-tight text-slate-900">
            Organizations
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            The companies on your radar — who they are and what&apos;s cooking.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="quirky-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Organization</span>
        </button>
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search organizations by name, industry, or website..."
        activeFilters={activeFilters}
        onClearAll={clearAllFilters}
        summaryText={`${filteredOrganizations.length} ${
          filteredOrganizations.length === 1 ? 'organization' : 'organizations'
        }`}
        advancedFilters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Industry
              </label>
              <select
                value={industryFilter}
                onChange={(e) => setIndustryFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                <option value="">All industries</option>
                {industries.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Activity
              </label>
              <select
                value={relationFilter}
                onChange={(e) => setRelationFilter(e.target.value as OrgRelationFilter)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                <option value="all">All organizations</option>
                <option value="has_contacts">Has contacts</option>
                <option value="has_deals">Has deals</option>
                <option value="no_deals">No deals yet</option>
              </select>
            </div>
          </div>
        }
      />

      <DataTable
        data={filteredOrganizations}
        columns={columns}
        loading={initialLoading}
        onRowClick={(org) => navigate(`/organizations/${org.id}`)}
        emptyMessage="No organizations match your filters."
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
        title={editing ? 'Edit Organization' : 'Add Organization'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Acme Cloud Systems"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Industry</label>
              <input
                type="text"
                value={form.industry ?? ''}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                placeholder="Cloud Infrastructure"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Website</label>
              <input
                type="text"
                value={form.website ?? ''}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://example.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
            <textarea
              rows={3}
              value={form.notes ?? ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Key context, account goals, or background..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
            />
          </div>

          {form.name.trim() &&
            organizations.some(
              (o) =>
                o.id !== editing?.id &&
                o.name.trim().toLowerCase() === form.name.trim().toLowerCase()
            ) && (
              <p className="text-xs font-semibold text-amber-800 bg-[#ecad0a]/20 border border-[#ecad0a] rounded-md px-3 py-2">
                An organization with this name already exists.
              </p>
            )}

          {formError && <p className="text-xs text-rose-600">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#209dd7] rounded-md hover:bg-[#1882b4] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Organization'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Organization"
        message={`Are you sure you want to delete "${deleting?.name}"? Associated contacts and deals will remain but no longer link to this organization.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
