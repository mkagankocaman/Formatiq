import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { ENV } from './config/env';
import apiRouter from './routes/api.routes';

export async function startServer() {
  const app = express();
  const PORT = ENV.PORT;

  // JSON Body Parser with 50MB limit for docx/pdf attachments
  app.use(express.json({ limit: '50mb' }));

  // API Routes
  app.use('/api', apiRouter);

  // Vite Middleware (Dev) / Static Asset Serving (Prod)
  if (ENV.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Formatiq Server] Server running on http://0.0.0.0:${PORT}`);
  });

  return app;
}

export default startServer;
