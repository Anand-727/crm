import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CONTACT_STATUSES,
  type Contact,
  type ContactInput,
  type ContactStatus,
  type Organization,
} from '@shared/types';
import { api } from '../api/client';
import { DataTable } from '../components/DataTable';
import { FilterBar, type ActiveFilterChip } from '../components/FilterBar';
import { ContactStatusBadge } from '../components/Badges';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useCrmDataSync } from '../utils/useCrmDataSync';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_STYLES = [
  'bg-sky-100 text-[#1882b4]',
  'bg-[#ecad0a]/30 text-slate-900',
  'bg-[#f4f1ea] text-[#753991]',
];

const emptyForm: ContactInput = {
  name: '',
  email: '',
  phone: '',
  job_title: '',
  organization_id: null,
  status: 'lead',
};

export function ContactsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ContactStatus | ''>('');
  const [orgFilter, setOrgFilter] = useState<string>(''); // '' | 'unassigned' | orgId
  const [initialLoading, setInitialLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [form, setForm] = useState<ContactInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Contact | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadContacts = useCallback(async (searchTerm: string, status: ContactStatus | '') => {
    try {
      const data = await api.listContacts({ search: searchTerm, status });
      setContacts(data);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void api.listOrganizations().then(setOrganizations);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadContacts(search, statusFilter);
    }, 120);
    return () => clearTimeout(timer);
  }, [search, statusFilter, loadContacts]);

  const refresh = useCallback(
    () => void loadContacts(search, statusFilter),
    [loadContacts, search, statusFilter]
  );
  useCrmDataSync(refresh);

  const filteredContacts = useMemo(() => {
    if (!orgFilter) return contacts;
    if (orgFilter === 'unassigned') {
      return contacts.filter((c) => c.organization_id === null);
    }
    const orgId = Number(orgFilter);
    return contacts.filter((c) => c.organization_id === orgId);
  }, [contacts, orgFilter]);

  const activeFilters = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (statusFilter) {
      chips.push({
        key: 'status',
        label: `Status: ${statusFilter}`,
        onRemove: () => setStatusFilter(''),
      });
    }
    if (orgFilter) {
      const orgName =
        orgFilter === 'unassigned'
          ? 'Unassigned'
          : organizations.find((o) => o.id === Number(orgFilter))?.name ?? 'Selected';
      chips.push({
        key: 'org',
        label: `Organization: ${orgName}`,
        onRemove: () => setOrgFilter(''),
      });
    }
    return chips;
  }, [statusFilter, orgFilter, organizations]);

  function clearAllFilters() {
    setSearch('');
    setStatusFilter('');
    setOrgFilter('');
  }

  function openCreateModal() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(contact: Contact) {
    setEditing(contact);
    setForm({
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      job_title: contact.job_title,
      organization_id: contact.organization_id,
      status: contact.status,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Contact name is required.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateContact(editing.id, form);
        showToast(`Updated "${form.name.trim()}"`);
      } else {
        await api.createContact(form);
        showToast(`Added "${form.name.trim()}"`);
      }
      setModalOpen(false);
      await loadContacts(search, statusFilter);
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
      await api.deleteContact(deleting.id);
      showToast(`Deleted "${deleting.name}"`);
      setDeleting(null);
      await loadContacts(search, statusFilter);
    } catch (err) {
      showToast((err as Error).message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  }

  const columns = useMemo<ColumnDef<Contact, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => {
          const styleClass = AVATAR_STYLES[row.original.id % AVATAR_STYLES.length];
          return (
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-full border-2 border-slate-900 flex items-center justify-center text-xs font-display font-bold shrink-0 ${styleClass}`}
              >
                {getInitials(row.original.name)}
              </div>
              <div>
                <div className="font-medium text-slate-900 group-hover:text-[#209dd7] transition-colors">
                  {row.original.name}
                </div>
                {row.original.job_title && (
                  <div className="text-xs text-slate-500">{row.original.job_title}</div>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) =>
          row.original.email ? (
            <div className="inline-flex items-center gap-1.5">
              <span className="text-slate-700">{row.original.email}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void navigator.clipboard.writeText(row.original.email ?? '');
                  showToast('Copied email to clipboard');
                }}
                title="Copy email"
                aria-label={`Copy ${row.original.name} email`}
                className="p-1 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-slate-400">—</span>
          ),
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        cell: ({ row }) =>
          row.original.phone ? (
            <div className="inline-flex items-center gap-1.5">
              <span>{row.original.phone}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void navigator.clipboard.writeText(row.original.phone ?? '');
                  showToast('Copied phone to clipboard');
                }}
                title="Copy phone"
                aria-label={`Copy ${row.original.name} phone`}
                className="p-1 rounded text-slate-400 hover:text-slate-800 hover:bg-slate-100 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="text-slate-400">—</span>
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
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <ContactStatusBadge status={row.original.status} />,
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
          <h1 className="text-3xl font-display font-bold tracking-tight text-slate-900">Contacts</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Actual humans behind the deals — leads, prospects, and customers.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="quirky-btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-bold rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Contact</span>
        </button>
      </div>

      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search contacts by name, email, or organization..."
        activeFilters={activeFilters}
        onClearAll={clearAllFilters}
        summaryText={`${filteredContacts.length} ${
          filteredContacts.length === 1 ? 'contact' : 'contacts'
        }`}
        quickFilters={
          <div className="inline-flex items-center rounded-lg border-2 border-slate-900 bg-white shadow-[2px_2px_0_#0f172a] p-0.5">
            <button
              type="button"
              onClick={() => setStatusFilter('')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                statusFilter === ''
                  ? 'bg-[#209dd7] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {CONTACT_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#209dd7] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
        advancedFilters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Organization
              </label>
              <select
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                <option value="">All organizations</option>
                <option value="unassigned">Unassigned</option>
                {organizations.map((org) => (
                  <option key={org.id} value={String(org.id)}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        }
      />

      <DataTable
        data={filteredContacts}
        columns={columns}
        loading={initialLoading}
        onRowClick={(contact) => navigate(`/contacts/${contact.id}`)}
        emptyMessage="No contacts match your filters."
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
        title={editing ? 'Edit Contact' : 'Add Contact'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                placeholder="Elena Rostova"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={form.status ?? 'lead'}
                onChange={(e) => setForm({ ...form, status: e.target.value as ContactStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              >
                <option value="lead">Lead</option>
                <option value="qualified">Qualified</option>
                <option value="customer">Customer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email ?? ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="elena@acmecloud.io"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone ?? ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="(415) 555-0142"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Job Title</label>
              <input
                type="text"
                value={form.job_title ?? ''}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                placeholder="VP of Engineering"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>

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
          </div>

          {form.email?.trim() &&
            contacts.some(
              (c) =>
                c.id !== editing?.id &&
                (c.email ?? '').trim().toLowerCase() === form.email!.trim().toLowerCase()
            ) && (
              <p className="text-xs font-semibold text-amber-800 bg-[#ecad0a]/20 border border-[#ecad0a] rounded-md px-3 py-2">
                A contact with this email already exists.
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Contact'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete Contact"
        message={`Are you sure you want to delete "${deleting?.name}"?`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
