# NEXUS PROTOCOL - SETUP GUIDE

## Prerequisites
- Node.js installed on your machine.

## Installation
1. Open your terminal in this folder.
2. Run the following command to install dependencies:
   ```bash
   npm install
   ```

## Running the Game (Multiplayer)

You need to run two processes: the backend server and the frontend client.

### 1. Start the Server (The "Neural Hive")
This manages the data and connections.
```bash
node server.js
```
*Your server is now active at http://localhost:3000*

### 2. Start the Game Client
Open a new terminal window/tab in this folder and run:
```bash
npm run dev -- --host
```
*The game will be accessible at http://localhost:5173 (or the Network IP shown in the terminal).*

## Playing on Mobile
1. Ensure your phone and computer are on the same Wi-Fi.
2. In the `npm run dev` output, look for the **Network** URL (e.g., `http://192.168.1.5:5173`).
3. specific that URL into your phone's browser.
