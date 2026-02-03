#!/bin/bash
cd "$(dirname "$0")"
echo "Initializing Nexus Protocol..."

# Check Node
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js required. Install from nodejs.org"
    read -p "Press Enter to exit..."
    exit 1
fi

# Install server deps if needed
if [ ! -d "node_modules" ]; then
    echo "Configuring Neural Core..."
    npm install --production --silent
fi

echo "Starting System..."
# Open Browser after 2 seconds
(sleep 2 && open "http://localhost:3000") &

# Start Server
node server.js
