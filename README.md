# AgriConnect — Smart Farming Community & Agricultural Marketplace

**AgriConnect** is a full-stack MERN + Socket.IO web application (with PWA support) built to bridge the gap between **farmers** and **agricultural shopkeepers** in rural and semi-urban India. It combines live APMC mandi prices, localized weather forecasts, government scheme discovery, a multilingual voice-enabled AI farming assistant (**English, हिंदी, मराठी**), a complete agri-inputs marketplace, crop & equipment listings, and a real-time farming community in one unified platform.

---

## Why AgriConnect? (The Problem & How It Solves It)

Smallholder farmers and local agro-input shopkeepers face daily operational gaps that force them to rely on scattered apps, middlemen, or guesswork:

| Challenge | How AgriConnect Solves It |
| :--- | :--- |
| **Unreliable or delayed mandi rates & weather info** | Fetches live **Agmarknet** APMC mandi rates filtered by State, District, Variety, and Date (with trend charts), alongside live **OpenWeatherMap** forecasts synced to the farmer's registered location. |
| **Language & literacy barriers** | Supports **English, हिंदी (Hindi), and मराठी (Marathi)** across the interface, plus **Krishi Mitra AI Assistant** with voice input and natural human-voice playback tailored for rural farmers. |
| **Hard-to-discover government subsidies** | Central & state scheme directory linked directly to official `.gov.in` portals paired with live agriculture scheme bulletins and Gemini AI discovery. |
| **Disconnected local agro-commerce** | Shopkeepers get a dedicated store workspace (products, category-wise inventory with low-stock alerts, order fulfillment with delivery addresses, billing/invoices, store promotions, and analytics), while farmers get selective cart checkout (with product images, item checkboxes, COD, and optional Razorpay), harvested crop listings, and equipment rentals. |
| **Lack of peer-to-peer knowledge sharing** | Shared farmer + shopkeeper community feed with posts, media/PDF attachments, polls, topic groups, direct & group chat, and live Socket.IO notifications. |

---

## Key Features

### Farmer Workspace
- **Home Overview:** Quick weather snapshot, market rate highlights, and shortcuts to daily farming tools.
- **Weather Advisories:** Live current conditions and multi-day forecast initialized from the farmer's location.
- **Live Market Prices (Agmarknet):** Filter APMC mandi prices by State, District, Commodity/Variety, and Date, inspect trends, and save favorites / price alerts to MongoDB.
- **AI Farming Assistant (Krishi Mitra):** Live web context + Google Gemini AI Q&A strictly in **English, Hindi, and Marathi**, with speech recognition (`Speak`) and natural voice playback (`Auto-Voice`).
- **Government Schemes:** Browse verified schemes (`PM-KISAN`, `PMFBY`, etc.), live scheme updates, and official application links.
- **Marketplace, Cart & My Orders:** Add agro products to cart, toggle checkboxes to buy only selected products (unselected items remain in cart), apply store-scoped promo codes, track orders, list harvested crops (`Sell Harvested Crops`), and inquire about rental equipment (`Rent Equipment`).

### Shopkeeper Workspace
- **Store Overview & Live Sales Analytics:** Revenue charts (`Recharts`), order counts, and automatic low-stock warnings (`<= 10` units).
- **Products & Category-Wise Inventory:** Store-isolated CRUD with Cloudinary image uploads, stock badges (`In Stock`, `Low Stock`, `Out of Stock`), quick inline restock, and a working `Low Stock` filter toggle.
- **Orders, Customers & Billing:** Searchable order table with buyer **Delivery Address**, status progression (`Pending -> Shipped -> Delivered`), CSV export, customer directory, and invoices.
- **Promotions & Equipment Rentals:** Create store-specific discount promo codes and list machinery available for farmer rental inquiries.

### Shared Community & Real-Time Communication
- **Community Feed & Groups:** Create posts with images or documents, vote in polls, repost once cleanly, filter by Farmers / Shopkeepers / Following / Hashtags, save posts, and join topic groups.
- **Direct & Group Messaging:** Real-time Socket.IO chat with active thread sorting, unread DM counters, file attachments, and search without auto-opening unselected chats.
- **Notifications, Profile & Settings:** Instant header notification badge clearing on open, editable profile details, account password update, notification preferences, and blocked-account management.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router, Axios, Socket.IO Client, Recharts, i18next (`react-i18next`), Lucide Icons, `vite-plugin-pwa`
- **Backend:** Node.js, Express, MongoDB Atlas (Mongoose), Socket.IO, JWT Authentication, `bcryptjs`, Helmet, Rate Limiting, Multer + Cloudinary
- **External Integrations (Proxied Server-Side):** Google Gemini API (Text + Audio TTS), OpenWeatherMap API, Agmarknet APMC API, Google News RSS, DuckDuckGo Instant Search, Razorpay Checkout *(optional)*

---

## Project Structure

```text
AgriConnnect/
├── public/Assets/          # Product, crop, rental images, logo & intro video
├── src/
│   ├── components/         # Layout (Header, Sidebar, ProfileDropdown), Modals, Shopkeeper & Community UI
│   ├── context/            # AuthContext, CommunityContext, MarketplaceContext, LanguageContext, ToastContext
│   ├── data/               # Category image fallbacks, seed/reference helpers
│   ├── hooks/              # Dynamic page translation hook
│   ├── locales/            # en / hi / mr translation bundles
│   ├── pages/              # Auth, Farmer, Shopkeeper, Marketplace, Community & Shared pages
│   ├── routes/             # Role-protected AppRoutes with lazy code-splitting
│   └── services/           # Axios client, Socket.IO client, Gemini, Weather, Market & Schemes services
├── server/src/
│   ├── config/             # MongoDB connection
│   ├── middleware/         # JWT auth & role guards
│   ├── models/             # User, Product, Order, CropListing, EquipmentRental, Promotion, Post, Group, Notification, Conversation
│   ├── routes/             # authRoutes, marketplaceRoutes, communityRoutes, uploadRoutes, externalRoutes
│   ├── seed/               # Group initializer (demo user seeding gated behind ENABLE_DEMO_SEED=true)
│   └── utils/              # Realtime Socket.IO emitters
├── tests/                  # Vitest unit & live backend/Socket.IO integration tests
├── render.yaml             # Render backend service spec
└── vercel.json             # Vercel SPA rewrite configuration
```

---

## Local Development

1. Copy `.env.example` to `.env` and `server/.env.example` to `server/.env`, then configure your keys (`MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `WEATHER_API_KEY`, and optional Cloudinary / Razorpay credentials).
2. Install dependencies:
   ```bash
   npm install
   npm --prefix server install
   ```
3. Start the backend API + Socket.IO server:
   ```bash
   npm run server
   ```
4. Start the Vite frontend dev server in a second terminal:
   ```bash
   npm run dev
   ```

## Scripts & Verification

- `npm run lint` — Run `oxlint` across `src/`
- `npm test` — Run `vitest` unit tests and MongoDB + Socket.IO integration tests
- `npm run build` — Build production bundle + PWA service worker into `dist/`

## Production Deployment

- **Backend (Render):** Deploy `server/` using [render.yaml](render.yaml), configure all secret keys in Render environment variables, and set `CLIENT_ORIGIN` to your live frontend URL.
- **Frontend (Vercel):** Deploy the repository root (`npm run build`, output `dist/`) using [vercel.json](vercel.json) and set `VITE_API_BASE_URL` to your deployed Render backend URL.
