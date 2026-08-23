/**
 * TopologyRenderer — draws areas, devices and links onto an SVG canvas,
 * supports dragging devices, click-to-select-and-link, and animates
 * packets traveling along a computed path.
 */
const SVG_NS = 'http://www.w3.org/2000/svg';

const NODE_ICON = {
  PC: '🖥', Server: '🗄', Switch: '⇄', Router: '◈',
  Firewall: '🛡', AccessPoint: '📡', CloudGateway: '☁',
};
const AREA_COLOR = { LAN: '#2dd4bf', MAN: '#f59e0b', WAN: '#f43f5e' };

function el(tag, attrs = {}, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(node);
  return node;
}

class TopologyRenderer {
  constructor(svgEl, { onNodeClick, onNodeDrag } = {}) {
    this.svg = svgEl;
    this.onNodeClick = onNodeClick || (() => {});
    this.onNodeDrag = onNodeDrag || (() => {});
    this.data = { areas: [], devices: [], connections: [] };
    this.selectedNodeId = null;
    this._drag = null;

    this.layerAreas = el('g', { class: 'layer-areas' }, this.svg);
    this.layerLinks = el('g', { class: 'layer-links' }, this.svg);
    this.layerNodes = el('g', { class: 'layer-nodes' }, this.svg);
    this.layerFx = el('g', { class: 'layer-fx' }, this.svg);

    this.svg.addEventListener('mousemove', (e) => this._onMouseMove(e));
    this.svg.addEventListener('mouseup', () => this._onMouseUp());
    this.svg.addEventListener('mouseleave', () => this._onMouseUp());
  }

  setData(data) {
    this.data = data;
    this.render();
  }

  setSelected(id) {
    this.selectedNodeId = id;
    this.render();
  }

