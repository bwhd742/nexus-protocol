import * as d3 from 'd3-force';
import { io } from "socket.io-client";
import { QUESTIONS, LION_LAYOUT, Storage } from './data.js';

// --- Server Configuration ---
const params = new URLSearchParams(window.location.search);
const configuredServerUrl = params.get('server') || import.meta.env.VITE_SERVER_URL || '';
const isStaticGithubPages = window.location.hostname.endsWith('.github.io');
const shouldConnectSocket = Boolean(configuredServerUrl) || !isStaticGithubPages;

let socket = null;
let isOnline = false;
let localInitialized = false;
let statusTimeoutId = null;
let transmitTimeoutId = null;
let localGraph = { nodes: [], links: [] };

// DOM Elements
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('start-screen');
const quizModal = document.getElementById('quiz-modal');
const gameHeader = document.getElementById('game-header');
const gameFooter = document.getElementById('game-footer');
const intelPanel = document.getElementById('intel-panel');

const p1Input = document.getElementById('p1-input');
const p2Input = document.getElementById('p2-input');
const initBtn = document.getElementById('init-btn');
const closeInputBtn = document.getElementById('close-input-btn');
const openInputBtn = document.getElementById('open-input-btn');

const questionText = document.getElementById('question-text');
const answerInput = document.getElementById('answer-input');
const submitAnswerBtn = document.getElementById('submit-answer-btn');
const closeQuizBtn = document.getElementById('close-quiz-btn');

const statusTextEl = document.getElementById('status-text');
const statusIndicator = document.getElementById('status-indicator');
const cluesContainer = document.getElementById('clues-container');
const resetBtn = document.getElementById('reset-btn');

// Game State
let nodes = [];
let links = [];
let simulation;
let pendingData = null;

// Visual Config (Low Poly Aesthetic)
const NODE_RADIUS = 3; // Small dots
const COLOR_NODE = '#22d3ee';
const COLOR_LINE = '#0891b2';
const LINE_WIDTH = 1.5;

// --- Status Helpers ---

function clearStatusTimers() {
  if (statusTimeoutId) {
    clearTimeout(statusTimeoutId);
    statusTimeoutId = null;
  }
  if (transmitTimeoutId) {
    clearTimeout(transmitTimeoutId);
    transmitTimeoutId = null;
  }
}

function getIdleStatus() {
  if (isOnline) return { text: 'ONLINE', className: 'status-indicator success' };
  if (localInitialized) return { text: 'LOCAL MODE', className: 'status-indicator active' };
  return { text: 'OFFLINE', className: 'status-indicator error' };
}

function setStatus(text, className) {
  statusTextEl.textContent = text;
  if (className) {
    statusIndicator.className = className;
  }
}

function flashStatus(text, className = 'status-indicator success', duration = 2000) {
  if (statusTimeoutId) clearTimeout(statusTimeoutId);
  setStatus(text, className);
  statusTimeoutId = setTimeout(() => {
    const idle = getIdleStatus();
    setStatus(idle.text, idle.className);
    statusTimeoutId = null;
  }, duration);
}

// --- Local Fallback Mode ---

function activateLocalMode(reason) {
  if (localInitialized) return;
  localInitialized = true;
  isOnline = false;

  localGraph = Storage.load();
  syncGraph(localGraph);

  setStatus('LOCAL MODE', 'status-indicator active');
  updateLog(reason || 'Standalone mode active. Data saved locally in this browser.');

  if (localGraph.nodes.length === 0) {
    toggleInputScreen(true);
  } else {
    toggleInputScreen(false);
  }
}

function resolveLocalNode(name) {
  const id = name.trim();
  const existing = localGraph.nodes.find(n => n.id.toLowerCase() === id.toLowerCase());
  if (existing) return existing.id;

  localGraph.nodes.push({ id });
  return id;
}

