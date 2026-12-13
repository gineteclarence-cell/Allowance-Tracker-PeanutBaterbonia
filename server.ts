import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startScheduledJobs } from './src/server/jobs/scheduler.ts';
import allowanceRoutes from './src/server/routes/allowanceRoutes.ts';
import authRoutes from './src/server/routes/authRoutes.ts';
import dashboardRoutes from './src/server/routes/dashboardRoutes.ts';
import expenseRoutes from './src/server/routes/expenseRoutes.ts';
import notificationRoutes from './src/server/routes/notificationRoutes.ts';
import {
  parentLinksRouter,
  publicParentInvitationRouter,
} from './src/server/routes/parentRoutes.ts';
import reportRoutes from './src/server/routes/reportRoutes.ts';
import settingsRoutes from './src/server/routes/settingsRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'allowance-tracker-api' });
});

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/allowances', allowanceRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/parent-links', parentLinksRouter);
app.use('/api/parent-invitations', publicParentInvitationRouter);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);

// 404 handler for unknown API endpoints
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  startScheduledJobs();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Allowance Tracker server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
