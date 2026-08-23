/**
 * Dijkstra's shortest-path algorithm over the network graph.
 * "Cost" of an edge = its latency in ms (lower latency = preferred path),
 * which mirrors how real routers choose paths based on link metrics.
 */
function findShortestPath(devices, connections, sourceId, destId) {
  const graph = new Map();
  devices.forEach(d => graph.set(d.id, []));

  connections
    .filter(c => c.status === 'up')
    .forEach(c => {
      graph.get(c.device_a_id)?.push({ to: c.device_b_id, weight: c.latency_ms, conn: c });
      graph.get(c.device_b_id)?.push({ to: c.device_a_id, weight: c.latency_ms, conn: c });
    });

  const dist = new Map();
  const prev = new Map();
  const visited = new Set();
  devices.forEach(d => dist.set(d.id, Infinity));
  dist.set(sourceId, 0);

  const queue = new Set(devices.map(d => d.id));

  while (queue.size > 0) {
    // pick unvisited node with smallest distance
    let u = null;
    let best = Infinity;
    for (const id of queue) {
      if (dist.get(id) < best) {
        best = dist.get(id);
        u = id;
      }
    }
    if (u === null) break; // remaining nodes are unreachable
    queue.delete(u);
    visited.add(u);

    if (u === destId) break;

    const neighbors = graph.get(u) || [];
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const alt = dist.get(u) + edge.weight;
      if (alt < dist.get(edge.to)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, { node: u, conn: edge.conn });
      }
    }
  }

  if (dist.get(destId) === Infinity) {
    return { reachable: false, path: [], totalLatency: 0, hops: 0 };
  }

  // reconstruct path
  const path = [];
  let cur = destId;
  while (cur !== sourceId) {
    const step = prev.get(cur);
    if (!step) break;
    path.unshift({ from: step.node, to: cur, connection: step.conn });
    cur = step.node;
  }

  return {
    reachable: true,
    path,
    totalLatency: dist.get(destId),
    hops: path.length,
  };
}

module.exports = { findShortestPath };