function addLocalLink(p1Name, p2Name) {
  const p1Id = resolveLocalNode(p1Name);
  const p2Id = resolveLocalNode(p2Name);

  const exists = localGraph.links.some(l =>
    (l.source === p1Id && l.target === p2Id) ||
    (l.source === p2Id && l.target === p1Id)
  );

  submitAnswerBtn.disabled = false;
  quizModal.classList.add('hidden');
  answerInput.value = '';
  pendingData = null;

  if (exists) {
    alert(`Connection between ${p1Name} and ${p2Name} is already active.`);
    const idle = getIdleStatus();
    setStatus(idle.text, idle.className);
    return;
  }

  localGraph.links.push({ source: p1Id, target: p2Id });
  Storage.save(localGraph.nodes, localGraph.links);
  syncGraph(localGraph);

  updateLog(`NEW LINK: ${p1Name} <-> ${p2Name}`);
  toggleInputScreen(false);
  flashStatus('LINK SECURED', 'status-indicator success');
}

// --- Socket Setup ---

function setupSocket() {
  if (!shouldConnectSocket) {
    activateLocalMode('Standalone mode active (no server configured). Data saved locally.');
    return;
  }

  setStatus('CONNECTING...', 'status-indicator active');
  socket = io(configuredServerUrl || undefined, {
    reconnectionAttempts: 3,
    timeout: 4000
  });

  socket.on('connect', () => {
    clearStatusTimers();
    isOnline = true;
    localInitialized = false;
    submitAnswerBtn.disabled = false;
    setStatus('ONLINE', 'status-indicator success');
    updateLog('Uplink established. Awaiting network data...');
  });

  socket.on('connect_error', () => {
    if (!isOnline) {
      activateLocalMode('No server reachable. Switched to local mode (data saved in this browser).');
    }
  });

  socket.on('disconnect', () => {
    clearStatusTimers();
    isOnline = false;
    submitAnswerBtn.disabled = false;
    setStatus('OFFLINE', 'status-indicator error');
  });

  socket.on('init-graph', (data) => {
    syncGraph(data);
    if (data.nodes.length === 0) {
      toggleInputScreen(true);
    } else {
      toggleInputScreen(false);
    }
  });

  socket.on('graph-update', (data) => {
    const wasNonEmpty = nodes.length > 0;
    syncGraph(data);
    if (wasNonEmpty && data.nodes.length === 0) {
      cluesContainer.innerHTML = '';
      updateLog('System wiped. Ready for new network.');
      toggleInputScreen(true);
    }
  });

  socket.on('connection-success', (data) => {
    if (transmitTimeoutId) {
      clearTimeout(transmitTimeoutId);
      transmitTimeoutId = null;
    }
    submitAnswerBtn.disabled = false;
    answerInput.value = '';
    pendingData = null;
    updateLog(`NEW LINK: ${data.p1} <-> ${data.p2}`);
    quizModal.classList.add('hidden');
    toggleInputScreen(false);
    flashStatus('LINK SECURED', 'status-indicator success');
  });

  socket.on('connection-exists', (data) => {
    if (transmitTimeoutId) {
      clearTimeout(transmitTimeoutId);
      transmitTimeoutId = null;
    }
    submitAnswerBtn.disabled = false;
    answerInput.value = '';
    pendingData = null;
    alert(`Connection between ${data.p1} and ${data.p2} is already active.`);
    quizModal.classList.add('hidden');
    const idle = getIdleStatus();
    setStatus(idle.text, idle.className);
  });
}

// --- Initialization ---

