#!/bin/bash
echo "--------------------------------------------------------"
echo "   NEXUS PROTOCOL - GLOBAL UPLINK                       "
echo "--------------------------------------------------------"

# 1. Build the Game (Create the 'dist' folder)
echo "[1/3] Compiling Game Interface..."
npm run build > /dev/null 2>&1

# 2. Check for localtunnel
if ! npx --no-install localtunnel --help > /dev/null 2>&1; then
    echo "Installing global sharing tools..."
    npm install -g localtunnel
fi

# 3. Start Server & Tunnel
echo "[2/3] Activating Neural Core..."
node server.js > server.log 2>&1 &
SERVER_PID=$!

echo "[3/3] Establishing Global Uplink..."
# Wait for server to start
sleep 2

# Create Tunnel
echo "--------------------------------------------------------"
echo "SEND THIS URL TO YOUR FRIEND:"
echo ""
npx localtunnel --port 3000
echo ""
echo "--------------------------------------------------------"
echo "Press Ctrl+C to stop sharing."

# Cleanup
kill $SERVER_PID
