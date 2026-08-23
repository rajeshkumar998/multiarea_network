const express = require('express');
const router = express.Router();
const db = require('../database/db');

// GET the entire topology in a single call - convenient for the frontend to render everything at once
router.get('/', (req, res) => {
  const areas = db.prepare('SELECT * FROM areas ORDER BY created_at').all();
  const devices = db.prepare('SELECT * FROM devices ORDER BY created_at').all();
  const connections = db.prepare('SELECT * FROM connections ORDER BY created_at').all();
  res.json({ areas, devices, connections });
});

module.exports = router;
