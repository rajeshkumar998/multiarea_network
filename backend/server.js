const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ---- API routes ----
app.use('/api/areas', require('./routes/areas'));
app.use('/api/devices', require('./routes/devices'));
app.use('/api/connections', require('./routes/connections'));
app.use('/api/simulate', require('./routes/simulation'));
app.use('/api/logs', require('./routes/logs'));
app.use('/api/topology', require('./routes/topology'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Campus Network Simulator API is running' });
});

// ---- Serve the frontend (static files) ----
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONTEND_DIR));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🌐  Campus Network Simulator running at http://localhost:${PORT}\n`);
});
