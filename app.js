/* ============================================================
   AI-DRIVEN FAIR NETWORK ROUTING — APPLICATION LOGIC
   ============================================================ */

'use strict';

// Registry of all Chart instances for post-navigation resize
const allCharts = [];
function mkChart(el, config) {
  const c = new Chart(el, config);
  allCharts.push(c);
  return c;
}

// ─── CHART.JS GLOBAL DEFAULTS ────────────────────────────
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.font.size = 11;

const NEON = {
  blue:   '#00d4ff', purple: '#a855f7', green:  '#00ff88',
  orange: '#ff6b35', red:    '#ff2d55', yellow: '#ffd60a'
};

const glassPlugin = {
  id: 'glassBackground',
  beforeDraw(chart) {
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillRect(0, 0, chart.width, chart.height);
    ctx.restore();
  }
};
Chart.register(glassPlugin);

// ─── NAVIGATION ───────────────────────────────────────────
const navItems = document.querySelectorAll('.nav-item[data-screen]');
const screens  = document.querySelectorAll('.screen');

function navigateTo(screenId) {
  screens.forEach(s => s.classList.remove('active'));
  navItems.forEach(n => n.classList.remove('active'));
  const target = document.getElementById('screen-' + screenId);
  if (target) target.classList.add('active');
  const navItem = document.querySelector(`.nav-item[data-screen="${screenId}"]`);
  if (navItem) navItem.classList.add('active');
  initScreenOnce(screenId);
  // Resize all charts after the browser has painted the newly visible screen
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      allCharts.forEach(c => { try { c.resize(); } catch(e){} });
    });
  });
}
window.navigateTo = navigateTo;

navItems.forEach(item => {
  item.addEventListener('click', () => navigateTo(item.dataset.screen));
});

