import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getDb, DB_PATH } from './db.js';
import { searchRouter } from './routes/search.js';
import { requestsRouter } from './routes/requests.js';
import { stockRouter } from './routes/stock.js';
import { adminRouter } from './routes/admin.js';
import type { PersonaRole } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

declare global {
  namespace Express {
    interface Request {
      personaId: PersonaRole;
    }
  }
}

const VALID_PERSONAS = new Set<PersonaRole>(['engineer', 'holder', 'admin']);

export function createApp(): express.Express {
  const db = getDb();
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Demo-only persona header (NOT real authentication)
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const header = String(req.header('X-Persona-Id') ?? 'engineer').toLowerCase() as PersonaRole;
    req.personaId = VALID_PERSONAS.has(header) ? header : 'engineer';
    next();
  });

  app.get('/api/health', (req: Request, res: Response) => {
    const holders = (db.prepare('SELECT COUNT(*) as c FROM holders').get() as { c: number }).c;
    const parts = (db.prepare('SELECT COUNT(*) as c FROM parts').get() as { c: number }).c;
    const stock = (db.prepare('SELECT COUNT(*) as c FROM stock').get() as { c: number }).c;

    res.json({
      status: 'ok',
      service: 'partrescue-server',
      persona: req.personaId,
      aiEnabled: Boolean(process.env.ANTHROPIC_API_KEY),
      simulated: true,
      db: {
        path: path.basename(DB_PATH),
        holders,
        parts,
        stock,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', searchRouter);
  app.use('/api', requestsRouter);
  app.use('/api', stockRouter);
  app.use('/api', adminRouter);

  // Production static serving (client/dist served by Express)
  const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('/{*splat}', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile('index.html', { root: clientDist, dotfiles: 'allow' });
    });
  }

  return app;
}

const PORT = Number(process.env.PORT ?? 3001);
const app = createApp();
app.listen(PORT, () => {
  console.log(`PartRescue server running on http://localhost:${PORT}`);
});
