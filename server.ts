import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import { getDb } from './server/db';
import { createApiApp } from './server/app';

const PORT = Number(process.env.PORT) || 3000;
// Set HOST=127.0.0.1 to keep the app reachable from this computer only.
const HOST = process.env.HOST || '0.0.0.0';

async function startServer() {
  // Initialize SQLite database & seed deterministic world on boot
  getDb();

  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`RYDreamer's Dream Spaces server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
