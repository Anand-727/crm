import type { DatabaseSync } from 'node:sqlite';
import {
  ACTIVITY_TYPES,
  CONTACT_STATUSES,
  DEAL_STAGES,
  type Activity,
  type ActivityInput,
  type Contact,
  type ContactDetail,
  type ContactInput,
  type ContactStatus,
  type Deal,
  type DealDetail,
  type DealInput,
  type DealStage,
  type Organization,
  type OrganizationDetail,
  type OrganizationInput,
} from '../shared/types.js';

interface RawActivityRow {
  id: number;
  type: Activity['type'];
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  description: string;
  occurred_at: string;
  due_date: string | null;
  done: number;
  created_at: string;
  updated_at: string;
}

function mapActivity(row: RawActivityRow): Activity {
  return {
    ...row,
    done: Boolean(row.done),
  };
}

export class CrmRepository {
  constructor(private readonly db: DatabaseSync) {}

  // ---------------- Organizations ----------------

  listOrganizations(search?: string): Organization[] {
    const term = search?.trim();
    const baseQuery = `
      SELECT
        o.*,
        (SELECT COUNT(*) FROM contacts c WHERE c.organization_id = o.id) AS contact_count,
        (SELECT COUNT(*) FROM deals d WHERE d.organization_id = o.id) AS deal_count
      FROM organizations o
    `;
    if (term) {
      const like = `%${term}%`;
      return this.db
        .prepare(
          `${baseQuery}
           WHERE o.name LIKE ? OR o.industry LIKE ? OR o.website LIKE ? OR o.notes LIKE ?
           ORDER BY o.name COLLATE NOCASE ASC`
        )
        .all(like, like, like, like) as unknown as Organization[];
    }
    return this.db
      .prepare(`${baseQuery} ORDER BY o.name COLLATE NOCASE ASC`)
      .all() as unknown as Organization[];
  }

  getOrganization(id: number): OrganizationDetail | null {
    const org = this.db
      .prepare(
        `SELECT o.*,
          (SELECT COUNT(*) FROM contacts c WHERE c.organization_id = o.id) AS contact_count,
          (SELECT COUNT(*) FROM deals d WHERE d.organization_id = o.id) AS deal_count
         FROM organizations o WHERE o.id = ?`
      )
      .get(id) as unknown as Organization | undefined;
    if (!org) return null;

    const contacts = this.db
      .prepare(
        `SELECT c.*, o.name AS organization_name
         FROM contacts c
         LEFT JOIN organizations o ON o.id = c.organization_id
         WHERE c.organization_id = ?
         ORDER BY c.name COLLATE NOCASE ASC`
      )
      .all(id) as unknown as Contact[];

    const deals = this.db
      .prepare(
        `SELECT d.*, o.name AS organization_name, c.name AS contact_name
         FROM deals d
         LEFT JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN contacts c ON c.id = d.contact_id
         WHERE d.organization_id = ?
         ORDER BY d.updated_at DESC, d.id DESC`
      )
      .all(id) as unknown as Deal[];

    return { ...org, contacts, deals };
  }

  createOrganization(input: OrganizationInput): Organization {
    const name = input.name?.trim();
    if (!name) {
      throw new Error('Organization name is required');
    }
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO organizations (name, website, industry, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        input.website?.trim() ?? '',
        input.industry?.trim() ?? '',
        input.notes?.trim() ?? '',
        now,
        now
      );
    return this.getOrganization(Number(res.lastInsertRowid))!;
  }

  updateOrganization(id: number, input: Partial<OrganizationInput>): Organization | null {
    const existing = this.db
      .prepare('SELECT * FROM organizations WHERE id = ?')
      .get(id) as unknown as Organization | undefined;
    if (!existing) return null;

    const name = input.name !== undefined ? input.name.trim() : existing.name;
    if (!name) {
      throw new Error('Organization name is required');
    }
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE organizations
         SET name = ?, website = ?, industry = ?, notes = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        name,
        input.website !== undefined ? input.website.trim() : existing.website,
        input.industry !== undefined ? input.industry.trim() : existing.industry,
        input.notes !== undefined ? input.notes.trim() : existing.notes,
        now,
        id
      );

