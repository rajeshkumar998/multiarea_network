const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');

const VALID_LINKS = ['Ethernet', 'FiberOptic', 'Wireless', 'Satellite', 'LeasedLine'];

// GET all connections
router.get('/', (req, res) => {
  const conns = db.prepare('SELECT * FROM connections ORDER BY created_at').all();
  res.json(conns);
});

// POST create connection
router.post('/', (req, res) => {
  const { device_a_id, device_b_id, link_type, bandwidth_mbps, latency_ms } = req.body;
  if (!device_a_id || !device_b_id || !link_type) {
    return res.status(400).json({ error: 'device_a_id, device_b_id and link_type are required' });
  }
  if (device_a_id === device_b_id) {
    return res.status(400).json({ error: 'Cannot connect a device to itself' });
  }
  if (!VALID_LINKS.includes(link_type)) {
    return res.status(400).json({ error: `link_type must be one of ${VALID_LINKS.join(', ')}` });
  }
  const a = db.prepare('SELECT * FROM devices WHERE id = ?').get(device_a_id);
  const b = db.prepare('SELECT * FROM devices WHERE id = ?').get(device_b_id);
  if (!a || !b) return res.status(400).json({ error: 'Both devices must exist' });

  const id = uuidv4();
  db.prepare(`INSERT INTO connections (id, device_a_id, device_b_id, link_type, bandwidth_mbps, latency_ms)
              VALUES (?, ?, ?, ?, ?, ?)`)
    .run(id, device_a_id, device_b_id, link_type, bandwidth_mbps || 100, latency_ms || 5);

  res.status(201).json(db.prepare('SELECT * FROM connections WHERE id = ?').get(id));
});

// PUT update connection (e.g. bring link up/down, change bandwidth)
router.put('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Connection not found' });

  const { link_type, bandwidth_mbps, latency_ms, status } = req.body;
  db.prepare(`UPDATE connections SET link_type = ?, bandwidth_mbps = ?, latency_ms = ?, status = ? WHERE id = ?`)
    .run(
      link_type ?? existing.link_type,
      bandwidth_mbps ?? existing.bandwidth_mbps,
      latency_ms ?? existing.latency_ms,
      status ?? existing.status,
      req.params.id
    );

  res.json(db.prepare('SELECT * FROM connections WHERE id = ?').get(req.params.id));
});

// DELETE connection
router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM connections WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Connection not found' });
  res.json({ success: true });
});

module.exports = router;
