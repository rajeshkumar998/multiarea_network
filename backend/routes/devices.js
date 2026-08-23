const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');

const VALID_TYPES = ['PC', 'Server', 'Switch', 'Router', 'Firewall', 'AccessPoint', 'CloudGateway'];

// GET all devices
router.get('/', (req, res) => {
  const devices = db.prepare('SELECT * FROM devices ORDER BY created_at').all();
  res.json(devices);
});

// POST create device
router.post('/', (req, res) => {
  const { area_id, name, type, ip_address, x, y } = req.body;
  if (!area_id || !name || !type) {
    return res.status(400).json({ error: 'area_id, name and type are required' });
  }
  if (!VALID_TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of ${VALID_TYPES.join(', ')}` });
  }
  const area = db.prepare('SELECT * FROM areas WHERE id = ?').get(area_id);
  if (!area) return res.status(400).json({ error: 'area_id does not exist' });

  const id = uuidv4();
  db.prepare('INSERT INTO devices (id, area_id, name, type, ip_address, x, y) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, area_id, name, type, ip_address || null, x || 0, y || 0);

  res.status(201).json(db.prepare('SELECT * FROM devices WHERE id = ?').get(id));
});

// PUT update device (also used for dragging position, renaming, toggling status)
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Device not found' });

  const { name, ip_address, x, y, status } = req.body;
  db.prepare('UPDATE devices SET name = ?, ip_address = ?, x = ?, y = ?, status = ? WHERE id = ?')
    .run(
      name ?? existing.name,
      ip_address ?? existing.ip_address,
      x ?? existing.x,
      y ?? existing.y,
      status ?? existing.status,
      req.params.id
    );

  res.json(db.prepare('SELECT * FROM devices WHERE id = ?').get(req.params.id));
});

// DELETE device
router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM devices WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Device not found' });
  res.json({ success: true });
});

module.exports = router;
