#!/bin/bash
cd "$(dirname "$0")"
echo "------------------------------------------------"
echo "   NEXUS PROTOCOL - CLEAN LINK GENERATOR"
echo "------------------------------------------------"

# 1. Kill any existing processes
pkill -f node
pkill -f cloudflared
pkill -f localtunnel

# 2. Start Game Server
echo "[1/2] Starting Neural Core..."
node server.js > server.log 2>&1 &
sleep 2

# 3. Start Cloudflare Tunnel (No Password/Splash)
echo "[2/2] Establishing Clean Global Uplink..."
npx cloudflared tunnel --url http://localhost:3000 > tunnel.log 2>&1 &

echo "Waiting for link..."
sleep 10

LINK=$(grep -o "https://.*\.trycloudflare\.com" tunnel.log | head -n 1)

if [ -z "$LINK" ]; then
    echo "ERROR: Could not generate link. Check your internet connection."
    read -p "Press Enter to exit..."
    exit 1
fi

echo "------------------------------------------------"
echo "SUCCESS! NO PASSWORD REQUIRED."
echo "SEND THIS URL TO YOUR FRIENDS:"
echo ""
echo "$LINK"
echo "------------------------------------------------"
echo "The link has been copied to your clipboard."
echo "$LINK" | pbcopy
echo "------------------------------------------------"
echo "Keep this window open to keep the link alive."

# Wait for exit
while true; do sleep 1; done
