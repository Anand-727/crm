import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Building2, Search, Users, X } from 'lucide-react';
import type { Contact, Deal, Organization } from '@shared/types';
import { api } from '../api/client';
import { formatCurrency } from '../utils/format';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface SearchResult {
  id: string;
  kind: 'Organization' | 'Contact' | 'Deal';
  title: string;
  subtitle: string;
  to: string;
}

export function QuickSearchModal({ open, onClose }: QuickSearchModalProps) {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setLoading(true);
    Promise.all([api.listOrganizations(), api.listContacts(), api.listDeals()])
      .then(([o, c, d]) => {
        setOrgs(o);
        setContacts(c);
        setDeals(d);
      })
      .finally(() => setLoading(false));
    setTimeout(() => inputRef.current?.focus(), 40);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResult[] = [];

    for (const o of orgs) {
      if (
        !q ||
        o.name.toLowerCase().includes(q) ||
        (o.industry ?? '').toLowerCase().includes(q)
      ) {
        out.push({
          id: `org-${o.id}`,
          kind: 'Organization',
          title: o.name,
          subtitle: o.industry || o.website || 'Organization',
          to: `/organizations/${o.id}`,
        });
      }
    }

    for (const c of contacts) {
      if (
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.organization_name ?? '').toLowerCase().includes(q)
      ) {
        out.push({
          id: `contact-${c.id}`,
          kind: 'Contact',
          title: c.name,
          subtitle: [c.job_title, c.organization_name, c.email].filter(Boolean).join(' · ') || c.status,
          to: `/contacts/${c.id}`,
        });
      }
    }

    for (const d of deals) {
      if (
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.stage.toLowerCase().includes(q) ||
        (d.organization_name ?? '').toLowerCase().includes(q)
      ) {
        out.push({
          id: `deal-${d.id}`,
          kind: 'Deal',
          title: d.name,
          subtitle: `${d.stage} · ${formatCurrency(d.value)}${d.organization_name ? ` · ${d.organization_name}` : ''}`,
          to: `/deals/${d.id}`,
        });
      }
    }

    return out.slice(0, 12);
  }, [query, orgs, contacts, deals]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-slate-900/40"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Quick search"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white border-2 border-slate-900 rounded-xl shadow-[6px_6px_0_#0f172a] overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b-2 border-slate-900 bg-[#f4f1ea]">
          <Search className="w-4 h-4 text-slate-700 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results.length > 0) {
                navigate(results[0].to);
                onClose();
              }
            }}
            placeholder="Jump to organization, contact, or deal..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="p-1 rounded-md hover:bg-white text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-slate-200">
          {loading ? (
            <p className="p-4 text-xs text-slate-500">Loading CRM records...</p>
          ) : results.length === 0 ? (
            <p className="p-4 text-xs text-slate-500">No matching organizations, contacts, or deals.</p>
          ) : (
            results.map((item) => {
              const Icon =
                item.kind === 'Organization'
                  ? Building2
                  : item.kind === 'Contact'
                    ? Users
                    : Briefcase;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate(item.to);
                    onClose();
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-[#f4f1ea] transition-colors cursor-pointer"
                >
                  <span className="p-1.5 rounded-md border border-slate-300 bg-white text-slate-700 shrink-0">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 truncate">{item.subtitle}</p>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                    {item.kind}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