// ─── CLOCK ────────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  const pad = n => String(n).padStart(2,'0');
  document.getElementById('hdr-clock').textContent =
    `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}
setInterval(updateClock, 1000);
updateClock();

// ─── TOOLTIP ──────────────────────────────────────────────
const tooltip = document.getElementById('tooltip');
function showTooltip(e, html) {
  tooltip.innerHTML = html;
  tooltip.style.display = 'block';
  tooltip.style.left = (e.clientX + 12) + 'px';
  tooltip.style.top  = (e.clientY + 12) + 'px';
}
function hideTooltip() { tooltip.style.display = 'none'; }

// ─── CHART FACTORY HELPERS ────────────────────────────────
function makeGradient(ctx, color1, color2, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h || 200);
  g.addColorStop(0, color1);
  g.addColorStop(1, color2);
  return g;
}

function lineChartDefaults(labels, datasets) {
  return {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
      interaction: { intersect: false, mode: 'index' },
      plugins: { legend: { display: datasets.length > 1, labels: { boxWidth: 10, padding: 12 } }, tooltip: { backgroundColor: 'rgba(8,11,20,0.95)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1, padding: 10 } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { maxTicksLimit: 8 } },
        y: { grid: { color: 'rgba(255,255,255,0.04)' }, beginAtZero: false }
      }
    }
  };
}

// ─── INIT TRACKER (render each chart only once) ───────────
const initialized = new Set();
function initScreenOnce(id) {
  if (initialized.has(id)) return;
  initialized.add(id);
  const inits = { dashboard: initDashboard, topology: initTopology, 'ai-routing': initAIRouting, fairness: initFairness, bigdata: initBigData, alerts: initAlerts, 'model-perf': initModelPerf };
  if (inits[id]) inits[id]();
}

// ══════════════════════════════════════════════════════════
//  SCREEN 1: DASHBOARD
// ══════════════════════════════════════════════════════════
let trafficChart = null;
const trafficData = Array.from({length: 30}, () => +(Math.random()*10+18).toFixed(1));
const trafficLabels = Array.from({length: 30}, (_,i) => `-${30-i}s`);

function initDashboard() {
  // Real-time traffic chart
  const ctx = document.getElementById('chart-traffic').getContext('2d');
  const grad = makeGradient(ctx, 'rgba(0,212,255,0.3)', 'rgba(0,212,255,0)', 200);
  trafficChart = mkChart(ctx, lineChartDefaults(trafficLabels, [{
    label: 'Traffic (Gbps)', data: [...trafficData],
    borderColor: NEON.blue, backgroundColor: grad,
    borderWidth: 2, fill: true, tension: 0.4,
    pointRadius: 0, pointHoverRadius: 4, pointHoverBackgroundColor: NEON.blue
  }, {
    label: 'AI-Optimized',
    data: trafficData.map(v => +(v * 0.82).toFixed(1)),
    borderColor: NEON.green, backgroundColor: 'transparent',
    borderWidth: 1.5, borderDash: [4,3], fill: false, tension: 0.4, pointRadius: 0
  }]));

  // Gauge
  drawGauge('chart-gauge', 0.923);

  // Mini network canvas
  drawMiniNetwork();

  // Real-time updates
  setInterval(() => {
    const v = +(Math.random()*10+18).toFixed(1);
    trafficData.push(v);
    trafficData.shift();
    trafficChart.data.datasets[0].data = [...trafficData];
    trafficChart.data.datasets[1].data = trafficData.map(x => +(x*0.82).toFixed(1));
    trafficChart.update('none');
    document.getElementById('kpi-bw').textContent = v.toFixed(1);
    document.getElementById('kpi-users').textContent = (1200 + Math.floor(Math.random()*100)).toLocaleString();
    document.getElementById('kpi-latency').textContent = (16+Math.random()*6).toFixed(1);
  }, 1500);
}

// ─── GAUGE DRAW ───────────────────────────────────────────
function drawGauge(canvasId, value) {
  const el = document.getElementById(canvasId);
  if (!el) return;
  const ctx = el.getContext('2d');
  const cx = el.width / 2, cy = el.height * 0.82;
  const r = Math.min(el.width, el.height) * 0.52;
  const startAngle = Math.PI, endAngle = 2 * Math.PI;
  const valueAngle = startAngle + value * Math.PI;
  ctx.clearRect(0, 0, el.width, el.height);

  // Track
  ctx.beginPath(); ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();

  // Value arc
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, NEON.red); grad.addColorStop(0.5, NEON.yellow); grad.addColorStop(1, NEON.green);
  ctx.beginPath(); ctx.arc(cx, cy, r, startAngle, valueAngle);
  ctx.strokeStyle = grad; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.stroke();

  // Ticks
  [0, 0.25, 0.5, 0.75, 1].forEach(t => {
    const a = startAngle + t * Math.PI;
    const ix = cx + (r - 16) * Math.cos(a), iy = cy + (r - 16) * Math.sin(a);
    const ox = cx + (r + 4)  * Math.cos(a), oy = cy + (r + 4)  * Math.sin(a);
    ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ox, oy);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.5; ctx.stroke();
  });

  // Needle
  const na = valueAngle;
  ctx.beginPath();
  ctx.moveTo(cx + (r - 22) * Math.cos(na), cy + (r - 22) * Math.sin(na));
  ctx.lineTo(cx - 10 * Math.cos(na), cy - 10 * Math.sin(na));
  ctx.strokeStyle = 'white'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = 'white'; ctx.fill();
}

// ─── MINI NETWORK CANVAS ──────────────────────────────────
function drawMiniNetwork() {
  const canvas = document.getElementById('mini-network');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  const nodes = [
    {x:0.12,y:0.5,label:'C1',color:NEON.green,r:10},
    {x:0.3, y:0.2,label:'R1',color:NEON.blue, r:12},
    {x:0.3, y:0.8,label:'R2',color:NEON.blue, r:12},
    {x:0.55,y:0.5,label:'R3',color:NEON.purple,r:14},
    {x:0.75,y:0.25,label:'R4',color:NEON.orange,r:12},
    {x:0.75,y:0.75,label:'R5',color:NEON.orange,r:12},
    {x:0.92,y:0.5,label:'S1',color:NEON.green,r:10},
  ];
  const edges = [
    {s:0,t:1,load:0.3,ai:true},{s:0,t:2,load:0.7},{s:1,t:3,load:0.2,ai:true},
    {s:2,t:3,load:0.9},{s:3,t:4,load:0.4,ai:true},{s:3,t:5,load:0.6},
    {s:4,t:6,load:0.3,ai:true},{s:5,t:6,load:0.7}
  ];

  const W = canvas.width, H = canvas.height || 160;
  canvas.height = H;

  // Animated packets on AI route
  let packets = [{progress:0,edge:0},{progress:0.4,edge:2},{progress:0.7,edge:4},{progress:0.2,edge:6}];

  function draw() {
    ctx.clearRect(0,0,W,H);
    // Edges
    edges.forEach(e => {
      const s = nodes[e.s], t = nodes[e.t];
      ctx.beginPath();
      ctx.moveTo(s.x*W, s.y*H); ctx.lineTo(t.x*W, t.y*H);
      const loadColor = e.load < 0.5 ? NEON.green : e.load < 0.8 ? NEON.yellow : NEON.red;
      ctx.strokeStyle = e.ai ? 'rgba(0,212,255,0.6)' : loadColor.replace(')',',0.4)').replace('rgb','rgba');
      ctx.lineWidth = e.ai ? 2.5 : 1.5;
      if (e.ai) { ctx.shadowColor = NEON.blue; ctx.shadowBlur = 6; }
      ctx.stroke(); ctx.shadowBlur = 0;
    });
    // Packets on AI route
    packets.forEach(p => {
      const e = edges[p.edge];
      if (!e) return;
      const s = nodes[e.s], t = nodes[e.t];
      const px = (s.x + (t.x - s.x)*p.progress)*W;
      const py = (s.y + (t.y - s.y)*p.progress)*H;
      ctx.beginPath(); ctx.arc(px,py,4,0,Math.PI*2);
      ctx.fillStyle = NEON.blue; ctx.shadowColor = NEON.blue; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0;
      p.progress += 0.012; if (p.progress > 1) p.progress = 0;
    });
    // Nodes
    nodes.forEach(n => {
      ctx.beginPath(); ctx.arc(n.x*W,n.y*H,n.r,0,Math.PI*2);
      ctx.fillStyle = n.color.replace(')',',0.15)').replace('rgb','rgba');
      ctx.strokeStyle = n.color; ctx.lineWidth = 2;
      ctx.shadowColor = n.color; ctx.shadowBlur = 10; ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = '#f1f5f9'; ctx.font = '8px JetBrains Mono,monospace'; ctx.textAlign = 'center';
      ctx.fillText(n.label, n.x*W, n.y*H+3);
    });
    requestAnimationFrame(draw);
  }
  draw();
}

// ══════════════════════════════════════════════════════════
//  SCREEN 2: TOPOLOGY (D3)
// ══════════════════════════════════════════════════════════
function initTopology() {
  const container = document.getElementById('topo-panel');
  const W = container.clientWidth, H = container.clientHeight || 520;
  const svg = d3.select(container).append('svg').attr('width',W).attr('height',H);

  // Gradient & filter defs
  const defs = svg.append('defs');
  ['blue','green','orange','purple'].forEach(n => {
    const c = {blue:NEON.blue,green:NEON.green,orange:NEON.orange,purple:NEON.purple}[n];
    const g = defs.append('radialGradient').attr('id','g-'+n).attr('cx','50%').attr('cy','50%').attr('r','50%');
    g.append('stop').attr('offset','0%').attr('stop-color',c).attr('stop-opacity',0.3);
    g.append('stop').attr('offset','100%').attr('stop-color',c).attr('stop-opacity',0.05);
  });
  const glow = defs.append('filter').attr('id','glow');
  glow.append('feGaussianBlur').attr('stdDeviation','3').attr('result','coloredBlur');
  const merge = glow.append('feMerge');
  merge.append('feMergeNode').attr('in','coloredBlur');
  merge.append('feMergeNode').attr('in','SourceGraphic');

  const topoNodes = [
    {id:'C1',type:'client',color:NEON.green, fx:null,fy:null},
    {id:'C2',type:'client',color:NEON.green, fx:null,fy:null},
    {id:'C3',type:'client',color:NEON.green, fx:null,fy:null},
    {id:'R1',type:'router',color:NEON.blue,  fx:null,fy:null},
    {id:'R2',type:'router',color:NEON.blue,  fx:null,fy:null},
    {id:'R3',type:'router',color:NEON.blue,  fx:null,fy:null},
    {id:'R4',type:'router',color:NEON.orange,fx:null,fy:null},
    {id:'CR',type:'core',  color:NEON.purple,fx:W/2, fy:H/2},
    {id:'S1',type:'server',color:NEON.green, fx:null,fy:null},
    {id:'S2',type:'server',color:NEON.green, fx:null,fy:null},
  ];

  const topoLinks = [
    {source:'C1',target:'R1',load:0.3,ai:true},
    {source:'C2',target:'R1',load:0.5,ai:false},
    {source:'C3',target:'R2',load:0.7,ai:false},
    {source:'R1',target:'CR',load:0.35,ai:true},
    {source:'R2',target:'R4',load:0.88,ai:false},
    {source:'R3',target:'CR',load:0.45,ai:true},
    {source:'R4',target:'CR',load:0.88,ai:false},
    {source:'CR',target:'S1',load:0.4,ai:true},
    {source:'CR',target:'S2',load:0.6,ai:false},
    {source:'R1',target:'R3',load:0.3,ai:true},
  ];

  function linkColor(d) {
    if (d.ai) return NEON.blue;
    return d.load < 0.5 ? NEON.green : d.load < 0.8 ? NEON.yellow : NEON.red;
  }

  const sim = d3.forceSimulation(topoNodes)
    .force('link', d3.forceLink(topoLinks).id(d=>d.id).distance(90))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(W/2, H/2))
    .force('collision', d3.forceCollide(40));

  // Grid background
  svg.append('rect').attr('width',W).attr('height',H).attr('fill','url(#g-blue)').attr('opacity',0.3);

  const linkSel = svg.append('g').selectAll('line').data(topoLinks).enter().append('line')
    .attr('stroke', linkColor).attr('stroke-width', d => d.ai ? 2.5 : 1.5)
    .attr('stroke-opacity', 0.8).attr('filter', d => d.ai ? 'url(#glow)' : null)
    .attr('stroke-dasharray', d => d.ai ? null : null)
    .style('cursor','pointer')
    .on('click', (e, d) => {
      document.getElementById('sel-link').textContent = `${d.source.id} → ${d.target.id}`;
      document.getElementById('sel-lat').textContent = (8 + d.load * 30).toFixed(1) + ' ms';
      document.getElementById('sel-tp').textContent = ((1 - d.load) * 10 + 2).toFixed(1) + ' Gbps';
      document.getElementById('sel-pl').textContent = (d.load * 0.1).toFixed(3) + '%';
      document.getElementById('sel-load').textContent = Math.round(d.load * 100) + '%';
    });

  // Packet animations
  const packets = svg.append('g');
  const aiLinks = topoLinks.filter(l => l.ai);
  const packetData = aiLinks.map(l => ({link: l, t: Math.random()}));
  const packetSel = packets.selectAll('circle').data(packetData).enter().append('circle')
    .attr('r', 5).attr('fill', NEON.blue).attr('filter','url(#glow)').attr('opacity', 0.9);

  const nodeRadius = d => d.type === 'core' ? 20 : d.type === 'router' ? 16 : 13;

  const nodeSel = svg.append('g').selectAll('g').data(topoNodes).enter().append('g')
    .style('cursor','pointer')
    .call(d3.drag().on('start', (e,d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx=d.x;d.fy=d.y; })
      .on('drag', (e,d) => { d.fx=e.x; d.fy=e.y; })
      .on('end', (e,d) => { if (!e.active) sim.alphaTarget(0); d.fx=null;d.fy=null; }));

  nodeSel.append('circle').attr('r', nodeRadius)
    .attr('fill', d => d.color + '26')
    .attr('stroke', d => d.color).attr('stroke-width', 2).attr('filter','url(#glow)');

  nodeSel.append('text').text(d => d.id)
    .attr('text-anchor','middle').attr('dy','0.35em')
    .attr('fill','#f1f5f9').attr('font-size','9px').attr('font-family','JetBrains Mono,monospace').attr('font-weight','700');

  // Outer ring for core node
  nodeSel.filter(d=>d.type==='core').append('circle').attr('r', 28).attr('fill','none')
    .attr('stroke',NEON.purple).attr('stroke-width',1).attr('stroke-dasharray','4,4').attr('opacity',0.5);

  nodeSel.on('mouseover', (e,d) => showTooltip(e, `<b style="color:${d.color}">${d.id}</b><br>Type: ${d.type}<br>Status: Active`))
    .on('mousemove', (e,d) => showTooltip(e, `<b style="color:${d.color}">${d.id}</b><br>Type: ${d.type}`))
    .on('mouseout', hideTooltip);

  sim.on('tick', () => {
    linkSel.attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);
    nodeSel.attr('transform', d => `translate(${d.x},${d.y})`);
  });

  // Animate packets
  function animPackets() {
    packetData.forEach(p => { p.t = (p.t + 0.008) % 1; });
    packetSel.attr('cx', d => {
      const s = d.link.source, t = d.link.target;
      return (s.x || 0) + ((t.x || 0) - (s.x || 0)) * d.t;
    }).attr('cy', d => {
      const s = d.link.source, t = d.link.target;
      return (s.y || 0) + ((t.y || 0) - (s.y || 0)) * d.t;
    });
    requestAnimationFrame(animPackets);
  }
  animPackets();
}

// ══════════════════════════════════════════════════════════
//  SCREEN 3: AI ROUTING
// ══════════════════════════════════════════════════════════
function initAIRouting() {
  const ctx = document.getElementById('chart-routing-compare').getContext('2d');
  mkChart(ctx, {
    type: 'bar',
    data: {
      labels: ['Latency (ms)','Congestion (%)','Packet Loss (%)','Throughput (Gbps)','Fairness Index'],
      datasets: [
        { label: 'AI (DQN)', data: [12.4, 18, 0.02, 9.7, 0.923], backgroundColor: 'rgba(0,212,255,0.7)', borderColor: NEON.blue, borderWidth: 1.5, borderRadius: 4 },
        { label: 'Shortest Path', data: [31.7, 88, 0.15, 7.2, 0.724], backgroundColor: 'rgba(255,107,53,0.7)', borderColor: NEON.orange, borderWidth: 1.5, borderRadius: 4 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { labels: { boxWidth: 10 } }, tooltip: { backgroundColor: 'rgba(8,11,20,0.95)', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 } },
      scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } }, x: { grid: { color: 'rgba(255,255,255,0.04)' } } }
    }
  });
}

// ══════════════════════════════════════════════════════════
//  SCREEN 4: FAIRNESS
// ══════════════════════════════════════════════════════════
function initFairness() {
  drawGauge('chart-fairness-gauge', 0.923);

  // JFI Trend
  const hours = Array.from({length:24},(_,i)=>`${String(i).padStart(2,'0')}:00`);
  const jfiData = [0.71,0.73,0.75,0.72,0.74,0.78,0.80,0.82,0.79,0.81,0.85,0.87,0.86,0.89,0.91,0.90,0.92,0.91,0.923,0.92,0.921,0.923,0.922,0.923];
  const ctx1 = document.getElementById('chart-jfi-trend').getContext('2d');
  const g1 = makeGradient(ctx1, 'rgba(0,255,136,0.3)', 'rgba(0,255,136,0)', 200);
  mkChart(ctx1, lineChartDefaults(hours, [{
    label: "Jain's Index", data: jfiData,
    borderColor: NEON.green, backgroundColor: g1,
    borderWidth: 2, fill: true, tension: 0.4, pointRadius: 0
  }]));

  // Bandwidth per user
  const users = ['U01','U02','U03','U04','U05','U06','U07','U08','U09','U10','U11','U12'];
  const bwBefore = [8.2,4.1,9.7,3.2,7.8,2.1,8.9,5.4,6.7,9.2,1.8,7.1];
  const bwAfter  = [6.8,6.2,7.1,6.5,6.9,6.3,7.2,6.6,6.8,7.0,6.4,6.9];
  const ctx2 = document.getElementById('chart-bw-user').getContext('2d');
  mkChart(ctx2, {
    type: 'bar',
    data: { labels: users, datasets: [{ label: 'Bandwidth (Gbps)', data: bwAfter, backgroundColor: bwAfter.map(v => v < 6 ? 'rgba(255,45,85,0.7)' : 'rgba(0,212,255,0.7)'), borderColor: bwAfter.map(v => v < 6 ? NEON.red : NEON.blue), borderWidth: 1.5, borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } }, x: { grid: { display: false } } } }
  });

  // Before vs after
  const ctx3 = document.getElementById('chart-bw-compare').getContext('2d');
  mkChart(ctx3, {
    type: 'bar',
    data: { labels: users, datasets: [
      { label: 'Before', data: bwBefore, backgroundColor: 'rgba(255,107,53,0.65)', borderColor: NEON.orange, borderWidth: 1.5, borderRadius: 4 },
      { label: 'After AI', data: bwAfter, backgroundColor: 'rgba(0,212,255,0.65)', borderColor: NEON.blue, borderWidth: 1.5, borderRadius: 4 }
    ]},
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 10 } } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } }, x: { grid: { display: false } } } }
  });

  // Fairness nodes
  const container = document.getElementById('fairness-nodes');
  users.forEach((u,i) => {
    const bw = bwAfter[i], cls = bw < 6.2 ? 'fn-unfair' : bw > 7 ? 'fn-mid' : 'fn-fair';
    const label = cls === 'fn-unfair' ? '⚠ Low' : cls === 'fn-mid' ? '↑ High' : '✓ Fair';
    container.innerHTML += `<div class="fairness-node ${cls}"><div class="fn-id">${u}</div><div class="fn-bw">${bw.toFixed(1)} G</div><div style="font-size:0.55rem;margin-top:2px;color:var(--text-muted)">${label}</div></div>`;
  });
}

// ══════════════════════════════════════════════════════════
//  SCREEN 5: BIG DATA
// ══════════════════════════════════════════════════════════
function initBigData() {
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  // Historical chart
  const ctx1 = document.getElementById('chart-historical').getContext('2d');
  const g1 = makeGradient(ctx1, 'rgba(0,212,255,0.25)', 'rgba(0,212,255,0)', 200);
  const g2 = makeGradient(ctx1, 'rgba(168,85,247,0.2)', 'rgba(168,85,247,0)', 200);
  mkChart(ctx1, lineChartDefaults(
    Array.from({length:168},(_,i)=>`${days[Math.floor(i/24)]} ${String(i%24).padStart(2,'0')}:00`),
    [{
      label: 'Traffic (Gbps)',
      data: Array.from({length:168},(_,i)=>{
        const h=i%24; const base=h>=8&&h<=22?25:14;
        return +(base+Math.sin(i*.4)*4+Math.random()*3).toFixed(1);
      }),
      borderColor: NEON.blue, backgroundColor: g1, borderWidth: 1.5, fill: true, tension: 0.3, pointRadius: 0
    },{
      label: 'AI Optimized',
      data: Array.from({length:168},(_,i)=>{
        const h=i%24; const base=h>=8&&h<=22?19:12;
        return +(base+Math.sin(i*.4)*3+Math.random()*2).toFixed(1);
      }),
      borderColor: NEON.purple, backgroundColor: g2, borderWidth: 1.5, fill: true, tension: 0.3, pointRadius: 0
    }]
  ));

  // Peak usage hourly
  const ctx2 = document.getElementById('chart-peak').getContext('2d');
  const hourlyPeak = [8,6,5,4,5,7,12,18,22,24,26,27,28,30,32,34,36,34,30,26,22,18,14,10];
  const peakColors = hourlyPeak.map(v => v >= 28 ? 'rgba(255,45,85,0.8)' : v >= 20 ? 'rgba(255,107,53,0.7)' : v >= 14 ? 'rgba(255,214,10,0.7)' : 'rgba(0,212,255,0.7)');
  mkChart(ctx2, {
    type: 'bar',
    data: { labels: Array.from({length:24},(_,i)=>`${String(i).padStart(2,'0')}h`), datasets: [{ label: 'Avg Traffic (Gbps)', data: hourlyPeak, backgroundColor: peakColors, borderRadius: 4, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.04)' } }, x: { grid: { display: false } } } }
  });

  // Heatmap (7 days × 24 hours)
  const grid = document.getElementById('heatmap-grid');
  grid.style.gridTemplateColumns = 'repeat(24, 1fr)';
  const labelsContainer = document.getElementById('heatmap-labels');
  const dayLabels = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  for (let day = 0; day < 7; day++) {
    for (let hour = 0; hour < 24; hour++) {
      const h = hour; const base = h>=9&&h<=17?0.7:h>=6&&h<=22?0.45:0.2;
      const v = Math.min(1, Math.max(0, base + (Math.random()-0.5)*0.3 + (day===4?0.15:0)));
      const cell = document.createElement('div');
      cell.className = 'heatmap-cell';
      const stops = [[0,'#0a1628'],[0.2,'#003366'],[0.4,'#0066cc'],[0.6,'#00aaff'],[0.8,'#ffaa00'],[1,'#ff2222']];
      function lerpColor(stops, t) {
        for (let i=0;i<stops.length-1;i++) {
          if(t<=stops[i+1][0]) {
            const f=(t-stops[i][0])/(stops[i+1][0]-stops[i][0]);
            const c1=stops[i][1],c2=stops[i+1][1];
            const pr=n=>parseInt(n.slice(1,3),16),pg=n=>parseInt(n.slice(3,5),16),pb=n=>parseInt(n.slice(5,7),16);
            const r=Math.round(pr(c1)+(pr(c2)-pr(c1))*f);
            const g=Math.round(pg(c1)+(pg(c2)-pg(c1))*f);
            const b=Math.round(pb(c1)+(pb(c2)-pb(c1))*f);
            return `rgb(${r},${g},${b})`;
          }
        }
        return stops[stops.length-1][1];
      }
      cell.style.background = lerpColor(stops, v);
      cell.title = `${dayLabels[day]} ${String(hour).padStart(2,'0')}:00 — ${Math.round(v*100)}% congestion`;
      cell.addEventListener('mouseover', e => showTooltip(e, `<b>${dayLabels[day]} ${String(hour).padStart(2,'0')}:00</b><br>Congestion: <span style="color:${v>0.7?NEON.red:v>0.4?NEON.orange:NEON.green}">${Math.round(v*100)}%</span>`));
      cell.addEventListener('mouseout', hideTooltip);
      grid.appendChild(cell);
    }
  }
}

// ══════════════════════════════════════════════════════════
//  SCREEN 6: ALERTS
// ══════════════════════════════════════════════════════════
const alertsData = [
  {sev:'critical',type:'DDoS Suspected',desc:'Abnormal traffic spike — 192.168.1.45 → 10.0.0.1',time:'09:01:14',score:'0.94'},
  {sev:'critical',type:'Link Saturation',desc:'Core-L1 utilization exceeded 90% threshold',time:'09:00:52',score:'0.87'},
  {sev:'critical',type:'Routing Loop',desc:'BGP loop detected between R2 and R4',time:'08:58:37',score:'0.91'},
  {sev:'warning', type:'High Latency',desc:'Edge-E2 latency above 80ms SLA threshold',time:'08:56:20',score:'0.62'},
  {sev:'warning', type:'Packet Loss',desc:'0.12% loss on link R3→C1 — above 0.05% baseline',time:'08:54:11',score:'0.58'},
  {sev:'warning', type:'Fairness Drop',desc:"Jain's Index dropped to 0.81 for user group B",time:'08:52:05',score:'0.67'},
  {sev:'warning', type:'Model Drift',desc:'DQN prediction confidence dropped to 81.2%',time:'08:50:44',score:'0.61'},
  {sev:'normal',  type:'Auto-Reroute OK',desc:'AI successfully rerouted 28 flows from R4 congestion',time:'08:48:30',score:'0.12'},
];

function initAlerts() {
  const list = document.getElementById('alert-list');
  alertsData.forEach(a => {
    const score = parseFloat(a.score);
    const scoreColor = score > 0.8 ? NEON.red : score > 0.5 ? NEON.yellow : NEON.green;
    list.innerHTML += `
    <div class="alert-item">
      <div class="alert-severity ${a.sev}"></div>
      <div class="alert-content">
        <div class="alert-type">${a.type} <span class="pill ${a.sev}" style="font-size:0.6rem">${a.sev.toUpperCase()}</span></div>
        <div class="alert-desc">${a.desc}</div>
      </div>
      <div style="text-align:right;flex-shrink:0">
        <div class="alert-time">${a.time}</div>
        <div style="font-size:0.65rem;font-family:'JetBrains Mono',monospace;color:${scoreColor};margin-top:2px">Score: ${a.score}</div>
      </div>
    </div>`;
  });

  // Anomaly timeline
  const ctx = document.getElementById('chart-anomaly-timeline').getContext('2d');
  const timeLabels = Array.from({length:60},(_,i)=>`-${60-i}m`);
  const normalFlow = Array.from({length:60},()=>+(Math.random()*5+20).toFixed(1));
  const anomalyFlow = normalFlow.map((v,i) => (i===8||i===22||i===45)?v*2.8:null);
  const g1 = makeGradient(ctx,'rgba(0,212,255,0.3)','rgba(0,212,255,0)',180);
  mkChart(ctx, {
    type:'line',
    data:{ labels:timeLabels, datasets:[
      {label:'Traffic',data:normalFlow,borderColor:NEON.blue,backgroundColor:g1,borderWidth:1.5,fill:true,tension:0.4,pointRadius:0},
      {label:'Anomaly',data:anomalyFlow,borderColor:NEON.red,backgroundColor:'rgba(255,45,85,0.3)',borderWidth:0,fill:true,pointRadius:8,pointBackgroundColor:NEON.red,pointBorderColor:'white',pointBorderWidth:2,tension:0}
    ]},
    options:{ responsive:true,maintainAspectRatio:false, plugins:{legend:{labels:{boxWidth:10}},tooltip:{backgroundColor:'rgba(8,11,20,0.95)',borderColor:'rgba(255,255,255,0.1)',borderWidth:1}}, scales:{x:{grid:{color:'rgba(255,255,255,0.04)'},ticks:{maxTicksLimit:8}},y:{grid:{color:'rgba(255,255,255,0.04)'},beginAtZero:false}} }
  });
}

// ══════════════════════════════════════════════════════════
//  SCREEN 7: MODEL PERFORMANCE
// ══════════════════════════════════════════════════════════
function initModelPerf() {
  const models = ['DQN v3.2', 'GA v2.1', 'Dijkstra', 'OSPF'];

  // Bar chart
  const ctx1 = document.getElementById('chart-model-bar').getContext('2d');
  mkChart(ctx1, {
    type:'bar',
    data:{ labels:['Latency (ms)','Throughput (%)','Fairness (×100)','Loss (×1000)','Convergence (s)'],
      datasets:[
        {label:'DQN v3.2',  data:[12.4,97.3,92.3,0.2,0.8], backgroundColor:'rgba(0,212,255,0.75)',  borderColor:NEON.blue,   borderWidth:1.5,borderRadius:4},
        {label:'GA v2.1',   data:[18.7,91.2,89.1,0.6,2.4], backgroundColor:'rgba(168,85,247,0.75)', borderColor:NEON.purple, borderWidth:1.5,borderRadius:4},
        {label:'Dijkstra',  data:[31.7,72.1,72.4,1.5,0.1], backgroundColor:'rgba(255,107,53,0.75)', borderColor:NEON.orange, borderWidth:1.5,borderRadius:4},
        {label:'OSPF',      data:[38.2,68.4,68.1,2.1,1.2], backgroundColor:'rgba(255,214,10,0.65)', borderColor:NEON.yellow, borderWidth:1.5,borderRadius:4},
      ]},
    options:{ responsive:true,maintainAspectRatio:false,
      plugins:{legend:{labels:{boxWidth:10}}},
      scales:{y:{beginAtZero:true,grid:{color:'rgba(255,255,255,0.04)'}},x:{grid:{color:'rgba(255,255,255,0.04)'}}} }
  });

  // Radar chart
  const ctx2 = document.getElementById('chart-model-radar').getContext('2d');
  mkChart(ctx2, {
    type:'radar',
    data:{
      labels:['Latency','Throughput','Fairness','Reliability','Scalability','Energy Eff.'],
      datasets:[
        {label:'DQN v3.2', data:[95,97,92,90,88,84], borderColor:NEON.blue,   backgroundColor:'rgba(0,212,255,0.12)',  borderWidth:2,pointBackgroundColor:NEON.blue,   pointRadius:4},
        {label:'GA v2.1',  data:[82,91,89,86,78,75], borderColor:NEON.purple, backgroundColor:'rgba(168,85,247,0.12)', borderWidth:2,pointBackgroundColor:NEON.purple, pointRadius:4},
        {label:'Dijkstra', data:[55,72,72,80,90,88], borderColor:NEON.orange, backgroundColor:'rgba(255,107,53,0.10)', borderWidth:2,pointBackgroundColor:NEON.orange, pointRadius:4},
        {label:'OSPF',     data:[45,68,68,75,85,90], borderColor:NEON.yellow, backgroundColor:'rgba(255,214,10,0.10)', borderWidth:2,pointBackgroundColor:NEON.yellow, pointRadius:4},
      ]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{legend:{labels:{boxWidth:10}}},
      scales:{ r:{
        beginAtZero:true, max:100,
        grid:{color:'rgba(255,255,255,0.07)'},
        angleLines:{color:'rgba(255,255,255,0.07)'},
        ticks:{display:false},
        pointLabels:{color:'#94a3b8',font:{size:10}}
      }}
    }
  });
}

// ─── BOOT: init dashboard on load ─────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  initScreenOnce('dashboard');
});
