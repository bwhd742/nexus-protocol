import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, 'database.json');

const app = express();
app.use(cors());

// Serve Static Frontend Files
// Serve Static Frontend Files
// Try 'game' (Production Release) first, then 'dist' (Dev Build)
app.use(express.static(path.join(__dirname, 'game')));
app.use(express.static(path.join(__dirname, 'dist')));

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*", // Allow any device on the network to connect
        methods: ["GET", "POST"]
    }
});

// --- Persistence ---

// Initialize DB if inactive
let graphData = { nodes: [], links: [] };

if (fs.existsSync(DB_FILE)) {
    try {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        graphData = JSON.parse(raw);
        console.log(`[SYSTEM] Loaded neural map: ${graphData.nodes.length} nodes.`);
    } catch (e) {
        console.error("[ERROR] Corrupted database. Starting fresh.");
    }
} else {
    saveDB(); // Create file
}

function saveDB() {
    fs.writeFileSync(DB_FILE, JSON.stringify(graphData, null, 2));
}

// --- Logic ---

io.on('connection', (socket) => {
    console.log(`[ uplink established ] client: ${socket.id}`);

    // 1. Send current state to new user
    socket.emit('init-graph', graphData);

    // 2. Handle new connection request
    socket.on('add-link', (payload) => {
        // payload: { p1Name: string, p2Name: string }
        if (!payload || typeof payload.p1Name !== 'string' || typeof payload.p2Name !== 'string') {
            return;
        }
        const p1Name = payload.p1Name.trim();
        const p2Name = payload.p2Name.trim();
        if (!p1Name || !p2Name || p1Name.toLowerCase() === p2Name.toLowerCase()) {
            return;
        }

        // Server-side logic to resolve nodes (Source of Truth)
        const p1Id = resolveNode(p1Name);
        const p2Id = resolveNode(p2Name);

        // Check strict duplication
        const exists = graphData.links.some(l =>
            (l.source === p1Id && l.target === p2Id) ||
            (l.source === p2Id && l.target === p1Id)
        );

        if (!exists) {
            const newLink = { source: p1Id, target: p2Id };
            graphData.links.push(newLink);
            saveDB();

            // BROADCAST to EVERYONE (including sender)
            io.emit('graph-update', graphData);

            // Notify sender specifically of success
            socket.emit('connection-success', { p1: p1Name, p2: p2Name });
        } else {
            socket.emit('connection-exists', { p1: p1Name, p2: p2Name });
        }
    });

    socket.on('reset-system', () => {
        graphData = { nodes: [], links: [] };
        saveDB();
        io.emit('graph-update', graphData);
    });
});

function resolveNode(name) {
    // Normalize casing for storage, but preserve display
    const id = name.trim();
    const existing = graphData.nodes.find(n => n.id.toLowerCase() === id.toLowerCase());

    if (existing) return existing.id;

    // Create new
    const newNode = {
        id: id,
        // Random position around center for initial layout
        x: undefined,
        y: undefined
    };
    graphData.nodes.push(newNode);
    return id;
}

// Catch-all for SPA
app.use((req, res) => {
    const gameIndex = path.join(__dirname, 'game', 'index.html');
    const distIndex = path.join(__dirname, 'dist', 'index.html');
    if (fs.existsSync(gameIndex)) {
        res.sendFile(gameIndex);
    } else if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
    } else {
        res.status(404).send('Frontend build not found. Run "npm run build" first.');
    }
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`
  ┌──────────────────────────────────────────────────┐
  │  NEXUS PROTOCOL SERVER ACTIVE                    │
  │  • Local:   http://localhost:${PORT}               │
  │  • Network: http://<YOUR_IP_ADDRESS>:${PORT}       │
  └──────────────────────────────────────────────────┘
  `);
});
