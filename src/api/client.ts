import type {
  Activity,
  ActivityInput,
  Contact,
  ContactDetail,
  ContactInput,
  ContactStatus,
  Deal,
  DealDetail,
  DealInput,
  Organization,
  OrganizationDetail,
  OrganizationInput,
} from '@shared/types';

export interface DashboardData {
  summary: {
    totalPipelineValue: number;
    totalExpectedRevenue: number;
    totalWonRevenue: number;
    wonDealsCount: number;
    openDealsCount: number;
    counts: {
      organizations: number;
      contacts: number;
      openDeals: number;
      wonDeals: number;
    };
  };
  monthlyWon: Array<{
    month: string;
    label: string;
    dealsWon: number;
    revenueWon: number;
  }>;
  pipelineByStage: Array<{
    stage: string;
    count: number;
    totalValue: number;
    expectedValue: number;
  }>;
  recentActivities: Activity[];
  tasks: Activity[];
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

export interface AgentChatResponse {
  reply: string;
  mode: 'local' | 'openai' | 'gemini';
  actions: Array<{ tool: string; summary: string; link?: string }>;
  links: Array<{ label: string; to: string }>;
  mutated: boolean;
}

export interface AgentStatus {
  localAvailable: boolean;
  envOpenAI: boolean;
  envGemini: boolean;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    window.dispatchEvent(new Event('crm:unauthorized'));
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const api = {
  // Auth
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  login: (data: { email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  register: (data: { name: string; email: string; password: string }) =>
    request<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),

  getDashboard: () => request<DashboardData>('/api/dashboard'),

  // Organizations
  listOrganizations: (search?: string) => {
    const params = new URLSearchParams();
    if (search?.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return request<Organization[]>(`/api/organizations${qs ? `?${qs}` : ''}`);
  },
  getOrganization: (id: number) => request<OrganizationDetail>(`/api/organizations/${id}`),
  createOrganization: (data: OrganizationInput) =>
    request<Organization>('/api/organizations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateOrganization: (id: number, data: Partial<OrganizationInput>) =>
    request<Organization>(`/api/organizations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteOrganization: (id: number) =>
    request<void>(`/api/organizations/${id}`, { method: 'DELETE' }),

  // Contacts
  listContacts: (options?: { search?: string; status?: ContactStatus | '' }) => {
    const params = new URLSearchParams();
    if (options?.search?.trim()) params.set('search', options.search.trim());
    if (options?.status) params.set('status', options.status);
    const qs = params.toString();
    return request<Contact[]>(`/api/contacts${qs ? `?${qs}` : ''}`);
  },
  getContact: (id: number) => request<ContactDetail>(`/api/contacts/${id}`),
  createContact: (data: ContactInput) =>
    request<Contact>('/api/contacts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateContact: (id: number, data: Partial<ContactInput>) =>
    request<Contact>(`/api/contacts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteContact: (id: number) => request<void>(`/api/contacts/${id}`, { method: 'DELETE' }),

  // Deals
  listDeals: (search?: string) => {
    const params = new URLSearchParams();
    if (search?.trim()) params.set('search', search.trim());
    const qs = params.toString();
    return request<Deal[]>(`/api/deals${qs ? `?${qs}` : ''}`);
  },
  getDeal: (id: number) => request<DealDetail>(`/api/deals/${id}`),
  createDeal: (data: DealInput) =>
    request<Deal>('/api/deals', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateDeal: (id: number, data: Partial<DealInput>) =>
    request<Deal>(`/api/deals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteDeal: (id: number) => request<void>(`/api/deals/${id}`, { method: 'DELETE' }),

  // Activities
  listActivities: (options?: { contactId?: number; dealId?: number }) => {
    const params = new URLSearchParams();
    if (options?.contactId !== undefined) params.set('contactId', String(options.contactId));
    if (options?.dealId !== undefined) params.set('dealId', String(options.dealId));
    const qs = params.toString();
    return request<Activity[]>(`/api/activities${qs ? `?${qs}` : ''}`);
  },
  createActivity: (data: ActivityInput) =>
    request<Activity>('/api/activities', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateActivity: (id: number, data: Partial<ActivityInput>) =>
    request<Activity>(`/api/activities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteActivity: (id: number) => request<void>(`/api/activities/${id}`, { method: 'DELETE' }),

  // CRM Agent
  getAgentStatus: () => request<AgentStatus>('/api/agent/status'),
  agentChat: (payload: {
    message: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    provider?: 'auto' | 'local' | 'openai' | 'gemini';
    apiKey?: string;
  }) =>
    request<AgentChatResponse>('/api/agent/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
