import dotenv from 'dotenv';
import { createApiApp } from './app';

dotenv.config();

const PORT = Number(process.env.PORT || 4000);
const app = createApiApp();

app.get('/', (_req, res) => {
  res.json({ service: 'Tasky API', status: 'ok', health: '/api/health' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Tasky backend API listening on http://localhost:${PORT}`);
});
