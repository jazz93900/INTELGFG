# SIGNVERSE System Architecture

## High-Level Component Diagram

```mermaid
flowchart LR
    Cam["Webcam Video Stream (Local Browser)"] --> Engine["IGestureInferenceEngine"]
    Engine --> MP["MediaPipeBrowserEngine (WebGL / WASM)"]
    Engine -. "Optional Local Intel Path" .-> OV["OpenVINOBridgeEngine -> FastAPI + OpenVINO"]
    MP --> Classifier["GestureClassifier (21 Landmarks + Circular Kinematics)"]
    OV --> Classifier
    Classifier --> Game["Phaser 3 Game World (Levels 1-4)"]
    Keyboard["Keyboard / Mouse Fallback"] --> Game
    Game --> Adaptive["AdaptiveEngine (Misses, Latency, Stalls)"]
    Adaptive --> Game
    Adaptive --> ReactHUD["React HUD, Captions & Accessibility Layer"]
    ReactHUD --> API["Express + TypeScript REST API"]
    API --> Prisma["Prisma ORM"]
    Prisma --> PG[("PostgreSQL 15")]
```

## Privacy & Security Boundaries

1. **Local Frame Processing:** Raw video frames stay strictly inside browser memory (or localhost loopback `127.0.0.1:8001` when using the optional local OpenVINO service).
2. **No Biometric Storage:** PostgreSQL stores only gameplay scores, progression, anonymous guest tokens or salted password hashes, accessibility preferences, gesture mappings, and aggregate performance metrics.
3. **Resilient Session Model:** Players can start immediately with an anonymous `guestToken` (`X-Guest-Token`) or optionally register an email/password account (`Authorization: Bearer <jwt>`).

## Folder Structure

- `frontend/src/ai/` — `IGestureInferenceEngine`, `GestureClassifier`, `MediaPipeBrowserEngine`, `OpenVINOBridgeEngine`, `AdaptiveEngine`
- `frontend/src/game/` — Phaser 3 scenes (`Level1SparkScene` .. `Level4PortalScene`), procedural textures, level configs
- `frontend/src/pages/` — Landing, Player Setup, Game Lobby, Main Gameplay, Gesture Lab, Accessibility Settings, Results Dashboard
- `backend/src/` — Express app, Zod validation, JWT/guest middleware, REST endpoints
- `backend/prisma/` — PostgreSQL schema, SQL migrations, seed script
- `openvino-service/` — Modular FastAPI + OpenVINO Runtime local acceleration service
