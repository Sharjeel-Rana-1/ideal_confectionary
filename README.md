# Ideal Confectionery - Daily Sales Tracker

A web app I built for my own shop to record daily sales and profit for each worker, so monthly totals can be calculated easily.

**Live Demo:** https://ideal-confectionary.vercel.app

## Features
- Add workers by name
- Record daily sale and profit for each worker
- Monthly calculation of total sale and profit

## Tech Stack
- **Frontend:** React (Vite)
- **Backend:** Node.js, Express
- **Database:** MongoDB

## Developer
Developed by **Sharjeel Rana**             # Ideal Confectionery (React + Node + MongoDB)

    ideal-confectionery/
      server/   Node + Express API, MongoDB (Mongoose), sessions, bcrypt
      client/   React (Vite) frontend

## Setup (once)
1. Install Node.js and MongoDB (local) or create a free MongoDB Atlas cluster.
2. Optional: set `MONGODB_URI` (default: mongodb://127.0.0.1:27017/ideal_confectionery)
3. `npm run setup`   (installs server + client packages)

## Development (React hot reload)
    npm run dev
Open http://localhost:5173 . React runs on 5173 and proxies every /api call to the Node server on 3000.

## Production (one server)
    npm run build     # builds React into client/dist
    npm start         # Node serves the API and the React app on http://localhost:3000

First start creates the admin: **admin / Admin@12345** (or set ADMIN_USERNAME / ADMIN_PASSWORD before first run).
Change it under "My password" right after logging in.

Production tips: NODE_ENV=production (secure cookies, use HTTPS), set SESSION_SECRET. Timezone defaults to Asia/Karachi (TZ to override).
