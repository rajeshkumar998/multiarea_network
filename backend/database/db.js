const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const DB_PATH = path.join(__dirname, 'network.db');
const dbExisted = fs.existsSync(DB_PATH);

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

// Seed with a demo topology the very first time the DB is created
if (!dbExisted) {
  seedDemoData();
}

function seedDemoData() {
  const { v4: uuidv4 } = require('uuid');

  const insertArea = db.prepare(
    'INSERT INTO areas (id, name, type, description, color) VALUES (?, ?, ?, ?, ?)'
  );
  const insertDevice = db.prepare(
    'INSERT INTO devices (id, area_id, name, type, ip_address, x, y) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertConn = db.prepare(
    'INSERT INTO connections (id, device_a_id, device_b_id, link_type, bandwidth_mbps, latency_ms) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const areaCS = uuidv4();   // LAN - CS Department
  const areaAdmin = uuidv4(); // LAN - Admin Department
  const areaMAN = uuidv4();   // MAN - Campus Core
  const areaWAN = uuidv4();   // WAN - Remote Campus

  insertArea.run(areaCS, 'CS Department', 'LAN', 'Computer Science department LAN', '#6366f1');
  insertArea.run(areaAdmin, 'Admin Block', 'LAN', 'Administration department LAN', '#22c55e');
  insertArea.run(areaMAN, 'Campus Core', 'MAN', 'Metropolitan backbone linking campus buildings', '#f59e0b');
  insertArea.run(areaWAN, 'Remote Campus', 'WAN', 'Remote branch connected over WAN', '#ef4444');

  const devices = {
    csSwitch:   [uuidv4(), areaCS, 'CS-Switch-1', 'Switch', '10.0.1.1', 120, 220],
    csPC1:      [uuidv4(), areaCS, 'CS-PC-1', 'PC', '10.0.1.10', 40, 150],
    csPC2:      [uuidv4(), areaCS, 'CS-PC-2', 'PC', '10.0.1.11', 40, 290],
    csServer:   [uuidv4(), areaCS, 'CS-Server', 'Server', '10.0.1.20', 200, 150],

    adminSwitch:[uuidv4(), areaAdmin, 'Admin-Switch-1', 'Switch', '10.0.2.1', 120, 500],
    adminPC1:   [uuidv4(), areaAdmin, 'Admin-PC-1', 'PC', '10.0.2.10', 40, 430],
    adminPC2:   [uuidv4(), areaAdmin, 'Admin-PC-2', 'PC', '10.0.2.11', 40, 570],

    coreRouterCS:    [uuidv4(), areaMAN, 'Core-Router-CS', 'Router', '172.16.0.1', 420, 220],
    coreRouterAdmin: [uuidv4(), areaMAN, 'Core-Router-Admin', 'Router', '172.16.0.2', 420, 500],
    coreSwitch:      [uuidv4(), areaMAN, 'MAN-Core-Switch', 'Switch', '172.16.0.10', 550, 360],
    firewall:        [uuidv4(), areaMAN, 'Campus-Firewall', 'Firewall', '172.16.0.254', 680, 360],

    wanRouter:  [uuidv4(), areaWAN, 'WAN-Edge-Router', 'Router', '203.0.113.1', 850, 360],
    remoteSwitch:[uuidv4(), areaWAN, 'Remote-Switch', 'Switch', '203.0.113.10', 950, 360],
    remotePC:   [uuidv4(), areaWAN, 'Remote-PC-1', 'PC', '203.0.113.20', 1040, 300],
    remoteServer:[uuidv4(), areaWAN, 'Remote-Server', 'Server', '203.0.113.21', 1040, 420],
  };

  for (const key in devices) insertDevice.run(...devices[key]);

  const conns = [
    [devices.csPC1[0], devices.csSwitch[0], 'Ethernet', 1000, 1],
    [devices.csPC2[0], devices.csSwitch[0], 'Ethernet', 1000, 1],
    [devices.csServer[0], devices.csSwitch[0], 'Ethernet', 1000, 1],
    [devices.csSwitch[0], devices.coreRouterCS[0], 'FiberOptic', 1000, 2],

    [devices.adminPC1[0], devices.adminSwitch[0], 'Ethernet', 1000, 1],
    [devices.adminPC2[0], devices.adminSwitch[0], 'Ethernet', 1000, 1],
    [devices.adminSwitch[0], devices.coreRouterAdmin[0], 'FiberOptic', 1000, 2],

    [devices.coreRouterCS[0], devices.coreSwitch[0], 'FiberOptic', 10000, 1],
    [devices.coreRouterAdmin[0], devices.coreSwitch[0], 'FiberOptic', 10000, 1],
    [devices.coreSwitch[0], devices.firewall[0], 'FiberOptic', 10000, 1],
    [devices.firewall[0], devices.wanRouter[0], 'LeasedLine', 100, 15],

    [devices.wanRouter[0], devices.remoteSwitch[0], 'Satellite', 50, 40],
    [devices.remoteSwitch[0], devices.remotePC[0], 'Ethernet', 1000, 1],
    [devices.remoteSwitch[0], devices.remoteServer[0], 'Ethernet', 1000, 1],
  ];

  for (const c of conns) insertConn.run(uuidv4(), ...c);

  console.log('✔ Seeded demo campus network topology (LAN + MAN + WAN)');
}

module.exports = db;
