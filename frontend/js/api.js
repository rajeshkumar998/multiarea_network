/**
 * Thin wrapper around the CampusNet backend REST API.
 * Change API_BASE if the backend runs on a different host/port.
 */
const API_BASE = window.CAMPUSNET_API_BASE ||
  (window.location.hostname.endsWith('github.io')
    ? 'http://localhost:5000/api'
    : '/api');

async function request(method, url, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(API_BASE + url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

const Api = {
  health: () => request('GET', '/health'),

  getTopology: () => request('GET', '/topology'),

  // Areas
  listAreas: () => request('GET', '/areas'),
  createArea: (payload) => request('POST', '/areas', payload),
  updateArea: (id, payload) => request('PUT', `/areas/${id}`, payload),
  deleteArea: (id) => request('DELETE', `/areas/${id}`),

  // Devices
  listDevices: () => request('GET', '/devices'),
  createDevice: (payload) => request('POST', '/devices', payload),
  updateDevice: (id, payload) => request('PUT', `/devices/${id}`, payload),
  deleteDevice: (id) => request('DELETE', `/devices/${id}`),

  // Connections
  listConnections: () => request('GET', '/connections'),
  createConnection: (payload) => request('POST', '/connections', payload),
  updateConnection: (id, payload) => request('PUT', `/connections/${id}`, payload),
  deleteConnection: (id) => request('DELETE', `/connections/${id}`),

  // Simulation
  simulate: (payload) => request('POST', '/simulate', payload),

  // Logs
  getLogs: (limit = 20) => request('GET', `/logs?limit=${limit}`),
  clearLogs: () => request('DELETE', '/logs'),
};
