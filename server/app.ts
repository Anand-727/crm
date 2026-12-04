import express, { type NextFunction, type Request, type Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { AuthService, parseCookies } from './auth.js';
import { CrmRepository } from './repository.js';
import { getAgentStatus, handleAgentChat } from './agent.js';
import type { ContactStatus } from '../shared/types.js';

const SESSION_COOKIE = 'crm_session';

function extractSessionToken(req: Request): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) return cookies[SESSION_COOKIE];
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

export function createApp(db: DatabaseSync) {
  const app = express();
  const repo = new CrmRepository(db);
  const auth = new AuthService(db);
  auth.ensureDefaultUser();

  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // ---------------- Auth ----------------
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = auth.getSessionUser(extractSessionToken(req));
    if (!user) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const { email, password } = req.body ?? {};
      const result = auth.login(String(email ?? ''), String(password ?? ''));
      setSessionCookie(res, result.token);
      res.json({ user: result.user });
    } catch (err) {
      res.status(401).json({ error: (err as Error).message });
    }
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const { name, email, password } = req.body ?? {};
      const result = auth.register(
        String(name ?? ''),
        String(email ?? ''),
        String(password ?? '')
      );
      setSessionCookie(res, result.token);
      res.status(201).json({ user: result.user });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    auth.logout(extractSessionToken(req));
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.status(204).send();
  });

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const user = auth.getSessionUser(extractSessionToken(req));
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    next();
  };

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health' || req.path.startsWith('/auth/')) {
      return next();
    }
    return requireAuth(req, res, next);
  });

  // ---------------- CRM Agent ----------------
  app.get('/api/agent/status', (_req: Request, res: Response) => {
    res.json(getAgentStatus());
  });

  app.post('/api/agent/chat', async (req: Request, res: Response) => {
    try {
      const result = await handleAgentChat(db, req.body ?? {});
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // ---------------- Dashboard ----------------
  app.get('/api/dashboard', (_req: Request, res: Response) => {
    res.json(repo.getDashboardData());
  });

  // ---------------- Organizations ----------------
  app.get('/api/organizations', (req: Request, res: Response) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json(repo.listOrganizations(search));
  });

  app.get('/api/organizations/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const org = repo.getOrganization(id);
    if (!org) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }
    res.json(org);
  });

  app.post('/api/organizations', (req: Request, res: Response) => {
    try {
      const created = repo.createOrganization(req.body);
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/organizations/:id', (req: Request, res: Response) => {
    try {
      const updated = repo.updateOrganization(Number(req.params.id), req.body);
      if (!updated) {
        res.status(404).json({ error: 'Organization not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/organizations/:id', (req: Request, res: Response) => {
    const deleted = repo.deleteOrganization(Number(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }
    res.status(204).send();
  });

  // ---------------- Contacts ----------------
  app.get('/api/contacts', (req: Request, res: Response) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const status =
        typeof req.query.status === 'string' ? (req.query.status as ContactStatus | '') : undefined;
      res.json(repo.listContacts({ search, status }));
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/contacts/:id', (req: Request, res: Response) => {
    const contact = repo.getContact(Number(req.params.id));
    if (!contact) {
      res.status(404).json({ error: 'Contact not found' });
      return;
    }
    res.json(contact);
  });

  app.post('/api/contacts', (req: Request, res: Response) => {
    try {
      const created = repo.createContact(req.body);
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/contacts/:id', (req: Request, res: Response) => {
    try {
      const updated = repo.updateContact(Number(req.params.id), req.body);
      if (!updated) {
        res.status(404).json({ error: 'Contact not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/contacts/:id', (req: Request, res: Response) => {
    const deleted = repo.deleteContact(Number(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Contact not found' });
      return;
    }
    res.status(204).send();
  });

  // ---------------- Deals ----------------
  app.get('/api/deals', (req: Request, res: Response) => {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    res.json(repo.listDeals(search));
  });

  app.get('/api/deals/:id', (req: Request, res: Response) => {
    const deal = repo.getDeal(Number(req.params.id));
    if (!deal) {
      res.status(404).json({ error: 'Deal not found' });
      return;
    }
    res.json(deal);
  });

  app.post('/api/deals', (req: Request, res: Response) => {
    try {
      const created = repo.createDeal(req.body);
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/deals/:id', (req: Request, res: Response) => {
    try {
      const updated = repo.updateDeal(Number(req.params.id), req.body);
      if (!updated) {
        res.status(404).json({ error: 'Deal not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/deals/:id', (req: Request, res: Response) => {
    const deleted = repo.deleteDeal(Number(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Deal not found' });
      return;
    }
    res.status(204).send();
  });

  // ---------------- Activities ----------------
  app.get('/api/activities', (req: Request, res: Response) => {
    const contactId =
      typeof req.query.contactId === 'string' ? Number(req.query.contactId) : undefined;
    const dealId = typeof req.query.dealId === 'string' ? Number(req.query.dealId) : undefined;
    res.json(repo.listActivities({ contactId, dealId }));
  });

  app.post('/api/activities', (req: Request, res: Response) => {
    try {
      const created = repo.createActivity(req.body);
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/activities/:id', (req: Request, res: Response) => {
    try {
      const updated = repo.updateActivity(Number(req.params.id), req.body);
      if (!updated) {
        res.status(404).json({ error: 'Activity not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.delete('/api/activities/:id', (req: Request, res: Response) => {
    const deleted = repo.deleteActivity(Number(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Activity not found' });
      return;
    }
    res.status(204).send();
  });

  return app;
}
