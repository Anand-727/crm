# Personal CRM

A local-first, single-command sales CRM built with **Vite, React, TypeScript, Express, and SQLite**. Designed for tracking companies, contacts, deals, follow-up tasks, and sales momentum completely on your own machine—no cloud backend or internet connection required.

## Features

- **Interactive Dashboard**:
  - KPI cards for open pipeline value, probability-weighted expected revenue, closed-won revenue, win rate, and follow-up counts.
  - Interactive **Recharts** visualizations (bar/trend switchers for deals and revenue won per month, plus bar/donut views for pipeline value vs. expected revenue by stage) with click-to-inspect drilldowns.
  - **Follow-up Momentum** progress bar, **Next Best Move** task shuffler, filterable follow-up task checklist (`Open`, `Overdue`, `Done`, `All`), and filterable **Recent Activity** feed.
- **Organizations, Contacts & Deals**:
  - Sortable **TanStack Table** views with full create, edit, delete, and detail pages linking organizations, contacts, deals, and activities.
  - Unified **Filter System** with live search, quick status/stage chips, and expandable multi-criteria filters (industry, organization, contact, value range, minimum probability, and close-date windows) with removable active-filter chips.
- **Drag-and-Drop Sales Pipeline**:
  - Six-stage Kanban board (**New → Qualified → Proposal → Negotiation → Won → Lost**) powered by `@dnd-kit/core`.
  - Live stage totals, weighted expected revenue progress bars, column quick-add buttons, pipeline filtering, and confetti celebrations when closing deals as **Won**.
- **Activities & Follow-up Tasks**:
  - Log `note`, `call`, or `email` activities from any contact or deal detail page with optional follow-up due dates (`Tomorrow`, `Next week`, or custom date) and completion toggles.
- **Built-in CRM Agent (`Ctrl+J`)**:
  - Slide-over assistant drawer that works **100% locally** out of the box to deliver pipeline briefings, list overdue follow-ups, search records, create organizations/contacts/deals, move deal stages, log activities, and complete tasks.
  - Optionally connect an **OpenAI** or **Google Gemini** API key in the agent settings panel (or via `OPENAI_API_KEY` / `GEMINI_API_KEY`) for LLM tool calling.
- **Downloadable PDF Reports**:
  - Export formatted PDF reports using `jspdf` and `jspdf-autotable` from the Dashboard (full sales report), Deals table (filtered deals), Organization detail, and Deal detail views.
- **Local Authentication**:
  - Local SQLite user accounts and `HttpOnly` session cookies (`scrypt` salted password hashing via `node:crypto`), supporting both Sign In and Create Account flows.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Table, Recharts, dnd-kit, jsPDF, Lucide Icons
- **Backend**: Node.js (`v24+` with built-in `node:sqlite` & `node:crypto`), Express, `tsx`
- **Testing**: Vitest

## Quick Start

1. **Install dependencies** (first time only):
   ```bash
   npm install
   ```
2. **Start the application**:
   ```bash
   npm start
   ```
3. **Open in your browser**:
   Navigate to [http://localhost:5173](http://localhost:5173).

On first launch, Personal CRM creates `crm.sqlite` in the project root and automatically seeds sample organizations, contacts, deals, activities, and a default local login account:

- **Email**: `alex@personalcrm.local`
- **Password**: `crm12345`

You can also create your own local account directly from the **Create Account** tab on `/login`.

## Scripts

- `npm start` / `npm run dev` — Start the Express + Vite server on `0.0.0.0:5173`
- `npm run build` — Build the production frontend bundle into `dist/`
- `npm run preview` — Serve the production `dist/` build via Express
- `npm test` — Run the Vitest unit test suite

## Project Structure

```text
├── server/
│   ├── index.ts        # Express + Vite server entry point (port 5173)
│   ├── app.ts          # REST API routes and auth middleware
│   ├── db.ts           # SQLite schema initialization (node:sqlite)
│   ├── seed.ts         # Realistic sample CRM data seeder
│   ├── repository.ts   # CRUD queries and dashboard aggregations
│   ├── auth.ts         # Password hashing & SQLite session service
│   └── agent.ts        # Local & optional OpenAI/Gemini CRM Agent
├── shared/
│   └── types.ts        # Shared TypeScript interfaces and enums
├── src/
│   ├── api/            # Frontend API client
│   ├── components/     # Layout, DataTable, FilterBar, AgentDrawer, Modal, etc.
│   ├── context/        # AuthContext
│   ├── pages/          # Dashboard, Organizations, Contacts, Deals, Pipeline, Login
│   └── utils/          # Formatting, PDF export, confetti, and live sync helpers
└── tests/              # Vitest CRUD and validation tests
```
