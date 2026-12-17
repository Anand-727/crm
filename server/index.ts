import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createDatabase } from './db.js';
import { seedDatabase } from './seed.js';
import { createApp } from './app.js';

async function startServer() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }

  const db = createDatabase();
  const seeded = seedDatabase(db);
  if (seeded) {
    console.log('Seeded SQLite database with sample CRM data.');
  }

  const app = createApp(db);
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT ?? 5173);
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        hmr: { server: httpServer },
        watch: {
          ignored: ['**/*.sqlite', '**/*.sqlite-*', '**/*.db', '**/*.db-*', '**/dist/**'],
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Personal CRM running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Personal CRM:', err);
  process.exit(1);
});
