import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import generateGameHandler from './api/generate-game';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '5mb' }));

// Delega a rota local de desenvolvimento para a mesma função serverless usada no Vercel
app.all('/api/generate-game', (req, res) => {
  return generateGameHandler(req as any, res as any);
});

app.use('/api', (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err) return next();
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'O texto enviado é grande demais para o servidor processar.' });
  }
  return res.status(err.status || 500).json({ error: err.message || 'Erro interno no servidor.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
