import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const express = require('express');

const app = express();
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true, envVercel: !!process.env.VERCEL, time: new Date().toISOString() });
});

app.all('*', (req, res) => {
  res.status(200).json({ ok: true, path: req.path, method: req.method });
});

export default function handler(req, res) {
  return app(req, res);
}
