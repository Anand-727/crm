export const CONTACT_STATUSES = ['lead', 'qualified', 'customer'] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export const DEAL_STAGES = [
  'New',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Won',
  'Lost',
] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export const ACTIVITY_TYPES = ['note', 'call', 'email'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface Organization {
  id: number;
  name: string;
  website: string;
  industry: string;
  notes: string;
  created_at: string;
  updated_at: string;
  contact_count?: number;
  deal_count?: number;
}

export interface OrganizationInput {
  name: string;
  website?: string;
  industry?: string;
  notes?: string;
}

export interface Contact {
  id: number;
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number | null;
  organization_name?: string | null;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
}

export interface ContactInput {
  name: string;
  email?: string;
  phone?: string;
  job_title?: string;
  organization_id?: number | null;
  status?: ContactStatus;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name?: string | null;
  contact_id: number | null;
  contact_name?: string | null;
  stage: DealStage;
  value: number;
  probability: number;
  close_date: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface DealInput {
  name: string;
  organization_id?: number | null;
  contact_id?: number | null;
  stage?: DealStage;
  value?: number;
  probability?: number;
  close_date?: string;
  position?: number;
}

export interface Activity {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  contact_name?: string | null;
  deal_id: number | null;
  deal_name?: string | null;
  description: string;
  occurred_at: string;
  due_date: string | null;
  done: boolean;
  created_at: string;
  updated_at: string;
}

export interface ActivityInput {
  type: ActivityType;
  contact_id?: number | null;
  deal_id?: number | null;
  description: string;
  occurred_at?: string;
  due_date?: string | null;
  done?: boolean;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  organization: Organization | null;
  deals: Deal[];
  activities: Activity[];
}

export interface DealDetail extends Deal {
  organization: Organization | null;
  contact: Contact | null;
  activities: Activity[];
}
