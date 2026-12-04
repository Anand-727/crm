import { FileText, Mail, Phone } from 'lucide-react';
import type { ActivityType, ContactStatus, DealStage } from '@shared/types';

export function ContactStatusBadge({ status }: { status: ContactStatus }) {
  const styles: Record<ContactStatus, string> = {
    lead: 'bg-[#ecad0a]/25 text-slate-900 border-slate-900',
    qualified: 'bg-sky-100 text-[#1882b4] border-slate-900',
    customer: 'bg-emerald-100 text-emerald-900 border-slate-900',
  };
  const labels: Record<ContactStatus, string> = {
    lead: 'Lead',
    qualified: 'Qualified',
    customer: 'Customer',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border-2 ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function DealStageBadge({ stage }: { stage: DealStage }) {
  const styles: Record<DealStage, string> = {
    New: 'bg-[#f4f1ea] text-slate-800 border-slate-900',
    Qualified: 'bg-sky-100 text-[#1882b4] border-slate-900',
    Proposal: 'bg-[#ecad0a]/30 text-slate-900 border-slate-900',
    Negotiation: 'bg-white text-[#753991] border-[#753991]',
    Won: 'bg-emerald-100 text-emerald-900 border-slate-900',
    Lost: 'bg-rose-100 text-rose-900 border-slate-900',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border-2 ${styles[stage]}`}
    >
      {stage}
    </span>
  );
}

export function ActivityTypeBadge({ type }: { type: ActivityType }) {
  const config: Record<
    ActivityType,
    { label: string; classes: string; Icon: typeof FileText }
  > = {
    note: {
      label: 'Note',
      classes: 'bg-[#f4f1ea] text-slate-800 border-slate-900',
      Icon: FileText,
    },
    call: {
      label: 'Call',
      classes: 'bg-sky-100 text-[#1882b4] border-slate-900',
      Icon: Phone,
    },
    email: {
      label: 'Email',
      classes: 'bg-[#ecad0a]/25 text-slate-900 border-slate-900',
      Icon: Mail,
    },
  };
  const { label, classes, Icon } = config[type];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border-2 ${classes}`}
    >
      <Icon className="w-3 h-3" />
      <span>{label}</span>
    </span>
  );
}
