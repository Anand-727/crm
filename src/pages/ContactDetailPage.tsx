import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Copy,
  Mail,
  Pencil,
  Phone,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import {
  DEAL_STAGES,
  type ContactDetail,
  type ContactInput,
  type ContactStatus,
  type DealInput,
  type DealStage,
  type Organization,
} from '@shared/types';
import { api } from '../api/client';
import { ContactStatusBadge, DealStageBadge } from '../components/Badges';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useCrmDataSync } from '../utils/useCrmDataSync';
import { formatCurrency, formatDate } from '../utils/format';

export function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<ContactInput>({ name: '' });
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [addDealOpen, setAddDealOpen] = useState(false);
  const [dealForm, setDealForm] = useState<DealInput>({
    name: '',
    stage: 'New',
    value: 25000,
    probability: 20,
    close_date: '',
  });

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.getContact(Number(id));
      setContact(data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setInitialLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    void api.listOrganizations().then(setOrganizations);
  }, [load]);

  useCrmDataSync(load);

  function openEdit() {
    if (!contact) return;
    setForm({
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      job_title: contact.job_title,
      organization_id: contact.organization_id,
      status: contact.status,
    });
    setEditOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!contact) return;
    setSaving(true);
    try {
      await api.updateContact(contact.id, form);
      setEditOpen(false);
      showToast('Contact updated');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(status: ContactStatus) {
    if (!contact || contact.status === status) return;
    await api.updateContact(contact.id, { status });
    showToast(`Status updated to ${status}`);
    await load();
  }

  async function handleCreateDeal(e: FormEvent) {
    e.preventDefault();
    if (!contact || !dealForm.name.trim()) return;
    setSaving(true);
    try {
      await api.createDeal({
        ...dealForm,
        contact_id: contact.id,
        organization_id: contact.organization_id,
      });
      setAddDealOpen(false);
      setDealForm({ name: '', stage: 'New', value: 25000, probability: 20, close_date: '' });
      showToast('Deal created');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!contact) return;
    setDeleting(true);
    try {
      await api.deleteContact(contact.id);
      showToast(`Deleted "${contact.name}"`);
      navigate('/contacts');
    } finally {
      setDeleting(false);
    }
  }

  if (initialLoading) {
    return <div className="text-sm text-slate-500 py-8">Loading contact...</div>;
  }

  if (error || !contact) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <p className="text-sm text-rose-600">{error ?? 'Contact not found.'}</p>
        <Link
          to="/contacts"
          className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#209dd7] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Contacts</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/contacts"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Contacts</span>
        </Link>
      </div>

      <div className="quirky-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-sky-100 border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] text-[#1882b4] flex items-center justify-center shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold text-slate-900">{contact.name}</h1>
                <ContactStatusBadge status={contact.status} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {contact.job_title || 'No job title'}
                {contact.organization && (
                  <>
                    {' · '}
                    <Link
                      to={`/organizations/${contact.organization.id}`}
                      className="inline-flex items-center gap-1 text-[#209dd7] hover:underline font-medium"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>{contact.organization.name}</span>
                    </Link>
                  </>
                )}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-5 text-sm text-slate-600">
                {contact.email && (
                  <div className="inline-flex items-center gap-1.5">
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex items-center gap-1.5 hover:text-[#209dd7]"
                    >
                      <Mail className="w-4 h-4 text-slate-400" />
                      <span>{contact.email}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(contact.email ?? '');
                        showToast('Copied email to clipboard');
                      }}
                      title="Copy email"
                      aria-label="Copy email"
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-800 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {contact.phone && (
                  <div className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-slate-400" />
                      <span>{contact.phone}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(contact.phone ?? '');
                        showToast('Copied phone to clipboard');
                      }}
                      title="Copy phone"
                      aria-label="Copy phone"
                      className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-800 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openEdit}
              className="quirky-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-rose-700 bg-rose-50 border-2 border-slate-900 rounded-lg shadow-[2px_2px_0_#0f172a] hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
            Status:
          </span>
          {(['lead', 'qualified', 'customer'] as ContactStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => handleStatusChange(st)}
              className={`px-3 py-1 rounded-md text-xs font-medium capitalize border transition-colors cursor-pointer ${
                contact.status === st
                  ? 'bg-[#209dd7] text-white border-[#209dd7]'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ActivityTimeline
            activities={contact.activities}
            contactId={contact.id}
            onChanged={load}
          />
        </div>

        <div className="space-y-6">
          <div className="quirky-card p-5">
            <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-[#209dd7]" />
              <span>Organization</span>
            </h2>
            {contact.organization ? (
              <Link
                to={`/organizations/${contact.organization.id}`}
                className="block p-3 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <div className="text-sm font-medium text-slate-900">
                  {contact.organization.name}
                </div>
                {contact.organization.industry && (
                  <div className="text-xs text-slate-500 mt-0.5">
                    {contact.organization.industry}
                  </div>
                )}
              </Link>
            ) : (
              <p className="text-sm text-slate-500">No organization assigned.</p>
            )}
          </div>

          <div className="quirky-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#753991]" />
                <span>Deals ({contact.deals.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => setAddDealOpen(true)}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#209dd7] bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Deal</span>
              </button>
            </div>
            {contact.deals.length === 0 ? (
              <p className="text-sm text-slate-500">No deals for this contact.</p>
            ) : (
              <div className="space-y-2.5">
                {contact.deals.map((deal) => (
                  <Link
                    key={deal.id}
                    to={`/deals/${deal.id}`}
                    className="block p-3 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {deal.name}
                      </span>
                      <DealStageBadge stage={deal.stage} />
                    </div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {formatCurrency(deal.value)} · Close {formatDate(deal.close_date)}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={editOpen} title="Edit Contact" onClose={() => setEditOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
              <input
                type="text"
                required
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone ?? ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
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
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#209dd7] rounded-md hover:bg-[#1882b4] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addDealOpen}
        title={`New Deal with ${contact.name}`}
        onClose={() => setAddDealOpen(false)}
      >
        <form onSubmit={handleCreateDeal} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Deal Name</label>
            <input
              type="text"
              required
              autoFocus
              value={dealForm.name}
              onChange={(e) => setDealForm({ ...dealForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Stage</label>
              <select
                value={dealForm.stage ?? 'New'}
                onChange={(e) => setDealForm({ ...dealForm, stage: e.target.value as DealStage })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                value={dealForm.value ?? 0}
                onChange={(e) => setDealForm({ ...dealForm, value: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Close Date</label>
            <input
              type="date"
              value={dealForm.close_date ?? ''}
              onChange={(e) => setDealForm({ ...dealForm, close_date: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddDealOpen(false)}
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

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Contact"
        message={`Are you sure you want to delete "${contact.name}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
