import * as d3 from 'd3-force';
import { io } from "socket.io-client";
import { QUESTIONS, LION_LAYOUT } from './data.js';

// --- Server Connection ---
const socket = io();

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

const levelNameEl = document.getElementById('level-name');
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

// --- Initialization ---

function init() {
  window.addEventListener('resize', handleResize);

  // UI Interactions
  initBtn.addEventListener('click', startNewConnectionFlow);
  closeInputBtn.addEventListener('click', () => toggleInputScreen(false));
  openInputBtn.addEventListener('click', () => toggleInputScreen(true));

  submitAnswerBtn.addEventListener('click', verifyAnswer);
  resetBtn.addEventListener('click', resetSystem);

  initSimulation();
  handleResize();

  gameHeader.classList.remove('hidden');
  gameFooter.classList.remove('hidden');
  intelPanel.classList.remove('hidden');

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

// --- Socket Events ---

socket.on('connect', () => {
  statusTextEl.textContent = 'ONLINE';
  statusIndicator.className = 'status-indicator success';
  updateLog('Uplink established. Awaiting network data...');
});

socket.on('disconnect', () => {
  statusTextEl.textContent = 'OFFLINE';
  statusIndicator.className = 'status-indicator error';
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
  syncGraph(data);
});

socket.on('connection-success', (data) => {
  updateLog(`NEW LINK: ${data.p1} <-> ${data.p2}`);
  quizModal.classList.add('hidden');
  toggleInputScreen(false);
  statusTextEl.textContent = "LINK SECURED";
  setTimeout(() => { statusTextEl.textContent = "ONLINE"; }, 2000);
});

socket.on('connection-exists', (data) => {
  alert(`Connection between ${data.p1} and ${data.p2} is already active.`);
  quizModal.classList.add('hidden');
});

// --- Logic ---

function syncGraph(data) {
  const oldNodesMap = new Map(nodes.map(n => [n.id, n]));

  // Rebuild nodes list, maintaining simulation state
  nodes = data.nodes.map((serverNode, index) => {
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

  links = data.links.map(l => ({
    source: l.source,
    target: l.target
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

// ... Interaction (Start/Quiz/Verify) remains same ...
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
  quizModal.classList.remove('hidden');
  answerInput.focus();
}

function verifyAnswer() {
  const answer = answerInput.value.trim();
  if (!answer) return;
  socket.emit('add-link', pendingData);
  statusTextEl.textContent = "TRANSMITTING...";
}

function resetSystem() {
  if (confirm("DANGER: WIPE NETWORK?")) {
    socket.emit('reset-system');
  }
}

function updateLog(msg) {
  const el = document.createElement('div');
  el.className = 'clue-item';
  el.innerHTML = `<span style="color:var(--accent-cyan)">></span> ${msg}`;
  cluesContainer.appendChild(el);
  cluesContainer.scrollTop = cluesContainer.scrollHeight;
}

// --- Rendering --

function gameLoop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 1. Draw Links (Cyan lines)
  ctx.strokeStyle = COLOR_LINE;
  ctx.lineWidth = LINE_WIDTH;

  links.forEach(link => {
    if (link.source.x && link.target.x) {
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
