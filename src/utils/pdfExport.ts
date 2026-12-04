import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Deal, DealDetail, OrganizationDetail } from '@shared/types';
import type { DashboardData } from '../api/client';
import { formatCurrency, formatDate, formatDateTime, todayIsoDate } from './format';

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

const BRAND_BLUE: [number, number, number] = [32, 157, 215]; // #209dd7
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_600: [number, number, number] = [71, 85, 105];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_50: [number, number, number] = [248, 250, 252];

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'report'
  );
}

function addDocumentHeader(doc: JsPdfWithAutoTable, title: string, subtitle: string): number {
  doc.setFillColor(...BRAND_BLUE);
  doc.rect(14, 14, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('CRM', 18, 19.3, { align: 'center' });

  doc.setTextColor(...SLATE_900);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title, 26, 19.5);

  doc.setTextColor(...SLATE_600);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(subtitle, 26, 25);

  doc.setDrawColor(...SLATE_200);
  doc.line(14, 29, 196, 29);

  return 35;
}

function addSectionTitle(doc: JsPdfWithAutoTable, title: string, y: number): number {
  if (y > 265) {
    doc.addPage();
    y = 18;
  }
  doc.setTextColor(...SLATE_900);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title, 14, y);
  return y + 4;
}

function addPageFooters(doc: JsPdfWithAutoTable) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...SLATE_600);
    doc.text(
      `Personal CRM · Generated ${new Date().toLocaleDateString('en-US')}`,
      14,
      289
    );
    doc.text(`Page ${i} of ${totalPages}`, 196, 289, { align: 'right' });
  }
}

