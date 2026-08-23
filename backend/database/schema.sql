-- ===================================================================
-- Multi-Area Campus Network Simulator - Database Schema
-- Areas represent LAN (department), MAN (campus buildings) or WAN (remote)
-- ===================================================================

CREATE TABLE IF NOT EXISTS areas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('LAN', 'MAN', 'WAN')),
    description TEXT,
    color TEXT DEFAULT '#6366f1',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS devices (
    id TEXT PRIMARY KEY,
    area_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('PC','Server','Switch','Router','Firewall','AccessPoint','CloudGateway')),
    ip_address TEXT,
    x REAL DEFAULT 0,
    y REAL DEFAULT 0,
    status TEXT DEFAULT 'up' CHECK(status IN ('up','down')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (area_id) REFERENCES areas(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    device_a_id TEXT NOT NULL,
    device_b_id TEXT NOT NULL,
    link_type TEXT NOT NULL CHECK(link_type IN ('Ethernet','FiberOptic','Wireless','Satellite','LeasedLine')),
    bandwidth_mbps REAL NOT NULL DEFAULT 100,
    latency_ms REAL NOT NULL DEFAULT 5,
    status TEXT DEFAULT 'up' CHECK(status IN ('up','down')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (device_a_id) REFERENCES devices(id) ON DELETE CASCADE,
    FOREIGN KEY (device_b_id) REFERENCES devices(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS simulation_logs (
    id TEXT PRIMARY KEY,
    source_device_id TEXT NOT NULL,
    dest_device_id TEXT NOT NULL,
    packet_size_kb REAL NOT NULL,
    path_json TEXT NOT NULL,
    total_latency_ms REAL NOT NULL,
    total_hops INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('delivered','unreachable')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_devices_area ON devices(area_id);
CREATE INDEX IF NOT EXISTS idx_connections_a ON connections(device_a_id);
CREATE INDEX IF NOT EXISTS idx_connections_b ON connections(device_b_id);