function init() {
  window.addEventListener('resize', handleResize);

  // UI Interactions
  initBtn.addEventListener('click', startNewConnectionFlow);
  closeInputBtn.addEventListener('click', () => toggleInputScreen(false));
  openInputBtn.addEventListener('click', () => toggleInputScreen(true));

  submitAnswerBtn.addEventListener('click', verifyAnswer);
  closeQuizBtn.addEventListener('click', cancelQuiz);
  resetBtn.addEventListener('click', resetSystem);

  // Keyboard shortcuts
  p1Input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') p2Input.focus();
  });
  p2Input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startNewConnectionFlow();
  });
  answerInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') verifyAnswer();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!quizModal.classList.contains('hidden')) {
        cancelQuiz();
      } else if (!startScreen.classList.contains('hidden')) {
        toggleInputScreen(false);
      }
    }
  });

  initSimulation();
  handleResize();

  gameHeader.classList.remove('hidden');
  gameFooter.classList.remove('hidden');
  intelPanel.classList.remove('hidden');

  setupSocket();

  requestAnimationFrame(gameLoop);
}

function toggleInputScreen(show) {
  if (show) {
    startScreen.classList.remove('hidden');
    p1Input.focus();
  } else {
    startScreen.classList.add('hidden');
    p1Input.value = '';
    p2Input.value = '';
  }
}

// --- Logic ---

function syncGraph(data) {
  const safeNodes = Array.isArray(data?.nodes) ? data.nodes : [];
  const safeLinks = Array.isArray(data?.links) ? data.links : [];
  const oldNodesMap = new Map(nodes.map(n => [n.id, n]));

  // Rebuild nodes list, maintaining simulation state
  nodes = safeNodes.map((serverNode, index) => {
    // Determine Target Position from Lion Layout
    const layoutPos = LION_LAYOUT[index % LION_LAYOUT.length];

    // Calculate screen target (will be used in Sim force)
    const targetX = layoutPos.x * canvas.width;
    const targetY = layoutPos.y * canvas.height;

    const oldNode = oldNodesMap.get(serverNode.id);

    if (oldNode) {
      // Update target but keep current pos
      oldNode.tx = targetX;
      oldNode.ty = targetY;
      return oldNode;
    } else {
      // New Node
      return {
        ...serverNode,
        x: canvas.width / 2, // Start from center
        y: canvas.height / 2,
        tx: targetX, // Custom prop for our force
        ty: targetY
      };
    }
  });

  links = safeLinks.map(l => ({
    source: typeof l.source === 'object' ? l.source.id : l.source,
    target: typeof l.target === 'object' ? l.target.id : l.target
  }));

  if (simulation) {
    simulation.nodes(nodes);
    simulation.force('link').links(links);

    // Re-initialize custom force with new node data
    simulation.force('lion', d3.forceX(d => d.tx).strength(0.8));
    simulation.force('lionY', d3.forceY(d => d.ty).strength(0.8));

    simulation.alpha(1).restart();
  }
}

function initSimulation() {
  if (simulation) simulation.stop();

  simulation = d3.forceSimulation(nodes)
    // Reduce repulsion so they can cluster into the shape
    .force('charge', d3.forceManyBody().strength(-30))
    .force('link', d3.forceLink(links).id(d => d.id).distance(50).strength(0.1)) // Weak link force so Shape dominates
    // Custom forces to pull to Lion Layout
    .force('lion', d3.forceX(d => d.tx || canvas.width / 2).strength(0.5))
    .force('lionY', d3.forceY(d => d.ty || canvas.height / 2).strength(0.5))
    .on('tick', () => { });
}

function handleResize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  // Update targets based on new screen size
  nodes.forEach((n, i) => {
    const layoutPos = LION_LAYOUT[i % LION_LAYOUT.length];
    n.tx = layoutPos.x * canvas.width;
    n.ty = layoutPos.y * canvas.height;
  });

  if (simulation) {
    simulation.alpha(0.3).restart();
  }
}

// --- Interaction (Start/Quiz/Verify) ---

function startNewConnectionFlow() {
  const p1Name = p1Input.value.trim();
  const p2Name = p2Input.value.trim();

  if (!p1Name || !p2Name) { alert("Identify both subjects."); return; }
  if (p1Name.toLowerCase() === p2Name.toLowerCase()) { alert("Subject overlap detected."); return; }

  pendingData = { p1Name, p2Name };
  startScreen.classList.add('hidden');
  showQuiz();
}