export function exportDashboardPdf(dashboard: DashboardData, deals: Deal[]) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const generatedAt = new Date().toLocaleString('en-US');
  let y = addDocumentHeader(
    doc,
    'Personal CRM — Sales Report',
    `Executive Summary · Generated ${generatedAt}`
  );

  // KPI summary boxes
  const kpis = [
    { label: 'Open Pipeline', value: formatCurrency(dashboard.summary.totalPipelineValue) },
    { label: 'Expected Revenue', value: formatCurrency(dashboard.summary.totalExpectedRevenue) },
    { label: 'Revenue Won', value: formatCurrency(dashboard.summary.totalWonRevenue) },
    {
      label: 'Orgs / Contacts / Won',
      value: `${dashboard.summary.counts.organizations} / ${dashboard.summary.counts.contacts} / ${dashboard.summary.wonDealsCount}`,
    },
  ];

  const boxWidth = 43.5;
  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * (boxWidth + 2.6);
    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...SLATE_200);
    doc.roundedRect(x, y, boxWidth, 16, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_600);
    doc.text(kpi.label.toUpperCase(), x + 3, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...SLATE_900);
    doc.text(kpi.value, x + 3, y + 12.5);
  });

  y += 24;

  // Pipeline by Stage
  y = addSectionTitle(doc, 'Pipeline by Stage', y);
  autoTable(doc, {
    startY: y,
    head: [['Stage', 'Deals', 'Total Value', 'Expected Revenue']],
    body: dashboard.pipelineByStage.map((row) => [
      row.stage,
      String(row.count),
      formatCurrency(row.totalValue),
      formatCurrency(row.expectedValue),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_900 },
    headStyles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  // Monthly Won Performance
  y = addSectionTitle(doc, 'Monthly Won Performance', y);
  autoTable(doc, {
    startY: y,
    head: [['Month', 'Deals Won', 'Revenue Won']],
    body: dashboard.monthlyWon.map((row) => [
      row.label,
      String(row.dealsWon),
      formatCurrency(row.revenueWon),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_900 },
    headStyles: { fillColor: [117, 57, 145], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  // Deals Table
  y = addSectionTitle(doc, `Deals (${deals.length})`, y);
  autoTable(doc, {
    startY: y,
    head: [['Deal', 'Organization', 'Contact', 'Stage', 'Value', 'Prob', 'Close Date']],
    body: deals.map((d) => [
      d.name,
      d.organization_name || '—',
      d.contact_name || '—',
      d.stage,
      formatCurrency(d.value),
      `${d.probability}%`,
      formatDate(d.close_date),
    ]),
    styles: { fontSize: 8, cellPadding: 2.2, textColor: SLATE_900 },
    headStyles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  // Follow-up Tasks
  if (dashboard.tasks.length > 0) {
    y = addSectionTitle(doc, `Follow-up Tasks (${dashboard.tasks.length})`, y);
    autoTable(doc, {
      startY: y,
      head: [['Type', 'Due Date', 'Status', 'Related To', 'Description']],
      body: dashboard.tasks.map((t) => [
        t.type.toUpperCase(),
        formatDate(t.due_date),
        t.done ? 'Done' : 'Open',
        [t.contact_name, t.deal_name].filter(Boolean).join(' · ') || '—',
        t.description,
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, textColor: SLATE_900 },
      headStyles: { fillColor: [236, 173, 10], textColor: SLATE_900, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: SLATE_50 },
      columnStyles: { 4: { cellWidth: 72 } },
      margin: { left: 14, right: 14 },
    });
  }

  addPageFooters(doc);
  doc.save(`personal-crm-sales-report-${todayIsoDate()}.pdf`);
}

export function exportDealsPdf(deals: Deal[], subtitle = 'All Deals') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
  const expectedValue = Math.round(
    deals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0)
  );

  const y = addDocumentHeader(
    doc,
    'Personal CRM — Deals Report',
    `${subtitle} · ${deals.length} deals · Total ${formatCurrency(totalValue)} (${formatCurrency(expectedValue)} weighted)`
  );

  autoTable(doc, {
    startY: y,
    head: [['Deal', 'Stage', 'Value', 'Prob', 'Organization', 'Primary Contact', 'Close Date']],
    body: deals.map((d) => [
      d.name,
      d.stage,
      formatCurrency(d.value),
      `${d.probability}%`,
      d.organization_name || '—',
      d.contact_name || '—',
      formatDate(d.close_date),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_900 },
    headStyles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  addPageFooters(doc);
  doc.save(`personal-crm-deals-${todayIsoDate()}.pdf`);
}

export function exportOrganizationPdf(org: OrganizationDetail) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  let y = addDocumentHeader(
    doc,
    org.name,
    [org.industry, org.website].filter(Boolean).join(' · ') || 'Organization Summary'
  );

  if (org.notes) {
    y = addSectionTitle(doc, 'Account Notes', y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_600);
    const lines = doc.splitTextToSize(org.notes, 182) as string[];
    doc.text(lines, 14, y + 1);
    y += lines.length * 4.5 + 6;
  }

  y = addSectionTitle(doc, `Contacts (${org.contacts.length})`, y);
  autoTable(doc, {
    startY: y,
    head: [['Name', 'Job Title', 'Email', 'Phone', 'Status']],
    body:
      org.contacts.length > 0
        ? org.contacts.map((c) => [
            c.name,
            c.job_title || '—',
            c.email || '—',
            c.phone || '—',
            c.status,
          ])
        : [['No contacts linked', '', '', '', '']],
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_900 },
    headStyles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  y = addSectionTitle(doc, `Deals (${org.deals.length})`, y);
  autoTable(doc, {
    startY: y,
    head: [['Deal', 'Stage', 'Value', 'Probability', 'Close Date']],
    body:
      org.deals.length > 0
        ? org.deals.map((d) => [
            d.name,
            d.stage,
            formatCurrency(d.value),
            `${d.probability}%`,
            formatDate(d.close_date),
          ])
        : [['No deals linked', '', '', '', '']],
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_900 },
    headStyles: { fillColor: [117, 57, 145], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  addPageFooters(doc);
  doc.save(`${slugify(org.name)}-${todayIsoDate()}.pdf`);
}

export function exportDealPdf(deal: DealDetail) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const expected = Math.round(deal.value * (deal.probability / 100));
  let y = addDocumentHeader(
    doc,
    deal.name,
    `Stage: ${deal.stage} · Value: ${formatCurrency(deal.value)} · Close: ${formatDate(deal.close_date)}`
  );

  autoTable(doc, {
    startY: y,
    head: [['Field', 'Value']],
    body: [
      ['Organization', deal.organization?.name || '—'],
      ['Primary Contact', deal.contact?.name || '—'],
      ['Stage', deal.stage],
      ['Deal Value', formatCurrency(deal.value)],
      ['Probability', `${deal.probability}%`],
      ['Expected Revenue', formatCurrency(expected)],
      ['Close Date', formatDate(deal.close_date)],
    ],
    styles: { fontSize: 9, cellPadding: 2.8, textColor: SLATE_900 },
    headStyles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 48 } },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  y = addSectionTitle(doc, `Activity History (${deal.activities.length})`, y);
  autoTable(doc, {
    startY: y,
    head: [['Type', 'Date', 'Description', 'Follow-up']],
    body:
      deal.activities.length > 0
        ? deal.activities.map((a) => [
            a.type.toUpperCase(),
            formatDateTime(a.occurred_at),
            a.description,
            a.due_date ? `${a.done ? 'Done' : 'Due'} ${formatDate(a.due_date)}` : '—',
          ])
        : [['—', '—', 'No activities logged yet.', '—']],
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: SLATE_900 },
    headStyles: { fillColor: [117, 57, 145], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 2: { cellWidth: 82 } },
    alternateRowStyles: { fillColor: SLATE_50 },
    margin: { left: 14, right: 14 },
  });

  addPageFooters(doc);
  doc.save(`${slugify(deal.name)}-${todayIsoDate()}.pdf`);
}