    return this.getOrganization(id);
  }

  deleteOrganization(id: number): boolean {
    const res = this.db.prepare('DELETE FROM organizations WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // ---------------- Contacts ----------------

  listContacts(options?: { search?: string; status?: ContactStatus | '' }): Contact[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (options?.status) {
      if (!CONTACT_STATUSES.includes(options.status)) {
        throw new Error(`Invalid contact status: ${options.status}`);
      }
      clauses.push('c.status = ?');
      params.push(options.status);
    }

    const term = options?.search?.trim();
    if (term) {
      const like = `%${term}%`;
      clauses.push(
        '(c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.job_title LIKE ? OR o.name LIKE ?)'
      );
      params.push(like, like, like, like, like);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db
      .prepare(
        `SELECT c.*, o.name AS organization_name
         FROM contacts c
         LEFT JOIN organizations o ON o.id = c.organization_id
         ${whereSql}
         ORDER BY c.name COLLATE NOCASE ASC`
      )
      .all(...params) as unknown as Contact[];
  }

  getContact(id: number): ContactDetail | null {
    const contact = this.db
      .prepare(
        `SELECT c.*, o.name AS organization_name
         FROM contacts c
         LEFT JOIN organizations o ON o.id = c.organization_id
         WHERE c.id = ?`
      )
      .get(id) as unknown as Contact | undefined;
    if (!contact) return null;

    const organization = contact.organization_id
      ? ((this.db
          .prepare('SELECT * FROM organizations WHERE id = ?')
          .get(contact.organization_id) as unknown as Organization | undefined) ?? null)
      : null;

    const deals = this.db
      .prepare(
        `SELECT d.*, o.name AS organization_name, c.name AS contact_name
         FROM deals d
         LEFT JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN contacts c ON c.id = d.contact_id
         WHERE d.contact_id = ?
         ORDER BY d.updated_at DESC, d.id DESC`
      )
      .all(id) as unknown as Deal[];

    const activities = this.listActivities({ contactId: id });

    return { ...contact, organization, deals, activities };
  }

  createContact(input: ContactInput): Contact {
    const name = input.name?.trim();
    if (!name) {
      throw new Error('Contact name is required');
    }
    const status = input.status ?? 'lead';
    if (!CONTACT_STATUSES.includes(status)) {
      throw new Error(`Invalid contact status: ${status}`);
    }
    const now = new Date().toISOString();
    const res = this.db
      .prepare(
        `INSERT INTO contacts (name, email, phone, job_title, organization_id, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        input.email?.trim() ?? '',
        input.phone?.trim() ?? '',
        input.job_title?.trim() ?? '',
        input.organization_id ?? null,
        status,
        now,
        now
      );

    return this.getContact(Number(res.lastInsertRowid))!;
  }

  updateContact(id: number, input: Partial<ContactInput>): Contact | null {
    const existing = this.db
      .prepare('SELECT * FROM contacts WHERE id = ?')
      .get(id) as unknown as Contact | undefined;
    if (!existing) return null;

    const name = input.name !== undefined ? input.name.trim() : existing.name;
    if (!name) {
      throw new Error('Contact name is required');
    }
    const status = input.status ?? existing.status;
    if (!CONTACT_STATUSES.includes(status)) {
      throw new Error(`Invalid contact status: ${status}`);
    }

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE contacts
         SET name = ?, email = ?, phone = ?, job_title = ?, organization_id = ?, status = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        name,
        input.email !== undefined ? input.email.trim() : existing.email,
        input.phone !== undefined ? input.phone.trim() : existing.phone,
        input.job_title !== undefined ? input.job_title.trim() : existing.job_title,
        input.organization_id !== undefined ? input.organization_id : existing.organization_id,
        status,
        now,
        id
      );

    return this.getContact(id);
  }

  deleteContact(id: number): boolean {
    const res = this.db.prepare('DELETE FROM contacts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // ---------------- Deals ----------------

  listDeals(search?: string): Deal[] {
    const term = search?.trim();
    const baseQuery = `
      SELECT d.*, o.name AS organization_name, c.name AS contact_name
      FROM deals d
      LEFT JOIN organizations o ON o.id = d.organization_id
      LEFT JOIN contacts c ON c.id = d.contact_id
    `;
    if (term) {
      const like = `%${term}%`;
      return this.db
        .prepare(
          `${baseQuery}
           WHERE d.name LIKE ? OR d.stage LIKE ? OR o.name LIKE ? OR c.name LIKE ?
           ORDER BY d.position ASC, d.id DESC`
        )
        .all(like, like, like, like) as unknown as Deal[];
    }
    return this.db
      .prepare(`${baseQuery} ORDER BY d.position ASC, d.id DESC`)
      .all() as unknown as Deal[];
  }

  getDeal(id: number): DealDetail | null {
    const deal = this.db
      .prepare(
        `SELECT d.*, o.name AS organization_name, c.name AS contact_name
         FROM deals d
         LEFT JOIN organizations o ON o.id = d.organization_id
         LEFT JOIN contacts c ON c.id = d.contact_id
         WHERE d.id = ?`
      )
      .get(id) as unknown as Deal | undefined;
    if (!deal) return null;

    const organization = deal.organization_id
      ? ((this.db
          .prepare('SELECT * FROM organizations WHERE id = ?')
          .get(deal.organization_id) as unknown as Organization | undefined) ?? null)
      : null;

    const contact = deal.contact_id
      ? ((this.db
          .prepare(
            `SELECT c.*, o.name AS organization_name
             FROM contacts c
             LEFT JOIN organizations o ON o.id = c.organization_id
             WHERE c.id = ?`
          )
          .get(deal.contact_id) as unknown as Contact | undefined) ?? null)
      : null;

    const activities = this.listActivities({ dealId: id });

    return { ...deal, organization, contact, activities };
  }

  createDeal(input: DealInput): Deal {
    const name = input.name?.trim();
    if (!name) {
      throw new Error('Deal name is required');
    }
    const stage: DealStage = input.stage ?? 'New';
    if (!DEAL_STAGES.includes(stage)) {
      throw new Error(`Invalid deal stage: ${stage}`);
    }
    const defaultProb = defaultProbabilityForStage(stage);
    const probability = clampProbability(input.probability ?? defaultProb);
    const value = Number(input.value ?? 0);
    if (Number.isNaN(value) || value < 0) {
      throw new Error('Deal value must be a non-negative number');
    }

    const now = new Date().toISOString();
    const maxPosRow = this.db
      .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM deals WHERE stage = ?')
      .get(stage) as { max_pos: number };
    const position = input.position ?? maxPosRow.max_pos + 1;

    const res = this.db
      .prepare(
        `INSERT INTO deals (name, organization_id, contact_id, stage, value, probability, close_date, position, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        input.organization_id ?? null,
        input.contact_id ?? null,
        stage,
        value,
        probability,
        input.close_date?.trim() ?? '',
        position,
        now,
        now
      );

    return this.getDeal(Number(res.lastInsertRowid))!;
  }

  updateDeal(id: number, input: Partial<DealInput>): Deal | null {
    const existing = this.db
      .prepare('SELECT * FROM deals WHERE id = ?')
      .get(id) as unknown as Deal | undefined;
    if (!existing) return null;

    const name = input.name !== undefined ? input.name.trim() : existing.name;
    if (!name) {
      throw new Error('Deal name is required');
    }

    const stage = input.stage ?? existing.stage;
    if (!DEAL_STAGES.includes(stage)) {
      throw new Error(`Invalid deal stage: ${stage}`);
    }

    let probability = existing.probability;
    if (input.probability !== undefined) {
      probability = clampProbability(input.probability);
    } else if (input.stage !== undefined && input.stage !== existing.stage) {
      if (stage === 'Won') probability = 100;
      else if (stage === 'Lost') probability = 0;
    }

    const value = input.value !== undefined ? Number(input.value) : existing.value;
    if (Number.isNaN(value) || value < 0) {
      throw new Error('Deal value must be a non-negative number');
    }

    const closeDate =
      input.close_date !== undefined ? input.close_date.trim() : existing.close_date;

    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE deals
         SET name = ?, organization_id = ?, contact_id = ?, stage = ?, value = ?, probability = ?, close_date = ?, position = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        name,
        input.organization_id !== undefined ? input.organization_id : existing.organization_id,
        input.contact_id !== undefined ? input.contact_id : existing.contact_id,
        stage,
        value,
        probability,
        closeDate,
        input.position !== undefined ? input.position : existing.position,
        now,
        id
      );

    return this.getDeal(id);
  }

  deleteDeal(id: number): boolean {
    const res = this.db.prepare('DELETE FROM deals WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // ---------------- Activities ----------------

  listActivities(options?: {
    contactId?: number;
    dealId?: number;
    hasDueDate?: boolean;
    limit?: number;
  }): Activity[] {
    const clauses: string[] = [];
    const params: (string | number)[] = [];

    if (options?.contactId !== undefined) {
      clauses.push('a.contact_id = ?');
      params.push(options.contactId);
    }
    if (options?.dealId !== undefined) {
      clauses.push('a.deal_id = ?');
      params.push(options.dealId);
    }
    if (options?.hasDueDate) {
      clauses.push('a.due_date IS NOT NULL AND a.due_date != ""');
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limitSql = options?.limit ? `LIMIT ${Number(options.limit)}` : '';

    const rows = this.db
      .prepare(
        `SELECT a.*, c.name AS contact_name, d.name AS deal_name
         FROM activities a
         LEFT JOIN contacts c ON c.id = a.contact_id
         LEFT JOIN deals d ON d.id = a.deal_id
         ${whereSql}
         ORDER BY a.occurred_at DESC, a.id DESC
         ${limitSql}`
      )
      .all(...params) as unknown as RawActivityRow[];

    return rows.map(mapActivity);
  }

  getActivity(id: number): Activity | null {
    const row = this.db
      .prepare(
        `SELECT a.*, c.name AS contact_name, d.name AS deal_name
         FROM activities a
         LEFT JOIN contacts c ON c.id = a.contact_id
         LEFT JOIN deals d ON d.id = a.deal_id
         WHERE a.id = ?`
      )
      .get(id) as unknown as RawActivityRow | undefined;
    return row ? mapActivity(row) : null;
  }

  createActivity(input: ActivityInput): Activity {
    if (!ACTIVITY_TYPES.includes(input.type)) {
      throw new Error(`Invalid activity type: ${input.type}`);
    }
    const description = input.description?.trim();
    if (!description) {
      throw new Error('Activity description is required');
    }
    const now = new Date().toISOString();
    const occurredAt = input.occurred_at?.trim() || now;
    const dueDate = input.due_date?.trim() ? input.due_date.trim() : null;
    const done = input.done ? 1 : 0;

    const res = this.db
      .prepare(
        `INSERT INTO activities (type, contact_id, deal_id, description, occurred_at, due_date, done, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.type,
        input.contact_id ?? null,
        input.deal_id ?? null,
        description,
        occurredAt,
        dueDate,
        done,
        now,
        now
      );

    return this.getActivity(Number(res.lastInsertRowid))!;
  }

  updateActivity(id: number, input: Partial<ActivityInput>): Activity | null {
    const existing = this.db
      .prepare('SELECT * FROM activities WHERE id = ?')
      .get(id) as unknown as RawActivityRow | undefined;
    if (!existing) return null;

    const type = input.type ?? existing.type;
    if (!ACTIVITY_TYPES.includes(type)) {
      throw new Error(`Invalid activity type: ${type}`);
    }

    const description =
      input.description !== undefined ? input.description.trim() : existing.description;
    if (!description) {
      throw new Error('Activity description is required');
    }

    const dueDate =
      input.due_date !== undefined
        ? input.due_date?.trim()
          ? input.due_date.trim()
          : null
        : existing.due_date;

    const done = input.done !== undefined ? (input.done ? 1 : 0) : existing.done;
    const now = new Date().toISOString();

    this.db
      .prepare(
        `UPDATE activities
         SET type = ?, contact_id = ?, deal_id = ?, description = ?, occurred_at = ?, due_date = ?, done = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        type,
        input.contact_id !== undefined ? input.contact_id : existing.contact_id,
        input.deal_id !== undefined ? input.deal_id : existing.deal_id,
        description,
        input.occurred_at !== undefined ? input.occurred_at : existing.occurred_at,
        dueDate,
        done,
        now,
        id
      );

    return this.getActivity(id);
  }

  deleteActivity(id: number): boolean {
    const res = this.db.prepare('DELETE FROM activities WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // ---------------- Dashboard ----------------

  getDashboardData() {
    const allDeals = this.listDeals();
    const wonDeals = allDeals.filter((d) => d.stage === 'Won');
    const openDeals = allDeals.filter((d) => d.stage !== 'Won' && d.stage !== 'Lost');

    const totalWonRevenue = wonDeals.reduce((sum, d) => sum + d.value, 0);
    const totalPipelineValue = openDeals.reduce((sum, d) => sum + d.value, 0);
    const totalExpectedRevenue = openDeals.reduce(
      (sum, d) => sum + d.value * (d.probability / 100),
      0
    );

    const pipelineByStage = DEAL_STAGES.map((stage) => {
      const stageDeals = allDeals.filter((d) => d.stage === stage);
      const totalValue = stageDeals.reduce((sum, d) => sum + d.value, 0);
      const expectedValue = stageDeals.reduce(
        (sum, d) => sum + d.value * (d.probability / 100),
        0
      );
      return {
        stage,
        count: stageDeals.length,
        totalValue,
        expectedValue: Math.round(expectedValue),
      };
    });

    // Monthly won deals and revenue for the last 6 months (and any additional won months)
    const monthBuckets = new Map<string, { month: string; label: string; dealsWon: number; revenueWon: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthBuckets.set(key, { month: key, label, dealsWon: 0, revenueWon: 0 });
    }

    for (const deal of wonDeals) {
      const dateStr = deal.close_date || deal.updated_at.slice(0, 10);
      const key = dateStr.slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(key)) continue;
      let bucket = monthBuckets.get(key);
      if (!bucket) {
        const [y, m] = key.split('-').map(Number);
        const d = new Date(y, m - 1, 1);
        bucket = {
          month: key,
          label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
          dealsWon: 0,
          revenueWon: 0,
        };
        monthBuckets.set(key, bucket);
      }
      bucket.dealsWon += 1;
      bucket.revenueWon += deal.value;
    }

    const monthlyWon = Array.from(monthBuckets.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const recentActivities = this.listActivities({ limit: 10 });

    const tasks = this.db
      .prepare(
        `SELECT a.*, c.name AS contact_name, d.name AS deal_name
         FROM activities a
         LEFT JOIN contacts c ON c.id = a.contact_id
         LEFT JOIN deals d ON d.id = a.deal_id
         WHERE a.due_date IS NOT NULL AND a.due_date != ''
         ORDER BY a.done ASC, a.due_date ASC, a.id DESC`
      )
      .all() as unknown as RawActivityRow[];

    const counts = {
      organizations: (
        this.db.prepare('SELECT COUNT(*) AS c FROM organizations').get() as { c: number }
      ).c,
      contacts: (this.db.prepare('SELECT COUNT(*) AS c FROM contacts').get() as { c: number }).c,
      openDeals: openDeals.length,
      wonDeals: wonDeals.length,
    };

    return {
      summary: {
        totalPipelineValue,
        totalExpectedRevenue: Math.round(totalExpectedRevenue),
        totalWonRevenue,
        wonDealsCount: wonDeals.length,
        openDealsCount: openDeals.length,
        counts,
      },
      monthlyWon,
      pipelineByStage,
      recentActivities,
      tasks: tasks.map(mapActivity),
    };
  }
}

function defaultProbabilityForStage(stage: DealStage): number {
  switch (stage) {
    case 'New':
      return 20;
    case 'Qualified':
      return 40;
    case 'Proposal':
      return 60;
    case 'Negotiation':
      return 80;
    case 'Won':
      return 100;
    case 'Lost':
      return 0;
  }
}

function clampProbability(value: number): number {
  const num = Number(value);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}
