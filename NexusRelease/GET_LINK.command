#!/bin/bash
cd "$(dirname "$0")"
echo "------------------------------------------------"
echo "   NEXUS PROTOCOL - PUBLIC LINK GENERATOR"
echo "------------------------------------------------"

# 1. Check Node
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js required. Install from nodejs.org"
    exit 1
fi

# 2. Start Server if not running
# We check if port 3000 is used. If not, we start server.
if ! lsof -i:3000 -t >/dev/null; then
    echo "[1/3] Starting Game Server..."
    npm install --production --silent
    node server.js > /dev/null 2>&1 &
    SERVER_PID=$!
    sleep 2
else
    echo "[1/3] Server is already running."
fi

# 3. Request Tunnel
echo "[2/3] Generating Public Link..."
if ! command -v npx &> /dev/null; then
    echo "ERROR: npx not found. Please install Node.js cleanly."
    exit 1
fi

echo ""
echo "------------------------------------------------"
echo "SUCCESS! COPY AND SEND THIS LINK TO FRIENDS:"
echo ""
# Use localtunnel
npx localtunnel --port 3000
echo ""
echo "------------------------------------------------"

# Cleanup
if [ ! -z "$SERVER_PID" ]; then
    kill $SERVER_PID
fi
