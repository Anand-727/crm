import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  ExternalLink,
  FileDown,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DEAL_STAGES,
  type ContactInput,
  type ContactStatus,
  type DealInput,
  type DealStage,
  type OrganizationDetail,
  type OrganizationInput,
} from '@shared/types';
import { api } from '../api/client';
import { ContactStatusBadge, DealStageBadge } from '../components/Badges';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useCrmDataSync } from '../utils/useCrmDataSync';
import { formatCurrency, formatDate } from '../utils/format';
import { exportOrganizationPdf } from '../utils/pdfExport';

export function OrganizationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [org, setOrg] = useState<OrganizationDetail | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<OrganizationInput>({ name: '' });
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Quick-add Contact
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [contactForm, setContactForm] = useState<ContactInput>({
    name: '',
    email: '',
    phone: '',
    job_title: '',
    status: 'lead',
  });

  // Quick-add Deal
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
      const data = await api.getOrganization(Number(id));
      setOrg(data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setInitialLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useCrmDataSync(load);

  function openEdit() {
    if (!org) return;
    setForm({
      name: org.name,
      website: org.website,
      industry: org.industry,
      notes: org.notes,
    });
    setEditOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!org) return;
    setSaving(true);
    try {
      await api.updateOrganization(org.id, form);
      setEditOpen(false);
      showToast('Organization updated');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!org) return;
    setDeleting(true);
    try {
      await api.deleteOrganization(org.id);
      showToast(`Deleted "${org.name}"`);
      navigate('/organizations');
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateContact(e: FormEvent) {
    e.preventDefault();
    if (!org || !contactForm.name.trim()) return;
    setSaving(true);
    try {
      await api.createContact({ ...contactForm, organization_id: org.id });
      setAddContactOpen(false);
      setContactForm({ name: '', email: '', phone: '', job_title: '', status: 'lead' });
      showToast('Contact added to organization');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateDeal(e: FormEvent) {
    e.preventDefault();
    if (!org || !dealForm.name.trim()) return;
    setSaving(true);
    try {
      await api.createDeal({ ...dealForm, organization_id: org.id });
      setAddDealOpen(false);
      setDealForm({ name: '', stage: 'New', value: 25000, probability: 20, close_date: '' });
      showToast('Deal added to organization');
      await load();
    } finally {
      setSaving(false);
    }
  }

  if (initialLoading) {
    return <div className="text-sm text-slate-500 py-8">Loading organization...</div>;
  }

  if (error || !org) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <p className="text-sm text-rose-600">{error ?? 'Organization not found.'}</p>
        <Link
          to="/organizations"
          className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#209dd7] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Organizations</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/organizations"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Organizations</span>
        </Link>
      </div>

      <div className="quirky-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#ecad0a]/25 border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] text-slate-900 flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">{org.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                {org.industry && <span>{org.industry}</span>}
                {org.website && (
                  <a
                    href={org.website.startsWith('http') ? org.website : `https://${org.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#209dd7] hover:underline"
                  >
                    <span>{org.website.replace(/^https?:\/\//, '')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportOrganizationPdf(org);
                showToast('Organization PDF downloaded');
              }}
              className="quirky-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-[#209dd7]" />
              <span>PDF</span>
            </button>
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

        {org.notes && (
          <div className="mt-5 pt-4 border-t border-slate-200">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">Notes</h2>
            <p className="mt-1.5 text-sm text-slate-700 whitespace-pre-line">{org.notes}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="quirky-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-[#209dd7]" />
              <span>Contacts ({org.contacts.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => setAddContactOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#209dd7] bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Contact</span>
            </button>
          </div>
          {org.contacts.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No contacts linked yet.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {org.contacts.map((contact) => (
                <Link
                  key={contact.id}
                  to={`/contacts/${contact.id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {contact.name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {contact.job_title || contact.email || 'No title'}
                    </div>
                  </div>
                  <ContactStatusBadge status={contact.status} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="quirky-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#753991]" />
              <span>Deals ({org.deals.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => setAddDealOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#209dd7] bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Deal</span>
            </button>
          </div>
          {org.deals.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">No deals linked yet.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {org.deals.map((deal) => (
                <Link
                  key={deal.id}
                  to={`/deals/${deal.id}`}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 -mx-2 px-2 rounded transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{deal.name}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {formatCurrency(deal.value)} · Close {formatDate(deal.close_date)}
                    </div>
                  </div>
                  <DealStageBadge stage={deal.stage} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={editOpen} title="Edit Organization" onClose={() => setEditOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Industry</label>
              <input
                type="text"
                value={form.industry ?? ''}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Website</label>
              <input
                type="text"
                value={form.website ?? ''}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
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
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
            />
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
        open={addContactOpen}
        title={`Add Contact at ${org.name}`}
        onClose={() => setAddContactOpen(false)}
      >
        <form onSubmit={handleCreateContact} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
              <input
                type="text"
                required
                autoFocus
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#209dd7]/30 focus:border-[#209dd7]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                value={contactForm.status ?? 'lead'}
                onChange={(e) =>
                  setContactForm({ ...contactForm, status: e.target.value as ContactStatus })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                value={contactForm.email ?? ''}
                onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Job Title</label>
              <input
                type="text"
                value={contactForm.job_title ?? ''}
                onChange={(e) => setContactForm({ ...contactForm, job_title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddContactOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#209dd7] rounded-md hover:bg-[#1882b4] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Add Contact'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addDealOpen}
        title={`Add Deal for ${org.name}`}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Primary Contact
              </label>
              <select
                value={dealForm.contact_id ?? ''}
                onChange={(e) =>
                  setDealForm({
                    ...dealForm,
                    contact_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="">None</option>
                {org.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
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
              {saving ? 'Saving...' : 'Add Deal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Organization"
        message={`Delete "${org.name}"? Contacts and deals will be unlinked.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