  _svgPoint(evt) {
    const rect = this.svg.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  _onMouseMove(evt) {
    if (!this._drag) return;
    const p = this._svgPoint(evt);
    const device = this.data.devices.find(d => d.id === this._drag.id);
    if (!device) return;
    device.x = p.x - this._drag.offsetX;
    device.y = p.y - this._drag.offsetY;
    this.render();
  }

  _onMouseUp() {
    if (this._drag) {
      const device = this.data.devices.find(d => d.id === this._drag.id);
      if (device) this.onNodeDrag(device.id, device.x, device.y);
    }
    this._drag = null;
  }

  render() {
    this.layerAreas.innerHTML = '';
    this.layerLinks.innerHTML = '';
    this.layerNodes.innerHTML = '';
    this._renderAreas();
    this._renderLinks();
    this._renderNodes();
    this._fitCanvas();
  }

  _fitCanvas() {
    let maxX = 900, maxY = 620;
    this.data.devices.forEach(d => { maxX = Math.max(maxX, d.x + 160); maxY = Math.max(maxY, d.y + 140); });
    this.svg.setAttribute('width', maxX);
    this.svg.setAttribute('height', maxY);
  }

  _renderAreas() {
    const grouped = {};
    this.data.devices.forEach(d => {
      grouped[d.area_id] = grouped[d.area_id] || [];
      grouped[d.area_id].push(d);
    });
    this.data.areas.forEach(area => {
      const nodes = grouped[area.id] || [];
      if (nodes.length === 0) return;
      const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
      const pad = 55;
      const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
      const w = Math.max(...xs) - x + pad * 2 - 55, h = Math.max(...ys) - y + pad * 2 - 20;
      const color = area.color || AREA_COLOR[area.type] || '#6d8bff';
      el('rect', {
        x, y, width: Math.max(w, 120), height: Math.max(h, 120),
        rx: 16, class: 'area-band', style: `fill:${color};stroke:${color}`,
      }, this.layerAreas);
      el('text', { x: x + 14, y: y + 22, class: 'area-label', style: `fill:${color}` }, this.layerAreas)
        .textContent = `${area.type} · ${area.name}`;
    });
  }

  _renderLinks() {
    this.data.connections.forEach(conn => {
      const a = this.data.devices.find(d => d.id === conn.device_a_id);
      const b = this.data.devices.find(d => d.id === conn.device_b_id);
      if (!a || !b) return;
      const line = el('line', {
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        class: 'link-line' + (conn.status === 'down' ? ' down' : ''),
        'data-conn-id': conn.id,
      }, this.layerLinks);
      line.addEventListener('click', () => {
        if (confirm(`Remove link ${a.name} ↔ ${b.name} (${conn.link_type})?`)) {
          Api.deleteConnection(conn.id).then(() => window.App.reload());
        }
      });
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      el('text', { x: mx, y: my - 5, class: 'link-label' }, this.layerLinks)
        .textContent = `${conn.link_type} · ${conn.bandwidth_mbps}Mbps · ${conn.latency_ms}ms`;
    });
  }

  _renderNodes() {
    this.data.devices.forEach(dev => {
      const g = el('g', {
        class: 'device-node' + (dev.id === this.selectedNodeId ? ' selected' : '') + (dev.status === 'down' ? ' down' : ''),
        transform: `translate(${dev.x},${dev.y})`,
      }, this.layerNodes);

      el('rect', { x: -28, y: -28, width: 56, height: 56, rx: 12, class: 'node-box' }, g);
      el('text', { class: 'node-icon', y: -2 }, g).textContent = NODE_ICON[dev.type] || '●';
      el('circle', { class: 'node-status-dot', cx: 20, cy: -20, r: 4 }, g);
      el('text', { class: 'node-label', y: 42 }, g).textContent = dev.name;
      if (dev.ip_address) el('text', { class: 'node-ip', y: 54 }, g).textContent = dev.ip_address;

      g.addEventListener('mousedown', (evt) => {
        const p = this._svgPoint(evt);
        this._drag = { id: dev.id, offsetX: p.x - dev.x, offsetY: p.y - dev.y };
      });
      g.addEventListener('click', (evt) => {
        evt.stopPropagation();
        this.onNodeClick(dev.id);
      });

      this._devEl = this._devEl || {};
      this._devEl[dev.id] = g;
    });
  }

  /**
   * Animate a glowing packet traveling hop-by-hop along `path`
   * (array of {from:{x,y}, to:{x,y}, link_type}). Calls onHop(index) as
   * each hop begins and onDone() when the packet arrives (or fails).
   */
  animatePacket(path, { color = '#6d8bff', onHop, onDone, speedPxPerSec = 420 } = {}) {
    this.layerFx.innerHTML = '';
    if (!path || path.length === 0) { onDone && onDone(); return; }

    // draw the full trace path faintly first
    const points = [path[0].from, ...path.map(s => s.to)];
    const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    el('path', { d, class: 'trace-path' }, this.layerFx);

    const dot = el('circle', { r: 7, class: 'packet-dot', style: `fill:${color};color:${color}` }, this.layerFx);

    let hopIndex = 0;
    const runHop = () => {
      if (hopIndex >= path.length) { dot.remove(); onDone && onDone(); return; }
      const step = path[hopIndex];
      onHop && onHop(hopIndex, step);
      const dist = Math.hypot(step.to.x - step.from.x, step.to.y - step.from.y);
      const durationMs = Math.max(250, (dist / speedPxPerSec) * 1000);
      const start = performance.now();

      const frame = (now) => {
        const t = Math.min(1, (now - start) / durationMs);
        const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t; // easeInOutQuad
        const x = step.from.x + (step.to.x - step.from.x) * ease;
        const y = step.from.y + (step.to.y - step.from.y) * ease;
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', y);
        if (t < 1) requestAnimationFrame(frame);
        else { hopIndex++; runHop(); }
      };
      requestAnimationFrame(frame);
    };
    runHop();
  }
}
