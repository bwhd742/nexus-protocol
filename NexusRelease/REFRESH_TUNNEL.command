#!/bin/bash
cd "$(dirname "$0")"
echo "------------------------------------------------"
echo "   NEXUS PROTOCOL - TUNNEL RECOVERY"
echo "------------------------------------------------"

# 1. Kill any existing tunnels
echo "[1/3] Clearing old tunnels..."
pkill -f localtunnel
pkill -f serveo

# 2. Check if server is running
if ! lsof -i:3000 -t >/dev/null; then
    echo "[!] Game Server is NOT running. Starting it now..."
    node server.js > server.log 2>&1 &
    sleep 2
else
    echo "[2/3] Game Server is already running."
fi

# 3. Start New Tunnel
echo "[3/3] Establishing New Public Link..."
echo ""
echo "------------------------------------------------"
echo "SEND THIS URL TO YOUR FRIENDS:"
echo ""
npx localtunnel --port 3000
echo ""
echo "------------------------------------------------"
echo "Note: If it shows a 'Reminder' page, just click 'Proceed'."
echo "Keep this window open to keep the link alive."
