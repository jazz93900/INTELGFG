# SIGNVERSE — The Awakening of the Five Sigils

> **"Your hands are your controller. Your gestures are your magic."**

**SIGNVERSE** is an AI-powered, browser-accessible fantasy adventure game built for **Intel's Game for Good 2026 Hackathon (Track 1 – PS02: AccessQuest – Gaming Without Barriers)**.

It delivers an inclusive, responsive gaming experience designed especially for deaf and hard-of-hearing players while supporting alternative control methods for anyone who cannot comfortably use traditional controllers.

---

## Core Capabilities

1. **Real-Time Browser AI Hand Gesture Recognition**
   - Uses **MediaPipe Tasks Vision (`HandLandmarker`)** running locally in the browser over live webcam video.
   - Extracts **21 3D hand landmarks** per frame, visualizes the glowing hand skeleton and circular trajectory trail, and classifies 4 custom game control gestures:
     - **Open Palm** → *Arcane Shield*
     - **Closed Fist** → *Ember Bolt (Energy Attack)*
     - **Two-Finger Focus** → *Astral Pulse (Special Ability)*
     - **Circular Sweep** → *Portal Invocation*
   - Includes confidence thresholding, temporal frame smoothing, calibration mode, and custom gesture-to-action remapping.
   - *Note:* These are custom game control gestures designed for gameplay ergonomics, not representations of standardized Indian Sign Language (ISL).

2. **Playable 4-Level Fantasy Adventure (Phaser 3)**
   - **Level 1 — The First Spark:** Interactive tutorial trial on a floating sanctuary island (*Sigil of Spark*).
   - **Level 2 — The Enchanted Forest:** Navigate twilight woods, trigger rune switches to unseal gates, shield past wisps, and collect energy crystals (*Sigil of Verdance*).
   - **Level 3 — The Shadow Arena:** Combat the Umbral Warden using directional visual attack telegraphs, shield parries, and armor-shattering Astral Pulses (*Sigils of Ember & Shadow*).
   - **Level 4 — The Ancient Portal:** Solve multi-wave harmonic elemental pillar sequences while fending off void surges to restore the Grand Portal (*Sigil of Astral Harmony*).

3. **Transparent Adaptive AI Gameplay Engine (`AdaptiveEngine.ts`)**
   - Observes missed gestures, classification overlap, response latency, and puzzle stall duration.
   - Emits observable, non-intrusive adaptations: animated hand posture guides, +35% extended interaction windows, progressive trial hints, and one-click sensitivity/remapping suggestions.

4. **Accessibility Built Into Gameplay**
   - Dialogue & story captions, visual sound event badges (`[PARRIED]`, `[CRYSTAL SHATTERED]`), directional edge threat indicators, high-contrast mode, scalable typography, adjustable animation intensity, simplified interaction range, and full keyboard/mouse fallback (`WASD`/Arrows + `Space`/`1`, `J`/`2`, `K`/`3`, `L`/`4`).

5. **Intel-Oriented Modular AI Architecture**
   - Clean `IGestureInferenceEngine` abstraction separating browser `MediaPipeBrowserEngine` from the optional local `OpenVINOBridgeEngine` (`openvino-service/server.py`) for Intel CPU / iGPU local execution.
   - Zero raw webcam frames or biometric data are ever transmitted to cloud AI APIs or persisted in the database.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Phaser 3, `@mediapipe/tasks-vision`, Lucide Icons
- **Backend:** Node.js, Express, TypeScript, Zod, JWT, bcryptjs
- **Database:** PostgreSQL 15 + Prisma ORM
- **Local Intel AI Path (Optional):** Python FastAPI + OpenVINO Runtime (`openvino-service/`)

---

## Quick Start (Local Development)

### 1. Prerequisites
- **Node.js** 20+ and **npm** 10+
- **PostgreSQL 15+** (either local installation or Docker via `docker-compose.yml`)

### 2. Environment Configuration
```bash
# Backend environment
cp backend/.env.example backend/.env

# Frontend environment
cp frontend/.env.example frontend/.env
```

### 3. Start PostgreSQL
Option A — Using Docker Compose:
```bash
docker compose up -d
```
Option B — Using an existing local PostgreSQL instance:
Create database `signverse` and update `DATABASE_URL` in `backend/.env`.

### 4. Install Dependencies & Initialize Database
```bash
npm run install:all
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 5. Run Both Backend & Frontend
```bash
npm run dev
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000/api/health`

---

## Testing & Verification

```bash
# Run backend API & validation tests
npm test --prefix backend

# Run frontend AI classifier & adaptive engine unit tests
npm test --prefix frontend

# Production TypeScript + Vite build check
npm run build
```

---

## Documentation Index

- [Architecture & Data Flow](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Intel OpenVINO Local Inference Guide](docs/OPENVINO_GUIDE.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)

---

## Known Limitations

- MediaPipe WASM & `hand_landmarker.task` assets are fetched from official CDN on first browser load (requires internet on initial load unless cached by the browser or paired with the offline OpenVINO local service).
- Circular motion detection requires sweeping the hand across ~240°+ in front of the camera; players who prefer minimal motion can enable **Simplified Mode** or use **Keyboard/Mouse fallback** (`L` / `4` or click **Portal Invocation**).
- The `openvino-service/` microservice is a modular local inference scaffold requiring an OpenVINO IR hand-landmark model (`.xml`/`.bin`) provided locally; it is not bundled with pre-converted OpenVINO model weights.
