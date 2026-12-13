# AgriConnect — Smart Farming Community & Agricultural Marketplace

AgriConnect connects farmers and agricultural shopkeepers with real-time mandi prices, weather advisories, crop recommendations, multilingual AI voice assistance (EN / HI / MR), persistent marketplace checkout, and live Socket.IO community features.

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router, Axios, Socket.IO Client, Recharts, i18next, `vite-plugin-pwa`
- **Backend:** Node.js, Express, MongoDB Atlas (Mongoose), Socket.IO, JWT Auth, `bcryptjs`, Multer + Cloudinary
- **External Integrations (Proxied Server-Side):** Google Gemini API (Text + Audio TTS), OpenWeatherMap, Agmarknet APMC Rates, Google News RSS, DuckDuckGo, Razorpay

## Local Development

1. Copy `.env.example` to `.env` and `server/.env.example` to `server/.env`, then fill in your credentials (`MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `WEATHER_API_KEY`, and optional Cloudinary / Razorpay keys).
2. Install dependencies:
   ```bash
   npm install
   npm --prefix server install
   ```
3. Start the backend API + Socket.IO server:
   ```bash
   npm run server
   ```
4. Start the Vite frontend dev server in another terminal:
   ```bash
   npm run dev
   ```

## Scripts & Verification

- `npm run lint` — Run `oxlint` across the frontend codebase
- `npm test` — Run `vitest` unit and backend/Socket.IO integration tests
- `npm run build` — Build optimized chunks + PWA service worker (`dist/`)

## Production Deployment

- **Frontend (Vercel):** Deploy the repository root (`npm run build`, output `dist/`) using [vercel.json](vercel.json) and set `VITE_API_BASE_URL` to your deployed backend URL.
- **Backend (Render / Railway):** Deploy the Node + Socket.IO server using [render.yaml](render.yaml), configure all secret keys in environment variables, and set `CLIENT_ORIGIN` to your deployed Vercel URL.
