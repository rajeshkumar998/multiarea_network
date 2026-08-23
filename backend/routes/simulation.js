const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const { findShortestPath } = require('../utils/pathfinder');

// POST /api/simulate  { source_device_id, dest_device_id, packet_size_kb }
router.post('/', (req, res) => {
  const { source_device_id, dest_device_id, packet_size_kb } = req.body;
  if (!source_device_id || !dest_device_id) {
    return res.status(400).json({ error: 'source_device_id and dest_device_id are required' });
  }

  const devices = db.prepare('SELECT * FROM devices').all();
  const connections = db.prepare('SELECT * FROM connections').all();

  const source = devices.find(d => d.id === source_device_id);
  const dest = devices.find(d => d.id === dest_device_id);
  if (!source || !dest) return res.status(400).json({ error: 'Invalid source or destination device' });

  const result = findShortestPath(devices, connections, source_device_id, dest_device_id);

  // Transmission delay approximation: packet_size / bandwidth of the slowest (bottleneck) link
  let bottleneckMbps = Infinity;
  result.path.forEach(step => {
    if (step.connection.bandwidth_mbps < bottleneckMbps) bottleneckMbps = step.connection.bandwidth_mbps;
  });
  const size = packet_size_kb || 64; // default 64 KB packet
  const transmissionMs = result.reachable && bottleneckMbps !== Infinity
    ? (size * 8) / (bottleneckMbps * 1000) * 1000 // KB->bits / (Mbps*1000 bits per ms) simplified
    : 0;

  const totalLatency = result.reachable ? +(result.totalLatency + transmissionMs).toFixed(2) : 0;

  const enrichedPath = result.path.map(step => {
    const fromDevice = devices.find(d => d.id === step.from);
    const toDevice = devices.find(d => d.id === step.to);
    return {
      from: { id: fromDevice.id, name: fromDevice.name, type: fromDevice.type, x: fromDevice.x, y: fromDevice.y },
      to: { id: toDevice.id, name: toDevice.name, type: toDevice.type, x: toDevice.x, y: toDevice.y },
      link_type: step.connection.link_type,
      latency_ms: step.connection.latency_ms,
      bandwidth_mbps: step.connection.bandwidth_mbps,
    };
  });

  const logId = uuidv4();
  db.prepare(`INSERT INTO simulation_logs
      (id, source_device_id, dest_device_id, packet_size_kb, path_json, total_latency_ms, total_hops, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      logId,
      source_device_id,
      dest_device_id,
      size,
      JSON.stringify(enrichedPath),
      totalLatency,
      result.hops,
      result.reachable ? 'delivered' : 'unreachable'
    );

  res.json({
    id: logId,
    reachable: result.reachable,
    source: { id: source.id, name: source.name },
    destination: { id: dest.id, name: dest.name },
    hops: result.hops,
    total_latency_ms: totalLatency,
    packet_size_kb: size,
    path: enrichedPath,
  });
});

module.exports = router;
