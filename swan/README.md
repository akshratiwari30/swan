# S.W.A.N. – Surveillance for Waterway And Nature (MERN)
Citizens report lake issues with photos; authorities triage them on an admin dashboard. React + Vite, Express, MongoDB, Cloudinary, Google login.

## Run locally
1. `cd server && cp .env.example .env` (fill values) `&& npm i && npm run seed && npm run dev`
2. `cd client && cp .env.example .env && npm i && npm run dev` → http://localhost:5173
Admin login = ADMIN_EMAIL / ADMIN_PASSWORD from server `.env`.

## Deploy (free)
1. **MongoDB Atlas**: create free M0 cluster, add DB user, allow IP `0.0.0.0/0`, copy the connection string to `MONGO_URI`.
2. **Cloudinary**: copy cloud name, API key, API secret from the dashboard.
3. **Google login**: console.cloud.google.com → Credentials → OAuth client (Web). Add your Vercel URL and `http://localhost:5173` as authorised JavaScript origins. Use the same client ID on both server and client.
4. **Render**: New Web Service from this repo (or Blueprint using `render.yaml`), root dir `server`. Add the env vars. Run `npm run seed` once from the Render shell. Note the URL.
5. **Vercel**: import repo, root dir `client`, framework Vite. Env: `VITE_API_URL=https://YOUR-API.onrender.com/api`, `VITE_GOOGLE_CLIENT_ID=...`.
6. Back on Render set `CLIENT_URL` to your Vercel URL and redeploy.
Note: Render's free tier sleeps after inactivity, so the first request can take ~30 s.

## API
`POST /api/auth/{register,login,google}` · `GET /api/auth/me` · `GET /api/lakes` · `PATCH /api/lakes/:id` (admin) · `POST/GET /api/reports` · `PATCH /api/reports/:id` (admin) · `GET /api/analytics` · `GET /api/leaderboard`
