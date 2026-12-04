import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from '../server/db.js';
import { seedDatabase } from '../server/seed.js';
import { CrmRepository } from '../server/repository.js';

describe('CRM Seeded Data & Validation', () => {
  let db: DatabaseSync;
  let repo: CrmRepository;

  beforeEach(() => {
    db = createDatabase(':memory:');
    seedDatabase(db);
    repo = new CrmRepository(db);
  });

  afterEach(() => {
    db.close();
  });

  it('serves seeded records across all four types', () => {
    expect(repo.listOrganizations().length).toBe(6);
    expect(repo.listContacts().length).toBe(12);
    expect(repo.listDeals().length).toBe(15);
    expect(repo.listActivities().length).toBe(12);
  });

  it('validates required fields and invalid enum values', () => {
    expect(() => repo.createOrganization({ name: '   ' })).toThrow('Organization name is required');
    expect(() => repo.createContact({ name: '' })).toThrow('Contact name is required');
    expect(() =>
      repo.createContact({ name: 'Valid', status: 'invalid' as unknown as 'lead' })
    ).toThrow('Invalid contact status');
    expect(() =>
      repo.createDeal({ name: 'Valid Deal', stage: 'Unknown' as unknown as 'New' })
    ).toThrow('Invalid deal stage');
    expect(() =>
      repo.createActivity({ type: 'fax' as unknown as 'note', description: 'Hello' })
    ).toThrow('Invalid activity type');
  });
});
