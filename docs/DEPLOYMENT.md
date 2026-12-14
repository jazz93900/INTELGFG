# Production Deployment Guide (Reference — Do Not Auto-Deploy)

When ready to publish SIGNVERSE for evaluation, use the following architecture:

1. **PostgreSQL (Neon or Supabase)**
   - Create a managed PostgreSQL 15+ database.
   - Copy the pooled/direct connection URL (`?sslmode=require`).

2. **Backend API (Render or Railway)**
   - Root directory: `backend`
   - Build command: `npm install && npm run db:generate && npm run build`
   - Start command: `npm run db:deploy && npm run start`
   - Environment variables:
     - `NODE_ENV=production`
     - `PORT=4000`
     - `DATABASE_URL=<managed-postgres-url>`
     - `JWT_SECRET=<strong-random-64-char-secret>`
     - `CORS_ORIGIN=https://<your-frontend-domain>`
   - Verify health check: `GET https://<your-backend-domain>/api/health`

3. **Frontend (Vercel or Netlify)**
   - Root directory: `frontend`
   - Build command: `npm install && npm run build`
   - Output directory: `dist`
   - Environment variables:
     - `VITE_API_URL=https://<your-backend-domain>/api`
   - **Important:** Webcam `getUserMedia()` requires **HTTPS** in production (automatically provided by Vercel/Netlify) and `localhost` during local development.
