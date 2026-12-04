import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  DollarSign,
  FileDown,
  Pencil,
  Percent,
  Trash2,
  User,
} from 'lucide-react';
import {
  DEAL_STAGES,
  type Contact,
  type DealDetail,
  type DealInput,
  type DealStage,
  type Organization,
} from '@shared/types';
import { api } from '../api/client';
import { DealStageBadge } from '../components/Badges';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { triggerConfetti } from '../components/ConfettiBurst';
import { useCrmDataSync } from '../utils/useCrmDataSync';
import { formatCurrency, formatDate } from '../utils/format';
import { exportDealPdf } from '../utils/pdfExport';

export function DealDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [deal, setDeal] = useState<DealDetail | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<DealInput>({ name: '' });
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.getDeal(Number(id));
      setDeal(data);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setInitialLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
    void Promise.all([api.listOrganizations(), api.listContacts()]).then(([orgs, ctc]) => {
      setOrganizations(orgs);
      setContacts(ctc);
    });
  }, [load]);

  useCrmDataSync(load);

  function openEdit() {
    if (!deal) return;
    setForm({
      name: deal.name,
      organization_id: deal.organization_id,
      contact_id: deal.contact_id,
      stage: deal.stage,
      value: deal.value,
      probability: deal.probability,
      close_date: deal.close_date,
    });
    setEditOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!deal) return;
    setSaving(true);
    try {
      await api.updateDeal(deal.id, form);
      setEditOpen(false);
      showToast('Deal updated');
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleStageChange(stage: DealStage) {
    if (!deal || deal.stage === stage) return;
    const nextProb = stage === 'Won' ? 100 : stage === 'Lost' ? 0 : deal.probability;
    setDeal({ ...deal, stage, probability: nextProb });
    try {
      await api.updateDeal(deal.id, { stage });
      if (stage === 'Won') {
        triggerConfetti('big');
        showToast(`Deal WON! "${deal.name}" closed!`);
      } else {
        showToast(`Stage changed to ${stage}`);
      }
      await load();
    } catch (err) {
      showToast((err as Error).message, 'error');
      await load();
    }
  }

  async function handleDelete() {
    if (!deal) return;
    setDeleting(true);
    try {
      await api.deleteDeal(deal.id);
      showToast(`Deleted "${deal.name}"`);
      navigate('/deals');
    } finally {
      setDeleting(false);
    }
  }

  if (initialLoading) {
    return <div className="text-sm text-slate-500 py-8">Loading deal...</div>;
  }

  if (error || !deal) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <p className="text-sm text-rose-600">{error ?? 'Deal not found.'}</p>
        <Link
          to="/deals"
          className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#209dd7] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Deals</span>
        </Link>
      </div>
    );
  }

  const expectedValue = Math.round(deal.value * (deal.probability / 100));

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/deals"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Deals</span>
        </Link>
      </div>

      <div className="quirky-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white border-2 border-slate-900 shadow-[2px_2px_0_#0f172a] text-[#753991] flex items-center justify-center shrink-0">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold text-slate-900">{deal.name}</h1>
                <DealStageBadge stage={deal.stage} />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-5 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 tabular-nums">
                  <DollarSign className="w-4 h-4 text-[#209dd7]" />
                  <span>{formatCurrency(deal.value)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Percent className="w-4 h-4 text-[#ecad0a]" />
                  <span>
                    {deal.probability}% probability ({formatCurrency(expectedValue)} expected)
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span>Close {formatDate(deal.close_date)}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportDealPdf(deal);
                showToast('Deal PDF downloaded');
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

        <div className="mt-5 pt-4 border-t border-slate-200">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
            Pipeline Stage
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEAL_STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => handleStageChange(stage)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  deal.stage === stage
                    ? 'bg-[#209dd7] text-white border-[#209dd7]'
                    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {stage}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ActivityTimeline
            activities={deal.activities}
            dealId={deal.id}
            contactId={deal.contact_id}
            onChanged={load}
          />
        </div>

        <div className="space-y-6">
          <div className="quirky-card p-5">
            <h2 className="text-base font-semibold text-slate-900 inline-flex items-center gap-2 mb-3">
              <Building2 className="w-4 h-4 text-[#209dd7]" />
              <span>Organization</span>
            </h2>
            {deal.organization ? (
              <Link
                to={`/organizations/${deal.organization.id}`}
                className="block p-3 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <div className="text-sm font-medium text-slate-900">{deal.organization.name}</div>
                {deal.organization.industry && (
                  <div className="text-xs text-slate-500 mt-0.5">{deal.organization.industry}</div>
                )}
              </Link>
            ) : (
              <p className="text-sm text-slate-500">No organization assigned.</p>
            )}
          </div>

          <div className="quirky-card p-5">
            <h2 className="text-base font-display font-bold text-slate-900 inline-flex items-center gap-2 mb-3">
              <User className="w-4 h-4 text-[#209dd7]" />
              <span>Primary Contact</span>
            </h2>
            {deal.contact ? (
              <Link
                to={`/contacts/${deal.contact.id}`}
                className="block p-3 rounded-md border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <div className="text-sm font-medium text-slate-900">{deal.contact.name}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {deal.contact.job_title || deal.contact.email || 'View contact'}
                </div>
              </Link>
            ) : (
              <p className="text-sm text-slate-500">No primary contact assigned.</p>
            )}
          </div>
        </div>
      </div>

      <Modal open={editOpen} title="Edit Deal" onClose={() => setEditOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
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
                onChange={(e) => setForm({ ...form, stage: e.target.value as DealStage })}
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
                onChange={(e) =>
                  setForm({
                    ...form,
                    contact_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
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

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Deal"
        message={`Are you sure you want to delete "${deal.name}"?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
