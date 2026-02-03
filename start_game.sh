#!/bin/bash
echo "--------------------------------"
echo "   NEXUS PROTOCOL LAUNCHER      "
echo "--------------------------------"

# check if npm is installed
if ! command -v npm &> /dev/null
then
    echo "ERROR: Node.js is not installed."
    echo "Please install Node.js from https://nodejs.org/"
    exit 1
fi

# Install dependencies if missing
if [ ! -d "node_modules" ]; then
  echo "[1/3] Installing dependencies (First run only)..."
  npm install
else
  echo "[1/3] Dependencies found."
fi

echo "[2/3] Starting Neural Server in background..."
node server.js > server.log 2>&1 &
SERVER_PID=$!

echo "[3/3] Launching Interface..."
echo "--------------------------------"
echo "Server PID: $SERVER_PID"
echo "Press Ctrl+C to shutdown everything."
echo "--------------------------------"

# Run frontend
npm run dev -- --host

# Cleanup when frontend stops
kill $SERVER_PID
echo "Shutdown complete."
