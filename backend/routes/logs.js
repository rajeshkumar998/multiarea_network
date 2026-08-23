const express = require('express');
const router = express.Router();
const db = require('../database/db');

// GET simulation history (latest first)
router.get('/', (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const rows = db.prepare('SELECT * FROM simulation_logs ORDER BY created_at DESC LIMIT ?').all(limit);
  const logs = rows.map(r => ({ ...r, path_json: JSON.parse(r.path_json) }));
  res.json(logs);
});

// DELETE clear history
router.delete('/', (req, res) => {
  db.prepare('DELETE FROM simulation_logs').run();
  res.json({ success: true });
});

module.exports = router;
