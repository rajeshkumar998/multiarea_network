# CampusNet — Multi-Area Campus Network Simulator

A full-stack simulator for **Problem Statement 4**:
*Multi-Area Campus Network Simulator Using LAN, MAN and WAN (Simulating Communication Between Departments, Campus Buildings, and Remote Locations).*

It lets you build a campus network topology out of **LAN** (department/building networks), **MAN**
(the campus backbone connecting buildings) and **WAN** (remote-location) areas, place devices
(PCs, servers, switches, routers, firewalls, access points, cloud gateways), wire them together with
different link types (Ethernet, Fiber, Wireless, Satellite, Leased Line), and then **simulate a packet**
traveling from any source device to any destination. The engine computes the real shortest path with
**Dijkstra's algorithm** (weighted by link latency), animates the packet hop-by-hop on the canvas, and
logs a trace + total latency — just like a simplified Packet Tracer / GNS3.

---

## 1. Project structure

```
campus-network-simulator/
├── backend/                     Node.js + Express REST API
│   ├── server.js                App entry point (serves API + the built frontend)
│   ├── package.json
│   ├── database/
│   │   ├── schema.sql           SQLite schema (areas, devices, connections, simulation_logs)
│   │   ├── db.js                DB connection + first-run demo topology seed
│   │   └── network.db           Created automatically on first run (SQLite file)
│   ├── routes/
│   │   ├── areas.js             CRUD for LAN/MAN/WAN areas
│   │   ├── devices.js           CRUD for devices
│   │   ├── connections.js       CRUD for links between devices
│   │   ├── simulation.js        POST /api/simulate — runs the routing engine
│   │   ├── logs.js              GET/DELETE simulation history
│   │   └── topology.js          GET the whole graph in one call
│   └── utils/
│       └── pathfinder.js        Dijkstra shortest-path implementation
│
├── frontend/                    Static single-page app (no build step needed)
│   ├── index.html
│   ├── css/style.css            Dark "network operations center" theme
│   └── js/
│       ├── api.js               fetch() wrapper for the REST API
│       ├── canvas.js            SVG topology renderer + packet animation engine
│       └── app.js               UI wiring: forms, state, terminal console
│
└── README.md                    You are here
```

## 2. How it works

- **Areas** are drawn as dashed, color-coded zones on the canvas — teal for LAN, amber for MAN,
  rose for WAN — and every device you place belongs to one area.
- **Devices** can be dragged around the canvas; positions are saved automatically.
- **Links** connect two devices and carry a `link_type`, `bandwidth_mbps` and `latency_ms`. You can
  create a link either from the sidebar form, or by clicking two devices on the canvas in sequence
  (their IDs auto-fill into the link form).
- **Simulate Traffic** picks a source and destination device anywhere in the topology (even across
  LAN → MAN → WAN). The backend runs Dijkstra's algorithm over the live graph (edge weight = link
  latency) to find the shortest path, computes an approximate transmission delay from the packet
  size and the path's bottleneck bandwidth, and returns the full hop list. The frontend then animates
  a glowing packet traveling along that exact path on the canvas, printing each hop into the
  **Trace Console** (a terminal-style log) in real time, and finally logs the run to **History**.
- If no path exists (e.g. a link is down or areas aren't connected), the console reports the
  destination as unreachable instead of animating a route.
- The app ships with a **seeded demo topology** (CS Department LAN, Admin Block LAN, a Campus Core
  MAN, and a Remote Campus WAN) so you can try a simulation immediately after first run.

## 3. Setup & run

Requires **Node.js 18+**.

```bash
cd backend
npm install
npm start
```

Then open **http://localhost:5000** in your browser. The Express server serves both the API
(`/api/...`) and the frontend static files, so you only need to run one process.

> First run automatically creates `backend/database/network.db` (SQLite) and seeds it with the demo
> topology described above. Delete that file if you want to start from a completely empty canvas.

For auto-reload during development:

```bash
npm run dev   # uses nodemon, restarts the server on file changes
```

## 4. REST API reference

| Method | Endpoint                | Description                                   |
|--------|--------------------------|------------------------------------------------|
| GET    | `/api/topology`          | Full graph: areas + devices + connections      |
| GET/POST | `/api/areas`            | List / create an area (LAN, MAN, WAN)          |
| PUT/DELETE | `/api/areas/:id`       | Update / delete an area                        |
| GET/POST | `/api/devices`          | List / create a device                         |
| PUT/DELETE | `/api/devices/:id`     | Update (incl. drag position) / delete a device |
| GET/POST | `/api/connections`      | List / create a link between two devices       |
| PUT/DELETE | `/api/connections/:id` | Update (e.g. bring link down) / delete a link  |
| POST   | `/api/simulate`          | `{ source_device_id, dest_device_id, packet_size_kb }` → routed path + latency |
| GET/DELETE | `/api/logs`            | Simulation history / clear history             |

## 5. Extending it

- **Bring a link down**: `PUT /api/connections/:id` with `{ "status": "down" }` — the pathfinder will
  automatically route around it (or report unreachable), which is a good way to demonstrate WAN
  failover behavior.
- **Add more link types or device types**: extend the `CHECK` constraints in `schema.sql` and the
  matching option lists in `index.html`.
- **Swap SQLite for another database**: only `backend/database/db.js` and the `better-sqlite3` calls
  in the route files need to change — the rest of the app talks to `db.prepare(...).run/get/all(...)`.

## 6. Suggested demo flow for evaluation

1. Open the app — the seeded demo topology loads (2 LANs, 1 MAN, 1 WAN, 14 devices).
2. Point out the color-coded area zones and mixed link types (Ethernet inside buildings, Fiber to the
   core, a Leased Line to the firewall, Satellite out to the remote campus).
3. Run **Simulate Traffic**: `CS-PC-1 → Remote-Server`. Watch the packet cross LAN → MAN → WAN with
   the trace console printing each hop and the final end-to-end latency.
4. Add a new department (Area), place a couple of devices, wire them into the MAN core router, and
   simulate traffic to/from the new department to show the topology is fully editable, not hardcoded.
