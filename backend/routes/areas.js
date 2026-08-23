const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');

// GET all areas
router.get('/', (req, res) => {
  const areas = db.prepare('SELECT * FROM areas ORDER BY created_at').all();
  res.json(areas);
});

// POST create area
router.post('/', (req, res) => {
  const { name, type, description, color } = req.body;
  if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
  if (!['LAN', 'MAN', 'WAN'].includes(type)) return res.status(400).json({ error: 'type must be LAN, MAN or WAN' });

  const id = uuidv4();
  db.prepare('INSERT INTO areas (id, name, type, description, color) VALUES (?, ?, ?, ?, ?)')
    .run(id, name, type, description || '', color || '#6366f1');

  res.status(201).json(db.prepare('SELECT * FROM areas WHERE id = ?').get(id));
});

// PUT update area
router.put('/:id', (req, res) => {
  const { name, description, color } = req.body;
  const existing = db.prepare('SELECT * FROM areas WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Area not found' });

  db.prepare('UPDATE areas SET name = ?, description = ?, color = ? WHERE id = ?')
    .run(name ?? existing.name, description ?? existing.description, color ?? existing.color, req.params.id);

  res.json(db.prepare('SELECT * FROM areas WHERE id = ?').get(req.params.id));
});

// DELETE area (cascades to devices/connections)
router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM areas WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Area not found' });
  res.json({ success: true });
});

module.exports = router;
