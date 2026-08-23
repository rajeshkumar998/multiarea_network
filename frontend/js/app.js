(function () {
  const svg = document.getElementById('topoSvg');
  const terminal = document.getElementById('terminal');
  const historyList = document.getElementById('historyList');
  const connStatus = document.getElementById('connStatus');
  const connStatusText = document.getElementById('connStatusText');

  let state = { areas: [], devices: [], connections: [] };
  let linkPickBuffer = []; // for click-to-link on canvas

  const renderer = new TopologyRenderer(svg, {
    onNodeClick: (id) => {
      linkPickBuffer.push(id);
      renderer.setSelected(id);
      if (linkPickBuffer.length === 2) {
        document.getElementById('linkA').value = linkPickBuffer[0];
        document.getElementById('linkB').value = linkPickBuffer[1];
        logLine(`Selected link pair loaded into form: ${nameOf(linkPickBuffer[0])} ↔ ${nameOf(linkPickBuffer[1])}`, 'ok');
        linkPickBuffer = [];
      }
    },
    onNodeDrag: (id, x, y) => {
      Api.updateDevice(id, { x, y }).catch(() => {});
    },
  });

  function nameOf(id) {
    const d = state.devices.find(x => x.id === id);
    return d ? d.name : id;
  }

  function logLine(text, cls = '') {
    const line = document.createElement('div');
    line.className = 'terminal-line' + (cls ? ' ' + cls : '');
    line.textContent = text;
    terminal.appendChild(line);
    terminal.scrollTop = terminal.scrollHeight;
  }

  function fillSelect(sel, items, labelFn) {
    const prevValue = sel.value;
    sel.innerHTML = '';
    items.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = labelFn(item);
      sel.appendChild(opt);
    });
    if (items.some(i => i.id === prevValue)) sel.value = prevValue;
  }

  function refreshSelects() {
    fillSelect(document.getElementById('deviceArea'), state.areas, a => `${a.type} · ${a.name}`);
    fillSelect(document.getElementById('linkA'), state.devices, d => d.name);
    fillSelect(document.getElementById('linkB'), state.devices, d => d.name);
    fillSelect(document.getElementById('simSource'), state.devices, d => d.name);
    fillSelect(document.getElementById('simDest'), state.devices, d => d.name);
  }

  function refreshAreaLegend() {
    const box = document.getElementById('areaLegend');
    box.innerHTML = '';
    state.areas.forEach(a => {
      const chip = document.createElement('div');
      chip.className = 'area-chip';
      const color = a.color || ({ LAN: '#2dd4bf', MAN: '#f59e0b', WAN: '#f43f5e' })[a.type];
      chip.innerHTML = `<span class="sw" style="background:${color}"></span>${a.name}<span class="type">${a.type}</span>`;
      box.appendChild(chip);
    });
  }

  async function reload() {
    try {
      state = await Api.getTopology();
      renderer.setData(state);
      refreshSelects();
      refreshAreaLegend();
      setConn(true);
    } catch (e) {
      setConn(false);
      logLine('Failed to load topology: ' + e.message, 'err');
    }
  }
  window.App = { reload };

  function setConn(ok) {
    connStatus.querySelector('.dot').classList.toggle('err', !ok);
    connStatusText.textContent = ok ? 'live' : 'offline';
  }

  async function refreshHistory() {
    try {
      const logs = await Api.getLogs(15);
      historyList.innerHTML = '';
      logs.forEach(log => {
        const item = document.createElement('div');
        item.className = 'history-item' + (log.status !== 'delivered' ? ' unreachable' : '');
        const src = state.devices.find(d => d.id === log.source_device_id);
        const dst = state.devices.find(d => d.id === log.dest_device_id);
        item.innerHTML = `<span>${src ? src.name : '?'} → ${dst ? dst.name : '?'}</span>
                           <span class="lat">${log.status === 'delivered' ? log.total_latency_ms + 'ms' : 'unreachable'}</span>`;
        historyList.appendChild(item);
      });
    } catch (e) { /* non-fatal */ }
  }

  // ---------------- Form handlers ----------------

  document.getElementById('areaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('areaName').value.trim();
    const type = document.getElementById('areaType').value;
    if (!name) return;
    try {
      await Api.createArea({ name, type });
      document.getElementById('areaName').value = '';
      logLine(`Area created: [${type}] ${name}`, 'ok');
      await reload();
    } catch (err) { logLine('Error: ' + err.message, 'err'); }
  });

  document.getElementById('deviceForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('deviceName').value.trim();
    const type = document.getElementById('deviceType').value;
    const area_id = document.getElementById('deviceArea').value;
    const ip_address = document.getElementById('deviceIp').value.trim();
    if (!name || !area_id) { logLine('Add an area first.', 'err'); return; }
    try {
      const x = 80 + Math.random() * 120;
      const y = 80 + Math.random() * 120;
      await Api.createDevice({ name, type, area_id, ip_address, x, y });
      document.getElementById('deviceName').value = '';
      document.getElementById('deviceIp').value = '';
      logLine(`Device placed: ${name} (${type})`, 'ok');
      await reload();
    } catch (err) { logLine('Error: ' + err.message, 'err'); }
  });

  document.getElementById('linkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const device_a_id = document.getElementById('linkA').value;
    const device_b_id = document.getElementById('linkB').value;
    const link_type = document.getElementById('linkType').value;
    const bandwidth_mbps = parseFloat(document.getElementById('linkBandwidth').value) || 100;
    const latency_ms = parseFloat(document.getElementById('linkLatency').value) || 5;
    if (!device_a_id || !device_b_id) return;
    try {
      await Api.createConnection({ device_a_id, device_b_id, link_type, bandwidth_mbps, latency_ms });
      logLine(`Link created: ${nameOf(device_a_id)} ↔ ${nameOf(device_b_id)} [${link_type}]`, 'ok');
      await reload();
    } catch (err) { logLine('Error: ' + err.message, 'err'); }
  });

  document.getElementById('simForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const source_device_id = document.getElementById('simSource').value;
    const dest_device_id = document.getElementById('simDest').value;
    const packet_size_kb = parseFloat(document.getElementById('simPacketSize').value) || 64;
    if (!source_device_id || !dest_device_id) return;
    if (source_device_id === dest_device_id) { logLine('Source and destination must differ.', 'err'); return; }

    logLine(`$ send --from ${nameOf(source_device_id)} --to ${nameOf(dest_device_id)} --size ${packet_size_kb}KB`);
    try {
      const result = await Api.simulate({ source_device_id, dest_device_id, packet_size_kb });
      if (!result.reachable) {
        logLine(`✖ Destination unreachable — no path exists between the two devices.`, 'err');
        await refreshHistory();
        return;
      }
      logLine(`Route found: ${result.hops} hop(s). Transmitting…`);
      renderer.animatePacket(
        result.path.map(s => ({ from: s.from, to: s.to, link_type: s.link_type })),
        {
          onHop: (i, step) => {
            logLine(`  hop ${i + 1}: ${step.from.name} → ${step.to.name}  [${step.link_type}, ${step.latency_ms}ms]`, 'hop');
          },
          onDone: async () => {
            logLine(`✔ Delivered to ${nameOf(dest_device_id)} — total latency ${result.total_latency_ms}ms`, 'ok');
            await refreshHistory();
          },
        }
      );
    } catch (err) {
      logLine('Error: ' + err.message, 'err');
    }
  });

  document.getElementById('resetSelectionBtn').addEventListener('click', () => {
    linkPickBuffer = [];
    renderer.setSelected(null);
  });
  document.getElementById('reloadBtn').addEventListener('click', reload);

  // ---------------- Boot ----------------
  (async function boot() {
    try {
      await Api.health();
      setConn(true);
    } catch (e) {
      setConn(false);
    }
    await reload();
    await refreshHistory();
    logLine('Topology loaded. Select a source and destination, then send a packet.');
  })();
})();
