import type { DatabaseSync } from 'node:sqlite';

function formatDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function formatMonthDate(monthsAgo: number, day: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, maxDay));
  return d.toISOString().slice(0, 10);
}

function formatIsoOffset(hoursOffset: number): string {
  const d = new Date(Date.now() + hoursOffset * 3600 * 1000);
  return d.toISOString();
}

export function seedDatabase(db: DatabaseSync): boolean {
  const row = db.prepare('SELECT COUNT(*) AS count FROM organizations').get() as {
    count: number;
  };
  if (row.count > 0) {
    return false;
  }

  const now = new Date().toISOString();

  const insertOrg = db.prepare(`
    INSERT INTO organizations (name, website, industry, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const orgIds = [
    insertOrg.run(
      'Acme Cloud Systems',
      'https://acmecloud.io',
      'Cloud Infrastructure',
      'Mid-market infrastructure provider expanding multi-region observability.',
      now,
      now
    ).lastInsertRowid as number,
    insertOrg.run(
      'Northstar Logistics',
      'https://northstarlogistics.com',
      'Supply Chain & Freight',
      'Regional fleet operator modernizing dispatch and partner portals.',
      now,
      now
    ).lastInsertRowid as number,
    insertOrg.run(
      'Veridian Health',
      'https://veridianhealth.org',
      'Healthcare Technology',
      'Clinic network looking for compliant patient scheduling and billing automation.',
      now,
      now
    ).lastInsertRowid as number,
    insertOrg.run(
      'Cobalt Financial',
      'https://cobaltfin.com',
      'Fintech',
      'Treasury and expense automation platform for SMB finance teams.',
      now,
      now
    ).lastInsertRowid as number,
    insertOrg.run(
      'Meridian Manufacturing',
      'https://meridianmfg.com',
      'Industrial Manufacturing',
      'Precision parts supplier with three Midwest plants upgrading ERP workflows.',
      now,
      now
    ).lastInsertRowid as number,
    insertOrg.run(
      'Brightleaf Retail',
      'https://brightleafretail.com',
      'E-Commerce & Retail',
      'Specialty home goods brand scaling wholesale distribution.',
      now,
      now
    ).lastInsertRowid as number,
  ];

  const insertContact = db.prepare(`
    INSERT INTO contacts (name, email, phone, job_title, organization_id, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const contactIds = [
    insertContact.run('Elena Rostova', 'elena.rostova@acmecloud.io', '(415) 555-0142', 'VP of Engineering', orgIds[0], 'customer', now, now).lastInsertRowid as number,
    insertContact.run('Marcus Vance', 'marcus.vance@acmecloud.io', '(415) 555-0188', 'Director of Platform Ops', orgIds[0], 'qualified', now, now).lastInsertRowid as number,
    insertContact.run('Priya Nair', 'priya@northstarlogistics.com', '(312) 555-0193', 'Chief Operating Officer', orgIds[1], 'qualified', now, now).lastInsertRowid as number,
    insertContact.run('David Kim', 'dkim@northstarlogistics.com', '(312) 555-0124', 'IT Operations Manager', orgIds[1], 'lead', now, now).lastInsertRowid as number,
    insertContact.run('Hannah Abbott', 'habbott@veridianhealth.org', '(617) 555-0175', 'Head of Digital Health', orgIds[2], 'customer', now, now).lastInsertRowid as number,
    insertContact.run('Samuel Okafor', 'sokafor@veridianhealth.org', '(617) 555-0131', 'Procurement Lead', orgIds[2], 'qualified', now, now).lastInsertRowid as number,
    insertContact.run('Claire Beaumont', 'claire@cobaltfin.com', '(212) 555-0164', 'VP of Partnerships', orgIds[3], 'customer', now, now).lastInsertRowid as number,
    insertContact.run('Lucas Meyer', 'lmeyer@cobaltfin.com', '(212) 555-0119', 'Solutions Architect', orgIds[3], 'lead', now, now).lastInsertRowid as number,
    insertContact.run('Rachel Torres', 'rtorres@meridianmfg.com', '(313) 555-0156', 'Plant Systems Director', orgIds[4], 'qualified', now, now).lastInsertRowid as number,
    insertContact.run('Owen Gallagher', 'ogallagher@meridianmfg.com', '(313) 555-0170', 'Supply Chain Analyst', orgIds[4], 'lead', now, now).lastInsertRowid as number,
    insertContact.run('Nadia Al-Mansoor', 'nadia@brightleafretail.com', '(503) 555-0148', 'Head of Wholesale', orgIds[5], 'lead', now, now).lastInsertRowid as number,
    insertContact.run('Trevor Bennett', 'tbennett@brightleafretail.com', '(503) 555-0182', 'VP of Technology', orgIds[5], 'qualified', now, now).lastInsertRowid as number,
  ];

  const insertDeal = db.prepare(`
    INSERT INTO deals (name, organization_id, contact_id, stage, value, probability, close_date, position, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const dealIds = [
    // New
    insertDeal.run('Wholesale Portal Integration', orgIds[5], contactIds[10], 'New', 24000, 20, formatDateOffset(45), 0, now, now).lastInsertRowid as number,
    insertDeal.run('Midwest Plant Telemetry Pilot', orgIds[4], contactIds[9], 'New', 18500, 15, formatDateOffset(52), 1, now, now).lastInsertRowid as number,

    // Qualified
    insertDeal.run('Fleet Dispatch Automation', orgIds[1], contactIds[2], 'Qualified', 54000, 40, formatDateOffset(30), 0, now, now).lastInsertRowid as number,
    insertDeal.run('Treasury API Sandbox Rollout', orgIds[3], contactIds[7], 'Qualified', 32000, 35, formatDateOffset(38), 1, now, now).lastInsertRowid as number,

    // Proposal
    insertDeal.run('Multi-Region Observability Expansion', orgIds[0], contactIds[1], 'Proposal', 68000, 60, formatDateOffset(20), 0, now, now).lastInsertRowid as number,
    insertDeal.run('Clinic Scheduling Phase 2', orgIds[2], contactIds[5], 'Proposal', 46000, 55, formatDateOffset(25), 1, now, now).lastInsertRowid as number,
    insertDeal.run('ERP Connector Suite', orgIds[4], contactIds[8], 'Proposal', 39000, 65, formatDateOffset(18), 2, now, now).lastInsertRowid as number,

    // Negotiation
    insertDeal.run('Enterprise Commerce Analytics', orgIds[5], contactIds[11], 'Negotiation', 75000, 80, formatDateOffset(10), 0, now, now).lastInsertRowid as number,
    insertDeal.run('Carrier Partner Portal', orgIds[1], contactIds[3], 'Negotiation', 58000, 85, formatDateOffset(12), 1, now, now).lastInsertRowid as number,

    // Won across recent months
    insertDeal.run('Core Platform License — Acme', orgIds[0], contactIds[0], 'Won', 62000, 100, formatMonthDate(0, 2), 0, now, now).lastInsertRowid as number,
    insertDeal.run('Patient Intake Automation', orgIds[2], contactIds[4], 'Won', 48000, 100, formatMonthDate(1, 18), 1, now, now).lastInsertRowid as number,
    insertDeal.run('Cobalt Partner Billing Sync', orgIds[3], contactIds[6], 'Won', 51000, 100, formatMonthDate(2, 14), 2, now, now).lastInsertRowid as number,
    insertDeal.run('Annual Support Retainer — Acme', orgIds[0], contactIds[0], 'Won', 28000, 100, formatMonthDate(3, 21), 3, now, now).lastInsertRowid as number,
    insertDeal.run('Compliance Audit Add-on', orgIds[2], contactIds[4], 'Won', 34000, 100, formatMonthDate(4, 9), 4, now, now).lastInsertRowid as number,

    // Lost
    insertDeal.run('Legacy Warehouse Scanner Refresh', orgIds[4], contactIds[9], 'Lost', 22000, 0, formatMonthDate(1, 25), 0, now, now).lastInsertRowid as number,
  ];

  const insertActivity = db.prepare(`
    INSERT INTO activities (type, contact_id, deal_id, description, occurred_at, due_date, done, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Mix of recent notes, calls, emails; plus overdue, today/upcoming, and completed follow-up tasks
  insertActivity.run(
    'call',
    contactIds[11],
    dealIds[7],
    'Reviewed final MSA redlines with Trevor and legal team; pricing tier approved.',
    formatIsoOffset(-3),
    formatDateOffset(2),
    0,
    now,
    now
  );
  insertActivity.run(
    'email',
    contactIds[2],
    dealIds[2],
    'Sent technical architecture deck and ROI breakdown for fleet dispatch.',
    formatIsoOffset(-8),
    formatDateOffset(-2), // overdue follow-up
    0,
    now,
    now
  );
  insertActivity.run(
    'note',
    contactIds[1],
    dealIds[4],
    'Marcus confirmed budget sign-off happens at Thursday leadership sync.',
    formatIsoOffset(-14),
    formatDateOffset(1),
    0,
    now,
    now
  );
  insertActivity.run(
    'call',
    contactIds[5],
    dealIds[5],
    'Walked through HIPAA BAA checklist with procurement.',
    formatIsoOffset(-26),
    formatDateOffset(-1), // overdue follow-up
    0,
    now,
    now
  );
  insertActivity.run(
    'email',
    contactIds[8],
    dealIds[6],
    'Delivered custom ERP connector timeline and SOW draft.',
    formatIsoOffset(-36),
    formatDateOffset(4),
    0,
    now,
    now
  );
  insertActivity.run(
    'note',
    contactIds[0],
    dealIds[9],
    'Kickoff workshop completed; onboarding milestones shared in workspace.',
    formatIsoOffset(-48),
    null,
    0,
    now,
    now
  );
  insertActivity.run(
    'call',
    contactIds[3],
    dealIds[8],
    'Discussed SSO requirements and carrier onboarding timeline.',
    formatIsoOffset(-60),
    formatDateOffset(5),
    0,
    now,
    now
  );
  insertActivity.run(
    'email',
    contactIds[10],
    dealIds[0],
    'Introductory outreach with wholesale portal demo recording.',
    formatIsoOffset(-72),
    formatDateOffset(3),
    0,
    now,
    now
  );
  insertActivity.run(
    'note',
    contactIds[6],
    dealIds[11],
    'Quarterly executive check-in went great; strong NPS feedback.',
    formatIsoOffset(-96),
    formatDateOffset(-5),
    1, // already done
    now,
    now
  );
  insertActivity.run(
    'call',
    contactIds[4],
    dealIds[10],
    'Confirmed go-live metrics for clinic scheduling phase 1.',
    formatIsoOffset(-120),
    formatDateOffset(-7),
    1, // already done
    now,
    now
  );
  insertActivity.run(
    'email',
    contactIds[7],
    dealIds[3],
    'Shared sandbox API keys and webhook test guide.',
    formatIsoOffset(-140),
    null,
    0,
    now,
    now
  );
  insertActivity.run(
    'note',
    contactIds[9],
    dealIds[14],
    'Closed lost — customer deferred hardware refresh until next fiscal year.',
    formatIsoOffset(-180),
    null,
    0,
    now,
    now
  );

  return true;
}
