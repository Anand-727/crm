// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from '../server/db.js';
import { seedDatabase } from '../server/seed.js';
import { CrmRepository } from '../server/repository.js';

describe('CRM SQLite Repository CRUD & Seeding', () => {
  let db: DatabaseSync;
  let repo: CrmRepository;

  beforeEach(() => {
    db = createDatabase(':memory:');
    repo = new CrmRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('seeds realistic sample data once on empty database', () => {
    const firstSeed = seedDatabase(db);
    const secondSeed = seedDatabase(db);

    expect(firstSeed).toBe(true);
    expect(secondSeed).toBe(false);

    const orgs = repo.listOrganizations();
    const contacts = repo.listContacts();
    const deals = repo.listDeals();
    const activities = repo.listActivities();

    expect(orgs.length).toBeGreaterThanOrEqual(5);
    expect(contacts.length).toBeGreaterThanOrEqual(10);
    expect(deals.length).toBeGreaterThanOrEqual(12);
    expect(activities.length).toBeGreaterThanOrEqual(10);

    const stages = new Set(deals.map((d) => d.stage));
    expect(stages).toEqual(new Set(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']));
  });

  it('creates, reads, updates, and deletes organizations', () => {
    const created = repo.createOrganization({
      name: 'Vertex Robotics',
      website: 'https://vertexrobotics.example',
      industry: 'Robotics',
      notes: 'Autonomous warehouse picking',
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.name).toBe('Vertex Robotics');

    const fetched = repo.getOrganization(created.id);
    expect(fetched?.industry).toBe('Robotics');

    const updated = repo.updateOrganization(created.id, {
      industry: 'Industrial Robotics',
      notes: 'Series B company',
    });
    expect(updated?.industry).toBe('Industrial Robotics');
    expect(updated?.notes).toBe('Series B company');

    const deleted = repo.deleteOrganization(created.id);
    expect(deleted).toBe(true);
    expect(repo.getOrganization(created.id)).toBeNull();
  });

  it('creates, reads, updates, and deletes contacts', () => {
    const org = repo.createOrganization({ name: 'Atlas Bio' });
    const created = repo.createContact({
      name: 'Maya Lin',
      email: 'maya@atlasbio.com',
      phone: '555-0100',
      job_title: 'VP Sales',
      organization_id: org.id,
      status: 'lead',
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.organization_name).toBe('Atlas Bio');
    expect(created.status).toBe('lead');

    const fetched = repo.getContact(created.id);
    expect(fetched?.organization?.id).toBe(org.id);

    const updated = repo.updateContact(created.id, {
      status: 'customer',
      job_title: 'CRO',
    });
    expect(updated?.status).toBe('customer');
    expect(updated?.job_title).toBe('CRO');

    const deleted = repo.deleteContact(created.id);
    expect(deleted).toBe(true);
    expect(repo.getContact(created.id)).toBeNull();
  });

  it('creates, reads, updates, and deletes deals', () => {
    const org = repo.createOrganization({ name: 'Summit Energy' });
    const contact = repo.createContact({
      name: 'Liam Shaw',
      organization_id: org.id,
      status: 'qualified',
    });

    const created = repo.createDeal({
      name: 'Grid Telemetry Expansion',
      organization_id: org.id,
      contact_id: contact.id,
      stage: 'Proposal',
      value: 45000,
      probability: 60,
      close_date: '2026-12-20',
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.stage).toBe('Proposal');
    expect(created.value).toBe(45000);

    const fetched = repo.getDeal(created.id);
    expect(fetched?.organization?.name).toBe('Summit Energy');
    expect(fetched?.contact?.name).toBe('Liam Shaw');

    const updated = repo.updateDeal(created.id, {
      stage: 'Negotiation',
      value: 52000,
      probability: 80,
    });
    expect(updated?.stage).toBe('Negotiation');
    expect(updated?.value).toBe(52000);
    expect(updated?.probability).toBe(80);

    const deleted = repo.deleteDeal(created.id);
    expect(deleted).toBe(true);
    expect(repo.getDeal(created.id)).toBeNull();
  });

  it('creates, reads, updates, and deletes activities', () => {
    const contact = repo.createContact({ name: 'Nina Patel' });
    const deal = repo.createDeal({ name: 'Annual License', contact_id: contact.id });

    const created = repo.createActivity({
      type: 'call',
      contact_id: contact.id,
      deal_id: deal.id,
      description: 'Discovery call regarding security compliance.',
      due_date: '2026-12-10',
      done: false,
    });

    expect(created.id).toBeGreaterThan(0);
    expect(created.done).toBe(false);
    expect(created.due_date).toBe('2026-12-10');

    const fetched = repo.getActivity(created.id);
    expect(fetched?.contact_name).toBe('Nina Patel');
    expect(fetched?.deal_name).toBe('Annual License');

    const updated = repo.updateActivity(created.id, {
      done: true,
      description: 'Discovery call completed and notes archived.',
    });
    expect(updated?.done).toBe(true);
    expect(updated?.description).toBe('Discovery call completed and notes archived.');

    const deleted = repo.deleteActivity(created.id);
    expect(deleted).toBe(true);
    expect(repo.getActivity(created.id)).toBeNull();
  });
});
