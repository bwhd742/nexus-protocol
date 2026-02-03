# HOW TO GET A PERMANENT LINK (Works 24/7)

Since your computer eventually goes to sleep or gets disconnected, the links I give you here will eventually stop. To have a link that works **forever (anytime)**, you can host the game for FREE on a service like **Render**.

### 1. Create a GitHub Account
If you don't have one, go to [github.com](https://github.com) and create one.

### 2. Upload the Code
1. Log in to GitHub.
2. Click **New Repository**.
3. Name it `nexus-protocol`.
4. Upload all the files from the `NexusRelease` folder to this repository.

### 3. Connect to Render
1. Go to [render.com](https://render.com) and sign up with your GitHub account.
2. Click **New +** and select **Web Service**.
3. Connect your `nexus-protocol` repository.
4. Settings:
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
5. Click **Create Web Service**.

### 4. Your Permanent Link
Render will give you a link like `https://nexus-protocol.onrender.com`. 
**This link works 24/7**, even when your computer is off!

---
*Note: The first time you open the link after a long break, it might take 30 seconds to wake up (on the free plan).*