function showQuiz() {
  const randomQ = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  questionText.textContent = randomQ;
  answerInput.value = '';
  submitAnswerBtn.disabled = false;
  quizModal.classList.remove('hidden');
  answerInput.focus();
}

function cancelQuiz() {
  if (transmitTimeoutId) {
    clearTimeout(transmitTimeoutId);
    transmitTimeoutId = null;
  }
  submitAnswerBtn.disabled = false;
  answerInput.value = '';
  quizModal.classList.add('hidden');
  startScreen.classList.remove('hidden');
  p1Input.focus();
  const idle = getIdleStatus();
  setStatus(idle.text, idle.className);
}

function verifyAnswer() {
  if (!pendingData) {
    quizModal.classList.add('hidden');
    toggleInputScreen(true);
    return;
  }

  const answer = answerInput.value.trim();
  if (!answer) {
    alert("Enter verification data to continue.");
    answerInput.focus();
    return;
  }

  submitAnswerBtn.disabled = true;

  if (isOnline && socket) {
    setStatus('TRANSMITTING...', 'status-indicator active');
    socket.emit('add-link', pendingData);

    // Safety timeout so the UI never hangs forever if the server stops responding
    if (transmitTimeoutId) clearTimeout(transmitTimeoutId);
    transmitTimeoutId = setTimeout(() => {
      transmitTimeoutId = null;
      submitAnswerBtn.disabled = false;
      alert("Server did not respond. Please try again.");
      const idle = getIdleStatus();
      setStatus(idle.text, idle.className);
    }, 5000);
  } else {
    if (!localInitialized) {
      activateLocalMode('No server reachable. Switched to local mode (data saved in this browser).');
    }
    addLocalLink(pendingData.p1Name, pendingData.p2Name);
  }
}

function resetSystem() {
  if (!confirm("DANGER: WIPE NETWORK?")) return;

  if (isOnline && socket) {
    socket.emit('reset-system');
  } else {
    localGraph = { nodes: [], links: [] };
    Storage.clear();
    syncGraph(localGraph);
    cluesContainer.innerHTML = '';
    updateLog('System wiped. Ready for new network.');
    toggleInputScreen(true);
  }
}

function updateLog(msg) {
  const el = document.createElement('div');
  el.className = 'clue-item';
  const prefix = document.createElement('span');
  prefix.style.color = 'var(--accent-cyan)';
  prefix.textContent = '> ';
  el.appendChild(prefix);
  el.appendChild(document.createTextNode(msg));
  cluesContainer.appendChild(el);
  cluesContainer.scrollTop = cluesContainer.scrollHeight;
}

// --- Rendering ---

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Draw Links (Cyan lines)
  ctx.strokeStyle = COLOR_LINE;
  ctx.lineWidth = LINE_WIDTH;

  links.forEach(link => {
    if (
      Number.isFinite(link.source.x) &&
      Number.isFinite(link.source.y) &&
      Number.isFinite(link.target.x) &&
      Number.isFinite(link.target.y)
    ) {
      ctx.beginPath();
      ctx.moveTo(link.source.x, link.source.y);
      ctx.lineTo(link.target.x, link.target.y);
      ctx.stroke();
    }
  });

  // 2. Draw Nodes (Tiny glowing dots)
  nodes.forEach(node => {
    // Core Dot
    ctx.beginPath();
    ctx.arc(node.x, node.y, NODE_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; // White center for high contrast
    ctx.fill();

    // Glow Ring
    ctx.beginPath();
    ctx.arc(node.x, node.y, NODE_RADIUS + 3, 0, Math.PI * 2);
    ctx.fillStyle = COLOR_NODE; // Cyan glow
    ctx.fill();

    // Label (Small, offset)
    ctx.fillStyle = '#64748b';
    ctx.font = '10px "JetBrains Mono"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(node.id, node.x, node.y + 10);
  });

  requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);
