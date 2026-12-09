# CollabSpace — Complete Project Reference & Synopsis Source Document

> **Purpose of this Document:** This comprehensive technical and functional reference describes the complete architecture, problem domain, implemented modules, protocols, technology stack, and workflows of **CollabSpace**. It is structured so any reader, reviewer, or author can directly extract and compile a formal **Project Synopsis**, executive summary, or architectural review from a single source.

---

## 1. Project Identity & Executive Abstract

- **Project Name:** CollabSpace (Smart Collaborator Utility Web)
- **Category:** Real-Time Web Collaboration / Interactive Diagramming & Whiteboarding Platform
- **Architecture Style:** Unified Full-Stack Client–Server Web Application (Single-Page React Frontend + Stateful WebSocket Engine)
- **Access Model:** Zero-Login, Frictionless Instant Room URLs (`/b/:roomId`)

### Abstract
**CollabSpace** is a browser-based, infinite-canvas collaborative whiteboard and visual diagramming application inspired by the tactile hand-drawn charm of Excalidraw and the structured productivity workflows of Miro. Built using **React 19**, **TypeScript**, **Fabric.js 7**, **Rough.js**, and **Socket.IO**, CollabSpace eliminates the sign-up friction found in traditional enterprise whiteboards. Any user can open the application, drop 1-click diagram templates (Cloud Architecture, Decision Flowcharts, Agile Sprint Retrospectives) or generate diagrams from text prompts, toggle dynamically between crisp vector ("Architect") and hand-drawn ("Sketchy") aesthetics, sketch freehand, connect boxes with magnetic Bézier arrows, present using a live laser spotlight or "Follow Me" camera sync, and collaborate with teammates in real time via a shareable room link.

---

## 2. Problem Statement & Motivation

Modern remote engineering, design, and academic teams rely heavily on visual communication for system design, sprint retrospectives, mind mapping, and brainstorming. Existing whiteboard platforms introduce several practical barriers:

1. **Mandatory Authentication Friction:** Many commercial tools require creating accounts, verifying emails, or managing paid workspace invites before a guest can even draw a single box.
2. **Rigid vs. Sketchy Trade-offs:** Users are forced to choose between clean vector architecture tools (which feel sterile during early brainstorming) or dedicated sketch tools (which lack structured smart connectors and auto-alignment).
3. **"Blank Canvas Paralysis":** Teams waste 10–15 minutes manually drawing boxes, columns, sticky notes, and arrows before productive discussion begins.
4. **Heavyweight UI Clutter & Latency:** Overloaded toolbars crowd smaller laptop viewports, while complex client DOM rendering slows down when dozens of shapes, images, and live cursors are active simultaneously.
5. **Distributed Presentation Gaps:** Screen-sharing a static video stream prevents teammates from inspecting details independently; conversely, uncoordinated infinite canvases cause viewers to get lost looking at different regions.

---

## 3. Proposed Solution & Key Objectives

CollabSpace addresses these challenges through six core engineering objectives:

1. **Instant Zero-Login Collaboration:** Cryptographic board IDs generated via `nanoid` allow users to open `/` or `/b/:roomId` and share an invite link immediately.
2. **Dual-Mode Hybrid Rendering (`Architect` ↔ `Sketchy`):** Integrates **Fabric.js 7** vector graphics with **Rough.js** stochastic hachure and wobbly outline rendering, backed by deterministic ID hashing so hand-drawn strokes never jitter during drag or zoom.
3. **Smart Diagramming Power:** Features magnetic 4-point snap anchors on shapes (`top`, `right`, `bottom`, `left`), draggable quadratic Bézier curve handles, smart snapping alignment guidelines, 1-click *Tidy Up* auto-layout, multi-object marquee/keyboard grouping (`Ctrl+A`, `Ctrl+G`, `Ctrl+Shift+G`), and 1-click pre-built templates.
4. **Live Presentation Tooling:** Includes a GPU-smooth 60 FPS HTML5 Canvas Laser Pointer overlay (`1200ms` fading neon trail) and a *"Follow Me"* viewport camera lock that adjusts automatically for different collaborator screen sizes.
5. **Offline-Resilient Client Persistence:** Automatically caches canvas snapshots to browser `localStorage` (`collabspace_board_<boardId>`) and restores them when a room is initialized empty, paired with multi-step Undo/Redo history and multi-format export (`2x PNG`, `SVG`, `Clipboard PNG`, `JSON`).
6. **Lightweight Unified Deployment:** Designed to run both the compiled React SPA and the Express + Socket.IO server from a single Node.js process on cloud PaaS hosts such as Render.

---

## 4. Target Audience & Real-World Use Cases

| User Group | Primary Use Cases in CollabSpace |
| :--- | :--- |
| **Software Engineers & Architects** | Designing microservice pipelines (`Cloud Architecture` template), API gateways, and system design interview walkthroughs. |
| **Agile & Product Teams** | Running bi-weekly sprint retrospectives (`Agile Sprint Retrospective` template), feature decision trees, and team brainstorming with sticky notes. |
| **Students & Educators** | Interactive remote tutoring, live diagramming classes using the Laser Pointer and Follow-Me presenter mode. |
| **Designers & Brainstormers** | Rapid sketching in Rough.js mode, dragging/pasting UI screenshots (`Ctrl+V`) onto the board for quick visual critiques. |

---

## 5. System Architecture

CollabSpace uses a unified **Client–Server Real-Time Event Architecture**. In production, the Node.js Express server hosts both the REST/WebSocket engine and the pre-built Vite static SPA bundle from the same origin, eliminating cross-origin WebSocket complexity.

### High-Level Component & Communication Flow

```mermaid
flowchart LR
    subgraph Browser["Client Browser (React 19 + Fabric.js 7)"]
        UI["UI Layer (TopBar, Dock, ContextualToolbar, Modals)"]
        Store["Zustand Store (canvasStore.ts)"]
        Engine["Canvas Engine (useFabricCanvas.ts)"]
        Rough["Rough.js Renderer (roughRenderer.ts)"]
        Overlays["Overlays (RemoteCursors, LaserOverlay, Minimap)"]
        LS[("Browser LocalStorage Cache")]
        SocketClient["Socket Service (socketService.ts)"]
    end

    subgraph Server["Backend Server (Node.js + Express + Socket.IO)"]
        HTTP["Express Static & REST (/health, /api/rooms/:id)"]
        IO["Socket.IO Event Bus"]
        RM["In-Memory RoomManager (rooms, users, 5s TTL locks, objects, seqId)"]
    end

    UI <--> Store
    UI --> Engine
    Engine <--> Rough
    Engine --> Overlays
    Engine <--> LS
    Engine <--> SocketClient
    SocketClient <-->|"WebSockets / Polling"| IO
    IO <--> RM
    HTTP -->|"Serves client/dist in Prod"| Browser
```

### Real-Time Collaboration & Presentation Sequence

```mermaid
sequenceDiagram
    participant Presenter as Presenter Browser
    participant Server as Node.js + Socket.IO RoomManager
    participant Viewer as Collaborator Browser

    Presenter->>Server: join_room (roomId, nickname, color)
    Server-->>Presenter: room_init (room objects, active users, locks, yourSocketId)
    Viewer->>Server: join_room (roomId, nickname, color)
    Server-->>Viewer: room_init (full snapshot)
    Server-->>Presenter: user_joined (Viewer presence)

    Presenter->>Server: object_lock (objectId)
    Server-->>Viewer: object_locked (5s TTL ephemeral lock)
    Presenter->>Server: object_transforming (30ms throttled coords)
    Server-->>Viewer: object_transforming (live smooth preview)
    Presenter->>Server: object_modified (full serialized object)
    Server-->>Viewer: object_modified (object + incremented seqId)
    Presenter->>Server: object_unlock (objectId)
    Server-->>Viewer: object_unlocked

    Presenter->>Server: viewport_move (sceneCenterX, sceneCenterY, zoom)
    Server-->>Viewer: user_viewport (auto-pans/zooms if Follow Mode active)
    Presenter->>Server: laser_pointer (world x, y, color)
    Server-->>Viewer: laser_pointer (renders transient 1.2s neon glow)
```

---

## 6. Verified Technology Stack

All versions and dependencies below are directly verified from `client/package.json` and `server/package.json`:

| Layer | Technology | Version | Role in Project |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React & React DOM | `^19.3.1` | Component UI shell, toolbars, modals, overlays |
| **Language** | TypeScript | `~6.0.3` (client), `^5.7.3` (server) | End-to-end static type safety |
| **Build Tool** | Vite (`@vitejs/plugin-react`) | `^8.3.4` | Sub-second HMR dev server and optimized production rollup bundling |
| **Canvas Scene Graph** | Fabric.js | `^7.4.0` | Interactive infinite canvas, selection/marquee box, object caching, serialization, SVG/PNG export |
| **Sketch Renderer** | Rough.js | `^4.6.6` | Algorithmic hand-drawn outlines and diagonal hachure fills |
| **State Management** | Zustand | `^5.0.16` | Lightweight reactive store shared cleanly between React UI and imperative Fabric hooks |
| **Real-Time Client** | `socket.io-client` | `^4.8.4` | Auto-reconnecting bidirectional WebSocket/polling transport |
| **Icons & Typography** | Lucide React (`^1.61.0`), Google Fonts | — | Crisp vector UI icons + *Plus Jakarta Sans*, *Caveat*, *JetBrains Mono* |
| **Backend Runtime** | Node.js + Express | `^4.21.2` | HTTP server, health checks, REST snapshots, static SPA serving |
| **Real-Time Server** | Socket.IO | `^4.8.1` | Room multiplexing, low-latency event broadcasting, presence & locks |
| **Validation & IDs** | Zod (`^3.24.2`), Nanoid (`^3.3.8` / `^6.0.2`), CORS (`^2.8.5`) | — | Schema validation, cryptographic IDs, cross-origin access control |

---

## 7. Complete Module & Feature Breakdown

### Repository Structure Overview

```text
Smart Collaborator utility web/
├── package.json                  # Unified root build, install, and start orchestration scripts
├── render.yaml                   # Render.com Blueprint for 1-click unified deployment
├── COLLABSPACE_DEEP_RESEARCH.md  # Architectural design research reference
├── README.md                     # Quick-start overview
├── client/                       # Frontend Vite + React + TypeScript application
│   └── src/
│       ├── App.tsx               # Root layout composition & modal/canvas wiring
│       ├── index.css             # Dark/light CSS variables, glassmorphism, UI styling
│       ├── types/canvas.ts       # ToolType, PASTEL_COLORS, STROKE_COLORS, SelectedObjectState
│       ├── store/canvasStore.ts  # Zustand global store (tools, theme, roughMode, multiplayer, modals)
│       ├── hooks/
│       │   └── useFabricCanvas.ts # Core Fabric.js lifecycle, shortcuts, history, media, sync
│       ├── services/
│       │   ├── socketService.ts  # Socket.IO wrapper with auto production origin detection
│       │   └── aiCompiler.ts     # Deterministic prompt-to-topology AI diagram compiler
│       ├── utils/
│       │   ├── connectors.ts     # Smart magnetic 4-anchor connectors & Bézier curve controls
│       │   ├── roughRenderer.ts  # Seeded Rough.js prototype hooks & geometry caching
│       │   ├── shapeLibrary.ts   # 21 Draw.io shapes (Actors/Users, Flowchart, Cloud, DB, UI)
│       │   ├── snapping.ts       # 8px center/edge magnetic alignment guidelines
│       │   ├── templates.ts      # 3 Pre-built 1-click starter template generators
│       │   └── tidyUp.ts         # Auto-align vertical/horizontal layout cleanup engine
│       └── components/
│           ├── header/TopBar.tsx                 # Brand, board title, avatars, Share, Export, Sketchy & Theme toggles
│           ├── toolbar/FloatingDock.tsx          # Centered top dock with drawing tools, Shapes, Templates, AI, Undo/Redo
│           ├── toolbar/ShapesPanel.tsx           # Collapsible Draw.io Shapes sidebar w/ search & drag-to-drop
│           ├── toolbar/ContextualToolbar.tsx     # Floating selection inspector (colors, stroke, text, group, rough)
│           ├── canvas/CanvasControls.tsx         # Zoom in/out, 100%, Fit to Content, Dot Grid toggle
│           ├── canvas/CanvasMinimap.tsx          # Collapsible bottom-right overview radar + click/drag pan
│           ├── canvas/CanvasScrollbars.tsx       # Dynamic horizontal & vertical virtual scrollbars
│           ├── collaboration/RemoteCursors.tsx   # Hardware-accelerated remote pointer tags
│           ├── collaboration/LaserOverlay.tsx    # 60 FPS transparent RAF neon spotlight overlay
│           ├── collaboration/FollowBanner.tsx    # Active presenter tracking HUD + Stop/Esc control
│           └── modals/
│               ├── QuickStartCard.tsx            # Blank-canvas onboarding card with 1-click template pills
│               ├── TemplatesModal.tsx            # Interactive Pre-built Template Library modal w/ SVG previews
│               ├── AIPromptModal.tsx             # Natural language AI Diagram generator (`Cmd+K`)
│               └── ShareModal.tsx                # Invite link copy + guest nickname editor
└── server/                       # Backend Node.js + Express + Socket.IO server
    └── src/
        ├── index.ts              # HTTP/Socket.IO server, dynamic CORS, SPA static fallback, health route
        ├── types.ts              # Shared strict WebSocket event & state contracts
        └── socket/roomManager.ts # Room registry, lock TTL (5s), sequence counter, object map
```

### Key Functional Capabilities Implemented

#### A. Core Drawing, Text & Styling Tools
- **Tools (`FloatingDock.tsx` & `ShapesPanel.tsx`):** Select (`V`), Hand/Pan (`H` / `Space` / Middle-click), Rectangle (`R`), Circle (`O`), Decision Diamond (`D`), Draw.io More Shapes Sidebar (21 searchable click/drag shapes including Actor, User, Team, Auth Shield, Decision, Process, Start/End Pill, Data I/O, Hexagon, Triangle, Document, Callout, Block Arrow, Star, Cloud, Database Cylinder, Server, Queue Pipe, Browser Frame, Mobile, Dashed Container), Sticky Note (`S`), Freehand Pencil (`P`), Text (`T`), Magnetic Connector (`A`), Image (`I`), Laser Pointer (`L`), Tidy Up, Templates Library, AI Diagram (`⌘K`/`Ctrl+K`), Undo (`⌘Z`), Redo (`⌘Y`).
- **Floating Contextual Inspector (`ContextualToolbar.tsx`):** Appears above selected objects (clamped inside viewport bounds) offering 9 pastel fill colors, 8 stroke colors, stroke widths (`1px`, `2px`, `4px`), stroke dash patterns (`solid`, `dashed`, `dotted`), typography controls (*Plus Jakarta Sans*, *Caveat*, *JetBrains Mono*; sizes `14`, `18`, `24`, `32`; left/center/right align), arrow curvature/head toggles, per-object Sketchy/Architect toggle, Tidy Up, Group/Ungroup, Duplicate (`Ctrl+D`), and Delete (`Backspace`/`Delete`).

#### B. Advanced Canvas & Diagramming Power
- **Multi-Selection & Grouping:** Indigo dashed marquee selection box (`Ctrl+A` selects all), `Ctrl+G` combines selected objects into editable `Group`s (`subTargetCheck: true`), and `Ctrl+Shift+G` unpacks groups back to standalone objects while preserving world transforms.
- **Smart Magnetic Connectors (`connectors.ts`):** Hovering near shapes highlights 4 glowing anchor points (`top`, `right`, `bottom`, `left`). Connectors dynamically stretch and recalculate endpoints whenever connected shapes move (`updateAttachedConnectors`). Includes interactive start/end anchor handles and a mid-curve Bézier control handle supporting straight/curved shafts and single (`→`), double (`↔`), or plain (`—`) arrowheads.
- **Hand-Drawn / "Sketchy" Mode Toggle (`roughRenderer.ts`):**
  - Global toggle pill (`Architect` vs `Sketchy`) in `TopBar.tsx` + per-object toggle button in `ContextualToolbar.tsx`.
  - Uses global prototype `_render` hooks on `Rect`, `Circle`, `Polygon`, and `renderRoughConnector` for lines.
  - Employs deterministic integer seed hashing (`getSeedFromId`) and per-object `_roughDrawable` / `_roughCacheKey` caching to avoid stroke flickering and guarantee smooth 60 FPS interaction.
- **Smart Alignment & Auto-Layout (`snapping.ts`, `tidyUp.ts`):** Snaps edges/centers within `8px / zoom` with dashed guidelines while dragging; 1-click *Tidy Up* automatically arranges selected or all shapes into balanced horizontal rows or vertical columns with uniform `36px` spacing.

#### C. Pre-built Template Library & AI Prompt Diagramming
- **1-Click Template Starters (`templates.ts`, `TemplatesModal.tsx`, `QuickStartCard.tsx`):**
  1. **Cloud Architecture:** `Client App → API Gateway → Auth Service → Microservices → Database` with `HTTPS`, `JWT`, `gRPC`, `SQL` protocol badges and bound magnetic arrows.
  2. **Decision Flowchart:** `Start → Condition Diamond (Is Authenticated?) → Yes/No Curved Branches → End` with green/rose outcome paths.
  3. **Agile Sprint Retrospective:** 3 color-coded dashed column zones (*What Went Well*, *What Didn't Go Well*, *Action Items*) populated with 6 editable pastel sticky notes.
- **Deterministic AI Diagram Generator (`aiCompiler.ts`, `AIPromptModal.tsx`):** Parses prompt keywords (microservices, kanban, onboarding/decision flows) into clean node-edge topologies injected at the viewport center.

#### D. Media & Asset Ingestion
- **Multi-Source Image Import:** Supports dock file picker upload, OS clipboard screenshot paste (`Ctrl+V` / `paste` event placed at mouse cursor), and direct desktop Drag-and-Drop onto the canvas. Images scale proportionally up to `550×450px` and broadcast to collaborators via `src` serialization.



#### F. Real-Time Multiplayer & Presentation Suite
- **Presence & Cursors (`RemoteCursors.tsx`):** World coordinates synced at 30ms throttle intervals and projected smoothly via GPU `translate3d`.
- **Ephemeral Locking & LWW (`roomManager.ts`):** Selecting an object acquires a 5-second TTL lock (`object_lock`) preventing simultaneous edit clashes and auto-releasing on deselection or socket disconnect.
- **Live Laser Pointer (`LaserOverlay.tsx`):** Dedicated pointer-transparent high-DPI HTML5 canvas running a `requestAnimationFrame` loop that renders glowing outer halos and hot white cores decaying cleanly over `1200ms` without polluting canvas history.
- **"Follow Me" Collaborator Mode (`FollowBanner.tsx`):** Clicking any collaborator avatar in `TopBar` locks your camera viewport to that user's center coordinates (`sceneCenterX`, `sceneCenterY`, `zoom`) in real time, unlocking automatically on manual pan/zoom, clicking *Stop*, or pressing `Esc`.

---

## 8. WebSocket Protocol & REST API Reference

### REST Endpoints (`server/src/index.ts`)
| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check returning service status and ISO timestamp (monitored by Render). |
| `GET` | `/api/rooms/:roomId` | Returns active room snapshot summary (`roomId`, `activeUserCount`, `objectCount`, `seqId`). |
| `GET` | `*` | Serves `client/dist/index.html` in unified production builds for SPA `/b/:roomId` routing. |

### Socket.IO Events (`server/src/types.ts`)
| Direction | Event Name | Payload Summary |
| :--- | :--- | :--- |
| Client → Server | `join_room` | `{ roomId, nickname, color }` |
| Server → Client | `room_init` | `{ room: RoomState, yourSocketId }` |
| Server → Client | `user_joined` / `user_left` | User presence metadata or `{ socketId }` |
| Client ↔ Server | `cursor_move` / `cursor_update` | World coordinates `{ x, y }` (broadcast includes `socketId`) |
| Client ↔ Server | `laser_pointer` | `{ x, y, color }` (transient presentation stream) |
| Client ↔ Server | `viewport_move` / `user_viewport` | `{ sceneCenterX, sceneCenterY, zoom }` |
| Client ↔ Server | `object_lock` / `object_locked` | `{ objectId }` → 5s TTL `EphemeralLock` |
| Client ↔ Server | `object_unlock` / `object_unlocked` | `{ objectId }` |
| Client ↔ Server | `object_transforming` | `{ id, left, top, scaleX?, scaleY?, angle? }` |
| Client ↔ Server | `object_added` / `object_modified` | Serialized Fabric JSON (`CUSTOM_SERIALIZE_PROPS`) + `seqId` |
| Client ↔ Server | `object_removed` | `{ id }` (+ `seqId` from server) |
| Client ↔ Server | `canvas_clear` / `canvas_cleared` | Resets room objects & locks |

---

## 9. Persistence, History & Export Pipeline

- **Custom Property Preservation (`CUSTOM_SERIALIZE_PROPS`):** Fabric.js `toObject()` explicitly retains custom attributes (`id`, `name`, `shadow`, `rx`, `ry`, `strokeDashArray`, `strokeWidth`, `fontSize`, `fontFamily`, `textAlign`, `isConnector`, `isCurved`, `curvature`, `arrowhead`, `fromId`, `toId`, `fromAnchor`, `toAnchor`, `isRough`, `isSticky`, `subTargetCheck`, `src`).
- **Client Auto-Save:** Every committed change writes serialized board state to `localStorage` (`collabspace_board_<boardId>`). If a room initializes on the server with zero objects, the client automatically rehydrates from `localStorage` and syncs objects to the room.
- **Undo / Redo Stack:** In-memory JSON snapshot stack in `useFabricCanvas.ts` with `rehydrateConnectors` re-binding custom control handles after `loadFromJSON`.
- **Export Options (`TopBar.tsx`):**
  - **2x Retina PNG:** High-resolution raster export (`multiplier: 2`).
  - **Vector SVG:** Infinite-scale XML vector export via `canvas.toSVG()`.
  - **Copy to Clipboard:** Directly writes a 2x PNG blob to the OS clipboard (`ClipboardItem`).
  - **Project JSON:** Downloads complete lossless editable board JSON backup.

---

## 10. Production Build & Render Deployment

CollabSpace is configured for 1-click full-stack deployment on **Render** via [`render.yaml`]


- **Build Command:** `npm run build` (compiles `client/dist` via `tsc -b && vite build` and `server/dist` via `tsc`).
- **Start Command:** `npm start` (`node server/dist/index.js`).
- **Origin & CORS Handling:** `socketService.ts` automatically selects `window.location.origin` in production (`VITE_SERVER_URL` override supported), while `server/src/index.ts` serves static assets from `client/dist` and handles dynamic CORS for `localhost`, `*.onrender.com`, and `process.env.CLIENT_URL`.

---

## 11. Current Scope Boundaries & Future Roadmap

### Current Implementation Scope
- **Ephemeral Server State:** Backend room objects reside in server memory (`RoomManager` `Map`) backed by browser `localStorage` hydration; there is no active external SQL database connection in the server runtime yet.
- **Deterministic AI Compiler:** `aiCompiler.ts` uses fast zero-cost keyword pattern matching rather than calling a remote LLM API.

### Planned Future Enhancements
1. **Persistent Cloud Database Adapter:** Persist room snapshots and version history to PostgreSQL / Redis for long-term cross-device recovery after server restarts.
2. **Additional Templates:** Add *3-Column Kanban Board* and *Mind Map Tree* templates to expand `TEMPLATE_LIST`.
3. **LLM API Integration:** Connect `AIPromptModal` to an external LLM endpoint (e.g., Gemini API) to generate arbitrary custom diagrams from complex prompts.
4. **Workspace Dashboards & Authentication:** Optional user accounts, saved multi-board folders, and permission roles (View-only vs. Editor).

---

## 12. Quick Guide: Mapping This Document to an Academic / Formal Synopsis

| Standard Synopsis Section | Source Sections to Use Above |
| :--- | :--- |
| **1. Title & Abstract** | Section 1 (*Project Identity & Executive Abstract*) |
| **2. Introduction & Background** | Sections 1, 2 (*Problem Statement*) & 4 (*Use Cases*) |
| **3. Objectives of the Project** | Section 3 (*Proposed Solution & Key Objectives*) |
| **4. System Architecture & Design** | Section 5 (*Architecture & Sequence Diagrams*) & Section 8 (*Protocols*) |
| **5. Methodology & Modules Description** | Section 7 (*Repository Structure & Module Breakdown A–F*) & Section 9 (*Persistence*) |
| **6. Hardware & Software Requirements** | Section 6 (*Verified Technology Stack*) & Section 10 (*Deployment*) |
| **7. Advantages & Applications** | Sections 3 & 4 |
| **8. Limitations & Future Scope** | Section 11 (*Current Scope Boundaries & Future Roadmap*) |
| **9. Conclusion** | Synthesis of Sections 1, 3, and 10 (Unified real-time collaborative canvas ready for cloud production) |





==========================================================================================================
                    **Technical Analysis and Understanding of CollabSpace**
==========================================================================================================


Complete Technical Analysis of CollabSpace
(Analysis-only report — zero files were modified, created, or deleted, and no .env secret values are exposed.)
1. Project Overview
CollabSpace is a full-stack, real-time collaborative whiteboard and architecture diagramming SaaS utility modeled on Excalidraw and Draw.io. It provides:
- An infinite-style HTML5 2D canvas powered by Fabric.js 7 with clean vector geometry and toggleable Rough.js hand-drawn rendering.
- 69 built-in shapes & technology cards (21 Draw.io-style flowchart/system/user shapes + 48 tech/framework/cloud badges from simple-icons), 3 starter templates, smart magnetic connectors, snapping guidelines, and one-click auto-alignment (Tidy Up).
- Real-time multi-user collaboration via Socket.IO rooms (/b/:boardId), including live world-coordinate cursors, ephemeral object drag locking, glowing laser pointer trails, and "Follow Me" presenter camera tracking.
- 1-hour free guest session timer that locks edits into read-only mode until the user logs in or registers.
- Persistent storage in MongoDB Atlas (collabspaceDB) via Mongoose for accounts, workspace metadata, and individual canvas objects, with graceful JSON/RAM/localStorage fallbacks if the DB is offline.
- Google Gemini AI diagram generation (POST /api/ai/diagram) that translates prompts into layered, zone-grouped, editable architecture and flowchart topologies.
- Single-service deployment configuration for Render (render.yaml) where Node/Express serves APIs, WebSockets, and the compiled Vite SPA bundle together.
2. Technology Stack
Layer	Technologies & Verified Versions	Source Reference
Frontend UI	React ^19.3.1, React DOM ^19.3.1, TypeScript ~6.0.3, Vite ^8.3.4, @vitejs/plugin-react ^6.1.2	client/package.json
State Management	Zustand ^5.0.16	canvasStore.ts
Whiteboard & Graphics	Fabric.js ^7.4.0, Rough.js ^4.6.6, Lucide React ^1.61.0, simple-icons ^16.40.0, nanoid ^6.0.2	useFabricCanvas.ts, techIcons.ts
Client Networking	socket.io-client ^4.8.4, native Fetch API	socketService.ts
Styling & Linting	Custom CSS3 (CSS variables, glassmorphism, grid/flex), oxlint ^1.88.0	index.css, .oxlintrc.json
Backend Runtime & API	Node.js v22.17.1, Express ^4.21.2, TypeScript ^5.7.3, tsx ^4.19.3, cors ^2.8.5, dotenv ^16.4.7, zod ^3.24.2, nanoid ^3.3.8	server/package.json
Real-Time Server	socket.io ^4.8.1	server/src/index.ts
Database & ODM	MongoDB Atlas + Mongoose ^9.13.2 (collabspaceDB)	connection.ts, models.ts
Auth / Crypto	Node built-in crypto (scryptSync, timingSafeEqual, HMAC-SHA256 base64url)	authService.ts
AI Provider	Google Gemini REST API (v1beta generateContent via Node fetch, no external AI SDK installed)	aiService.ts


3. Complete Folder Structure
text
Smart Collaborator utility web/

├── package.json                       # Monorepo scripts (install:all, build, start, client, server)

├── render.yaml                        # Render Blueprint (single Node web service)

├── .env / .env.example                # Environment vars (PORT, AUTH_SECRET, MONGODB_URI, MONGODB_DB_NAME, GEMINI_API_KEY)

├── .gitignore                         # Ignores node_modules, dist, .env*, .data/, docs

├── client/                            # React + Vite SPA

│   ├── vite.config.ts                 # Vite React plugin config

│   ├── tsconfig.app.json              # Strict TS (noUnusedLocals, noUnusedParameters, erasableSyntaxOnly)

│   ├── .oxlintrc.json                 # React hooks & TypeScript lint rules

│   └── src/

│       ├── main.tsx                   # React root mount

│       ├── App.tsx                    # Top-level routing shell (/login, /register, /b/:id) & BoardWorkspace

│       ├── index.css                  # Full design system (~2586 lines, dark/light tokens & component styles)

│       ├── types/canvas.ts            # ToolType, ColorOption palettes, SelectedObjectState

│       ├── store/canvasStore.ts       # Global Zustand store (tools, theme, auth, timer, socket state, modals)

│       ├── hooks/useFabricCanvas.ts   # Core whiteboard controller (~2730 lines: Fabric init, events, sync, export)

│       ├── services/

│       │   ├── authService.ts         # API_BASE_URL + login/register/me REST clients

│       │   ├── workspaceService.ts    # /api/boards CRUD REST clients

│       │   ├── socketService.ts       # Socket.IO connection, inbound listeners, outbound emitters

│       │   └── aiCompiler.ts          # /api/ai/diagram caller, local fallback & layered Fabric layout engine

│       ├── utils/

│       │   ├── roughRenderer.ts       # Fabric prototype monkey-patch for Rough.js sketchy rendering

│       │   ├── shapeLibrary.ts        # 21 Draw.io shapes + tech icon routing

│       │   ├── techIcons.ts           # 48 curated simple-icons SVG paths & Architecture Card builder

│       │   ├── connectors.ts          # Magnetic 4-anchor connectors, quadratic Bezier curvature & arrowheads

│       │   ├── snapping.ts            # Edge & center alignment snap calculation + guide lines

│       │   ├── tidyUp.ts              # Horizontal/vertical spacing auto-alignment

│       │   └── templates.ts           # 3 1-click starter diagrams (Cloud, Flowchart, Sprint Retro)

│       └── components/

│           ├── auth/AuthPages.tsx     # Dedicated /login & /register pages + Demo Account fill

│           ├── header/TopBar.tsx      # 3-slot header: Brand/Title/Workspaces | Center Dock | Account/Share/Export/Settings

│           ├── toolbar/

│           │   ├── FloatingDock.tsx   # Drawing tools, Draw.io panel trigger, "+ More" dropdown, AI button, Undo/Redo

│           │   ├── ShapesPanel.tsx    # Searchable collapsible Draw.io + Tech icon drawer (supports drag & click)

│           │   └── ContextualToolbar.tsx # Selection-aware floating toolbar (colors, strokes, typography, arrows, group)

│           ├── canvas/

│           │   ├── CanvasControls.tsx # Bottom-left zoom controls, reset, fit-to-screen, grid toggle

│           │   ├── CanvasMinimap.tsx  # Interactive bottom-right overview minimap + drag viewfinder

│           │   └── CanvasScrollbars.tsx # Virtual horizontal/vertical scroll tracks synced to Fabric viewport

│           ├── collaboration/

│           │   ├── RemoteCursors.tsx  # World-to-screen SVG cursor & nickname overlay

│           │   ├── LaserOverlay.tsx   # RAF HTML5 2D fading laser pointer canvas (1200ms lifetime)

│           │   └── FollowBanner.tsx   # Active presenter-follow banner with Esc/Stop cancel

│           └── modals/

│               ├── QuickStartCard.tsx # Blank-board onboarding card with 1-click templates

│               ├── ShareModal.tsx     # Board invite URL copy + display nickname editor

│               ├── TemplatesModal.tsx # SVG preview cards for 3 starter templates

│               ├── WorkspacesModal.tsx# MongoDB-backed user boards dashboard (list/create/rename/open/delete)

│               ├── AIPromptModal.tsx  # Gemini prompt textarea, Ctrl+Enter submit, preset prompts, error alert

│               └── MeetingLimitModal.tsx # 1-hour lock modal & persistent read-only banner

└── server/                            # Express + Socket.IO + Mongoose backend

    ├── tsconfig.json                  # ES2022 / NodeNext / strict TS compiling to server/dist

    └── src/

        ├── index.ts                   # App bootstrap, CORS, REST endpoints, Socket.IO handlers, static dist serving

        ├── types.ts                   # Shared RoomState, CanvasObjectData, WorkspaceSummary, Socket event maps

        ├── db/

        │   ├── connection.ts          # Env loader, normalizeMongoUri, connectDatabase, status reporting

        │   └── models.ts              # UserModel, BoardModel, BoardObjectModel

        ├── auth/authService.ts        # scrypt password hashing, HMAC tokens, MongoDB + JSON fallback auth

        ├── socket/roomManager.ts      # RAM room hot-cache, MongoDB persistence, 5s locks, 1h timer guard, board CRUD

        └── services/aiService.ts      # Gemini REST caller, Zod validation, model failover chain

(Note: server/test_step4.js referenced in editor metadata does not exist on disk.)
4. Frontend Architecture
Routing & Component Hierarchy (client/src/App.tsx, canvasStore.ts)
- Routing is implemented via window.history.pushState and popstate listeners in App.tsx and canvasStore.ts (/login, /register / /signup, /b/:boardId), with no external router package.
- App keeps <BoardWorkspace visible={authRoute === 'board'} /> mounted once entered (hasEnteredBoard) using CSS display: none/block so navigating to /login and back preserves canvas state cleanly.
State Management (canvasStore.ts)
- Single Zustand store holds:
  - Tool & Drawing State: activeTool, selectedFill, selectedStroke, strokeWidth, roughMode, theme, showGrid, zoom, canUndo, canRedo, hasObjects, selectedObject.
  - Workspace & Identity: boardId, boardTitle, nickname, userColor.
  - Auth & 1-Hour Session Timer: authRoute, authToken, authUser, guestSessionStartedAt, remainingSeconds, isEditLocked, isMeetingLimitModalOpen.
  - Multiplayer State: isConnected, mySocketId, collaborators, remoteLocks, followingSocketId.
  - Modals/Drawers: Share, AI Prompt, Templates, Workspaces, Shapes Library, Meeting Limit.
- On startup, App verifies persisted collabspace_auth_token against GET /api/auth/me and runs a 1-second setInterval calling tickMeetingTimer() for unauthenticated guests.
UI Composition & Communication
- useFabricCanvas (useFabricCanvas.ts) owns the imperative Fabric Canvas instance (canvasRef), local undo/redo JSON snapshot stack (historyRef), viewport transform state (canvasVpt), and exposes ~30 memoized action callbacks (addDrawioShape, applyTemplate, syncAddedObjects, changeSelectedFill, tidyUp, fitToContent, exportPNG, etc.) passed down by BoardWorkspace.
- TopBar (TopBar.tsx) uses a 3-section header:
  - Left: Brand badge, Workspaces trigger (authUser only), editable boardTitle (debounced + blur/Enter socketService.emitBoardRename), Live/Offline indicator.
  - Center: Renders <FloatingDock /> inline on viewports > 1180px (collapsing to row 2 below 1180px).
  - Right: Online collaborator avatars (click to Follow), guest countdown + Login button (or unified Account dropdown), Share button, Export dropdown (PNG/SVG/Clipboard/JSON), and Settings dropdown (Sketchy style, Dark/Light theme, Dot Grid, GitHub).
- Frontend Network Communication:
  - REST (fetch): authService.ts, workspaceService.ts, and aiCompiler.ts attach Authorization: Bearer <token> when present.
  - WebSocket (Socket.IO): socketService.ts updates Zustand directly for presence/locks/titles and delegates canvas geometry deltas to useFabricCanvas callbacks.
5. Backend Architecture
Express Server & Startup Sequence (server/src/index.ts)
1. connectDatabase() loads .env (from cwd, ../.env, or server/.env), sanitizes reserved password characters via normalizeMongoUri, and connects Mongoose to collabspaceDB (8s selection timeout).
2. authService.init() seeds demo@collabspace.app and merges any local .data/users.json accounts into MongoDB.
3. Express listens on PORT (3001 default), serving REST routes, Socket.IO, and (if client/dist exists) the SPA fallback index.html.
REST API Endpoints
Endpoint	Auth	Validator / Handler	Responsibility
POST /api/auth/register	Public	registerSchema (zod) -> authService.register	Hashes password (scryptSync), persists user, returns 30-day HMAC token
POST /api/auth/login	Public	loginSchema (zod) -> authService.login	Verifies password (timingSafeEqual), issues HMAC token
GET /api/auth/me	Bearer	requireAuthUser -> authService.getUserFromToken	Validates token and returns PublicUser
GET /api/boards	Bearer	roomManager.listBoardsForUser	Lists up to 50 boards where user is owner or collaborator, sorted by updatedAt
POST /api/boards	Bearer	roomManager.createBoardForUser	Generates nanoid(12) board ID, persists to boards & caches in RAM
PATCH /api/boards/:roomId	Bearer	boardTitleSchema -> roomManager.renameBoardById	Owner-checked rename; updates MongoDB/RAM and emits board_renamed to room
DELETE /api/boards/:roomId	Bearer	roomManager.deleteBoardForUser	Owner-checked delete across BoardModel, BoardObjectModel, and RAM
POST /api/ai/diagram	Public	aiDiagramPromptSchema -> generateDiagramWithGemini	Calls Gemini API, validates JSON with Zod, returns { topology, model }
GET /api/rooms/:roomId	Public	roomManager.loadOrCreateRoom	Returns room metadata (title, activeUserCount, objectCount, seqId)
GET /health	Public	getDatabaseStatus, isGeminiConfigured	Reports server, MongoDB connection mode/name, and AI readiness


Authentication & Authorization Flow
- Tokens: Custom stateless <base64url(payload)>.<hmac_sha256_sig> signed with process.env.AUTH_SECRET (or a hardcoded dev fallback if unset).
- HTTP Authorization: requireAuthUser enforces Bearer token validation for /api/auth/me and /api/boards*. Workspace PATCH / DELETE enforce ownerId === user.id (or orphan ownerId === null).
- Socket.IO Authorization & 1-Hour Guest Guard:
  - join_room verifies optional authToken and sets SocketSession { isAuthenticated, userId, guestStartedAt } inside roomManager.ts.
  - Write events (board_rename, object_lock, object_transforming, object_modified, object_added, object_removed, canvas_clear) pass through guardEditPermission() -> roomManager.canSocketEdit(socket.id), which emits session_expired if an unauthenticated socket exceeds FREE_MEETING_LIMIT_MS (3,600,000 ms).
6. Database Architecture
Configured in connection.ts (target DB: collabspaceDB, fallback to .data/users.json + RAM when disconnected). Three Mongoose collections are defined in models.ts:
text
+-------------------+       1 : N       +------------------------+       1 : N       +------------------------+

|      users        | ----------------> |         boards         | <---------------- |     board_objects      |

+-------------------+   (ownerId /      +------------------------+     (boardId)     +------------------------+

| userId (unique)   |   collaboratorIds)| boardId (unique, idx)  |                   | boardId (idx)          |

| name              |                   | ownerId (nullable,idx) |                   | objectId               |

| email (unique,idx)|                   | collaboratorIds ([idx])|                   |   unique(boardId,      |

| passwordHash      |                   | title                  |                   |          objectId)     |

| createdAt         |                   | seqId                  |                   | data (Mixed Fabric JSON)|

+-------------------+                   | objectCount            |                   | updatedAt              |

                                        | createdAt, updatedAt   |                   +------------------------+

                                        +------------------------+
How Data Persists
- Diagram Objects (including AI-generated elements): Normalized one document per Fabric object in board_objects (Schema.Types.Mixed storing id + geometry/style/connector/text fields). This avoids rewriting the entire board on single edits and prevents hitting MongoDB's 16 MB BSON document cap even with uploaded compressed images.
- Rooms / Workspaces: High-frequency telemetry (cursor_move, laser_pointer, viewport_move, object_transforming, 5s locks) lives strictly in RAM (RoomManager.rooms). Committed mutations (saveObject, deleteObject, clearCanvas, renameBoardBySocket) update RAM immediately for real-time broadcast and fire async MongoDB upserts/deletes (persistObjectUpsert, persistBoardMeta).
- Auto-Claiming & Mid-Session Login: If a guest sketches objects on an unowned board and then logs in (socket.emit('authenticate')), RoomManager.authenticateSocket claims ownerId and bulk-upserts all RAM objects into board_objects (persistAllObjects).
- Cold Hydration: loadOrCreateRoom hydrates BoardModel + BoardObjectModel into RAM (using pendingLoads to deduplicate concurrent joins), while the client falls back to localStorage (collabspace_board_<boardId>) if the server room returns empty.
7. Whiteboard Rendering Architecture
Powered by Fabric.js 7 wrapped inside useFabricCanvas.ts:
- Scene Graph & Interaction Modes:
  - Single Fabric <canvas> created on mount (selection: true, preserveObjectStacking: true, stopContextMenu: true).
  - Drag-to-size creation: On mouse:down for rectangle, circle, diamond, sticky, or arrow, creates a minimal preview shape (isDrawingShapeRef), updates bounds on mouse:move, and snaps back to select tool on mouse:up (or auto-sizes 120px/`160px` defaults on a simple click).
  - Freehand drawing: Uses Fabric PencilBrush, assigning generated id + isRough on path:created.
  - Inline Double-Click Text: handleDoubleClick inserts borderless IText directly at the clicked canvas point (or centered inside a double-clicked shape/group) and auto-deletes empty IText on text:editing:exited.
  - Images: File uploads, drag-and-drop, and Ctrl+V pastes pass through compressImageDataUrl (downscales raster images > 150 KB to max 1280px WebP/JPEG at 0.84 quality) before adding a FabricImage.
- Dual Architect / Sketchy Engine (roughRenderer.ts):
  - initRoughPatch() monkey-patches Rect, Circle, Polygon, Triangle, Ellipse, and FabricPath prototype._render.
  - Computes deterministic seeds via getSeedFromId(obj.id) and caches generated Rough.js Drawable objects (_roughDrawable / _roughCacheKey) so jitter stays steady across renders.
  - Paths flagged preserveFill && !isDiagramPath bypass Rough scribbling so brand vector logos (techIcons.ts) keep crisp brand fills even in Sketchy mode.
- Connectors, Snapping, Alignment & Viewports:
  - Magnetic Connectors (connectors.ts): Custom Fabric Control handles (startHandle, curveHandle, endHandle) attach lines to shape top/right/bottom/left anchors (fromId/`toId`), draw quadratic Bezier curves + arrowheads, and follow shapes via updateAttachedConnectors on move/tidy-up.
  - Alignment & Auto-Layout: snapping.ts draws 8px threshold pink guidelines during drag; tidyUp.ts spaces selected or all shapes vertically or horizontally.
  - Viewport Overlays: Dot grid background CSS transforms (canvasVpt + zoom), CanvasMinimap.tsx, CanvasScrollbars.tsx, and CanvasControls.tsx.
  - Shapes & Icons: shapeLibrary.ts + techIcons.ts provide 21 Draw.io shapes and 48 tree-shaken simple-icons Architecture Cards.
8. Real-Time Collaboration Architecture
Implemented over Socket.IO (maxHttpBufferSize: 5 MB, pingInterval: 10s, pingTimeout: 5s) connecting socketService.ts to server/src/index.ts:
Feature	Mechanism	Throttle / TTL
Room Lifecycle	join_room -> server hydrates room -> replies room_init (users, locks, objects, title, yourSocketId) -> broadcasts user_joined	On connect / board switch
Remote Cursors	World coords emitted via cursor_move -> cursor_update -> CSS translate3d transform in RemoteCursors.tsx	30 ms client throttle
Laser Pointer	laser_pointer broadcast -> 60fps requestAnimationFrame fading glowing trail on dedicated overlay LaserOverlay.tsx	16 ms throttle, 1200 ms decay
Follow Me Mode	Clicking a user avatar sets followingSocketId; presenter streams viewport_move -> user_viewport updates follower's viewportTransform	40 ms client throttle
Object Drag Lock	Selecting emits object_lock -> roomManager.acquireLock sets lock if unlocked/expired -> broadcasts object_locked; object_unlock or disconnect clears	5000 ms TTL
Live Transform & Commit	Dragging streams object_transforming; mouseup / style / text exit / delete commits object_added, object_modified, object_removed with monotonic seqId	30 ms drag throttle; unthrottled commits
Board Title Sync	Debounced board_rename persists title to MongoDB & emits board_renamed	500 ms debounce + blur/Enter


9. Gemini AI Integration
Here are the exact verified answers to all 13 points:
1. Where Gemini API is configured:
   - Server-side in server/src/services/aiService.ts, reading process.env.GEMINI_API_KEY (and optional process.env.GEMINI_MODEL) loaded from root .env via connection.ts. No Gemini SDK is installed; it uses Node's native fetch directly against generativelanguage.googleapis.com/v1beta/models/<model>:generateContent.
2. Which Gemini model is used:
   - Defined in GEMINI_ATTEMPTS (aiService.ts): optional GEMINI_MODEL first, then:
     1. gemini-3-flash-preview (thinkingBudget: 0, 22s timeout)
     2. gemini-flash-lite-latest (no thinkingConfig, 18s timeout)
     3. gemini-flash-latest (thinkingBudget: 0, 18s timeout)
3. Which backend route triggers AI operations:
   - POST /api/ai/diagram in server/src/index.ts (validated by aiDiagramPromptSchema: trimmed string, 3–800 chars). GET /health also reports { provider: 'gemini', configured: boolean }.
4. How prompts are constructed and sent:
   - callGeminiModel sends systemInstruction (SYSTEM_INSTRUCTION instructing a Principal Solutions Architect persona to output 9–14 nodes across 4–6 layers, 3–4 zones, and 10–18 edges) + contents user prompt ("Design a medium-level, detailed diagram ... for: ${prompt}") + generationConfig (temperature: 0.45, maxOutputTokens: 4096, responseMimeType: 'application/json', responseSchema: GEMINI_RESPONSE_SCHEMA).
5. What information is provided as context:
   - Only the static SYSTEM_INSTRUCTION (role rules, allowed shape/tech card IDs VALID_SHAPES, layout layer/`order` & zones instructions) and the user's raw prompt string. Zero existing canvas objects, board title, or prior conversation history are sent.
6. How responses are received and processed:
   - callGeminiModel extracts candidates[0].content.parts[0].text, calls JSON.parse(...), validates against Zod aiTopologySchema (min 1, max 24 nodes; max 45 edges; max 6 zones), replaces unknown kind values with 'rect', and strips edges referencing nonexistent or self-looping node IDs.
7. Format returned by Gemini:
   - Strict structured JSON enforced by both responseMimeType: 'application/json' and responseSchema: GEMINI_RESPONSE_SCHEMA, matching { title, direction: 'LR' | 'TB', zones, nodes, edges }.
8. How generated designs become whiteboard elements:
   - compileAndInjectDiagram computes coordinates and constructs native Fabric objects via buildDiagramNode:
     - tech-* kinds -> createDrawioShape -> createTechArchitectureCard (rounded card Group with brand SVG Path, badge, bold label, optional sublabel)
     - Draw.io icon kinds (browser, database, server, cloud, user-*, etc.) -> createDrawioShape + separate IText label/sublabel below
     - diamond, terminator, circle, rect -> Group containing colored vector geometry + Textbox
     - zones -> dashed backdrop Rect + uppercase IText header
     - edges -> magnetic createSmartConnector lines + pill-backed midpoint IText labels
9. How positions, dimensions, shapes, colors, text, and connections are decided:
   - Shapes, labels, sublabels, tones, layers, orders, zone groupings, and edge links are chosen semantically by Gemini.
   - Exact pixel (x, y) coordinates, dimensions, RGB hex fills/strokes (TONE_PALETTE), anchor sides (top/right/bottom/left), and skip-layer/backward Bezier curvatures are calculated deterministically on the client in aiCompiler.ts (LR: 285px X tiers, 178px Y spacing; TB: 205px Y tiers, 250px X spacing).
10. How generated elements are displayed on the canvas:
    - Added directly to the active Fabric Canvas in layer order (zones -> title -> nodes -> connectors -> edge labels), followed by requestAnimationFrame(() => fitToContent(1)) in App.tsx to frame the diagram inside the viewport.
11. Modify existing vs create new only:
    - Create new only. Because Gemini receives zero existing canvas state and compileAndInjectDiagram always places a fresh diagram around the current viewport center, AI cannot edit, refactor, connect to, or delete existing shapes on the board.
12. Error, timeout, and rate-limit handling:
    - Each attempt enforces AbortSignal.timeout(attempt.timeoutMs) (22s / 18s).
    - On HTTP 400, 404, 429, 503, or 504 timeout, generateDiagramWithGemini automatically fails over to the next entry in GEMINI_ATTEMPTS.
    - If GEMINI_API_KEY is missing (503 AI_NOT_CONFIGURED) or the server is offline (TypeError), client generateDiagramFromPrompt falls back to the local 3-pattern parsePromptToTopology. Other errors (429/`502`/`400`) show inline in AIPromptModal.tsx.
13. Token usage tracking:
    - Not implemented. callGeminiModel ignores payload.usageMetadata, and there are no token counters or usage logs in MongoDB or server logs.
10. Complete AI Generation Workflow (Verified Against Code)
text
[User types prompt in AIPromptModal]

        |  (Ctrl+Enter / Generate click -> App.handleGenerateAIDiagram)

        v

[aiCompiler.generateDiagramFromPrompt] -- POST /api/ai/diagram --> [Express aiDiagramPromptSchema (zod)]

        ^                                                                   |

        | (If 503/offline: local parsePromptToTopology fallback)            v

        |                                                       [aiService.generateDiagramWithGemini]

        |                                                                   |  (Tries GEMINI_ATTEMPTS w/ AbortSignal timeout)

        |                                                                   v

        |                                                       [Google Gemini API v1beta] (structured JSON schema)

        |                                                                   |

        | <--------- HTTP 200 { topology, model } <------------ [Zod aiTopologySchema validation + sanitize]

        v

[aiCompiler.compileAndInjectDiagram]

  -> Computes (layer, order) positions, draws Zones -> Title -> Nodes/TechCards -> Magnetic Connectors

  -> Calls canvas.add(obj) for every created FabricObject  <-- *Triggers canvas.on('object:added') emit #1*

        |

        v

[App.tsx -> useFabricCanvas.syncAddedObjects(created)]

  -> Saves Undo history + localStorage snapshot

  -> Emits socketService.emitObjectAdded(...)             <-- *Emits object_added #2 (duplicate)*

  -> Calls requestAnimationFrame(() => fitToContent(1))

        |

        v

[Socket.IO Server (index.ts)]

  -> guardEditPermission() checks 1h guest timer

  -> roomManager.saveObject(): updates RAM + seqId, async upserts BoardObjectModel & BoardModel (collabspaceDB)

  -> Broadcasts object_added to peer sockets -> Remote clients enliven objects onto their Fabric canvases

Key Verified Differences vs Idealized Flow:
1. The AI backend endpoint does not write to MongoDB and has no boardId; persistence happens only after the client compiles Fabric objects and emits object_added over Socket.IO.
2. object_added is currently emitted twice per AI object (once automatically by canvas.on('object:added') inside compileAndInjectDiagram, and again explicitly inside syncAddedObjects), causing redundant MongoDB updateOne writes and seqId increments.
3. Because zones, headings, extraLabels, and edge IText labels are separate ungrouped Fabric objects, users can drag zone backdrops away from nodes individually unless grouped or locked.
11. Important Files and Functions
Layer	File	Critical Symbols / Functions
App Shell	client/src/App.tsx	App, BoardWorkspace, handleGenerateAIDiagram
State Store	client/src/store/canvasStore.ts	useCanvasStore, switchBoard, setAuthSession, logout, tickMeetingTimer
Canvas Engine	client/src/hooks/useFabricCanvas.ts	useFabricCanvas, compressImageDataUrl, applyStylePropertyToObject, saveHistory, undo, redo, fitToContent, syncAddedObjects
Sketch Engine	client/src/utils/roughRenderer.ts	initRoughPatch, getSeedFromId, renderRoughConnector
Shapes & Tech Icons	client/src/utils/shapeLibrary.ts, techIcons.ts	DRAWIO_SHAPES, createDrawioShape, TECH_ICONS, createTechArchitectureCard
Connectors & Snap	client/src/utils/connectors.ts, snapping.ts, tidyUp.ts	createSmartConnector, attachArrowHead, updateAttachedConnectors, handleObjectSnapping, tidyUpCanvasObjects
Client Services	socketService.ts, aiCompiler.ts, workspaceService.ts	SocketService, generateDiagramFromPrompt, compileAndInjectDiagram, fetchWorkspacesRequest
Server Core	server/src/index.ts, roomManager.ts	startServer, requireAuthUser, RoomManager, loadOrCreateRoom, saveObject, canSocketEdit
Server DB & Auth	connection.ts, models.ts, authService.ts	connectDatabase, normalizeMongoUri, UserModel, BoardModel, BoardObjectModel, AuthService
Server AI	server/src/services/aiService.ts	generateDiagramWithGemini, callGeminiModel, aiTopologySchema


12. Existing Strengths
1. Clean Separation of Hot Telemetry vs Committed Persistence: Real-time cursors, laser trails, viewport follow, and drag locks run purely in RAM/WebSockets with zero DB overhead, while committed objects normalize into board_objects to avoid the 16 MB BSON cap.
2. Resilient MongoDB URI Sanitizer & Graceful Fallback: normalizeMongoUri safely URL-encodes special password symbols (@, etc.), and auth/rooms degrade gracefully to JSON/RAM when DB is disconnected.
3. Zero-CDN Vector Brand Library: 48 tree-shaken simple-icons paths render cleanly in Fabric without CORS taint errors during PNG/SVG/clipboard export and compress minimal JSON in MongoDB.
4. Deterministic Sketch Rendering & Client Image Compression: getSeedFromId eliminates Rough.js frame flicker, while compressImageDataUrl shrinks > 150 KB uploaded photos before DB/Socket sync.
5. Structured AI Output Validation & Failover: Gemini responseSchema + server zod sanitization + per-model thinkingConfig awareness (GEMINI_ATTEMPTS) with automatic 503/`429`/`504`/`400` failover prevents raw-text parsing failures.
13. Confirmed Problems (Verified in Code)
Collaboration, Sync & Canvas Bugs
1. Double object_added emissions on creation: canvas.on('object:added') (useFabricCanvas.ts) emits object_added, AND handleMouseUp, syncAddedObjects, addImageFromURL, duplicateSelected, groupSelected, and ungroupSelected call socketService.emitObjectAdded(...) again -> duplicates room.seqId bumps and MongoDB writes.
2. Remote Group mutations fail to update child text/fills: socketService.onRemoteObjectModified (useFabricCanvas.ts) runs existing.set(objData) directly. On Fabric Groups (Sticky Notes, AI Nodes, Tech Cards, Draw.io Shapes), this does not re-hydrate modified inner Textbox text or child fill/stroke changes on collaborator screens.
3. Undo / Redo & Arrow-Key Nudge are local-only: undo / redo (useFabricCanvas.ts) load local JSON snapshots without syncing diffs to Socket.IO/MongoDB; arrow-key nudging (lines 1483–1518) updates localStorage via saveHistory() but never emits object_modified.
4. Partial serialization in Duplicate / Group / Ungroup: useFabricCanvas.ts emits abbreviated attribute arrays instead of CUSTOM_SERIALIZE_PROPS (dropping isCompoundShape, preserveFill, fontFamily, etc.), and ungroupSelected permits breaking apart isCompoundShape cards/diamonds into raw internal primitives.
5. Minimap & Scrollbar bounding-box offset for centered objects: CanvasMinimap.tsx and CanvasScrollbars.tsx assume originX: 'left' (obj.left + width), shifting center-anchored AI nodes, Tech Cards, and Draw.io shapes down-right in the minimap/scrollbars.
6. Duplicate image upload listeners / missing drop cleanup?: On boardId change, handleObjectMoving locks aren't invalidated if a deleted workspace still had open sockets (deleteBoardForUser doesn't notify/disconnect active room sockets).
Security, Validation & Quota Gaps
7. Unrestricted CORS fallback in production: corsOriginHandler ends with return callback(null, true), allowing any origin in production regardless of allowedOrigins.
8. Unauthenticated & Unthrottled /api/ai/diagram: Anyone on the internet can hit POST /api/ai/diagram repeatedly with no rate limit or quota guard, exhausting GEMINI_API_KEY free-tier limits.
9. Spoofable Guest 1-Hour Timer: roomManager.ts trusts client-supplied guestStartedAt as long as <= Date.now(), so clearing localStorage or reconnecting with a new timestamp resets the 1-hour limit.
10. No Board-Level Access Control: Knowing any roomId grants full read/write via WebSockets and GET /api/rooms/:roomId; AUTH_SECRET also falls back to a known static string if unset on deployment.
AI Integration Gaps
11. No Existing-Canvas Context (Cannot Edit/Extend Boards): Gemini sees only the prompt string, never current board objects.
12. Zero Token/Quota Metering: usageMetadata from Gemini is discarded.
13. Simple Layered Grid Only: No edge-crossing minimization (barycenter ordering), no orthogonal obstacle avoidance, and fixed midpoint edge labels can overlap when multiple lines share a corridor.
14. Potential Improvements
Area	Improvement	Impact
AI Editing & Context	Send summarized JSON of existing canvas nodes (id, label, kind, x, y) or currently selected objects to Gemini so prompts like "Add a Redis cache between API and MongoDB" modify/extend rather than overwrite/ignore existing work	High
AI Layout & Edge Routing	Add lightweight Dagre / ELKjs (elkjs or custom Sugiyama layer crossing minimization + orthogonal polyline routing) in aiCompiler.ts, and place zone backdrops in a non-draggable or grouped sub-layer	High
AI Cost & Quota Control	Log Gemini usageMetadata tokens, add express-rate-limit on /api/ai/diagram and /api/auth/*, and enforce daily AI quotas per user/IP	High
Sync & Undo Integrity	Remove redundant emitObjectAdded calls (use a single clean emission path), emit deltas on Undo/Redo and arrow-key nudges, re-enliven Groups in onRemoteObjectModified, and block ungroupSelected on isCompoundShape	High
Frontend Bundle Split	Client bundle is 856.07 kB (264.70 kB gzip); lazy-load ShapesPanel / techIcons (React.lazy) and auth/modals so initial page load drops dramatically	Medium
Server Memory & Security	Enforce allowedOrigins strictly in production CORS, move guestStartedAt enforcement server-side (e.g. keyed by IP/signed guest cookie), add room-idle RAM eviction timer even when objects.length > 0 once DB-persisted, and notify room sockets on DELETE /api/boards/:roomId	High
Canvas Overlays Accuracy	Update CanvasMinimap and CanvasScrollbars to respect originX === 'center' / originY === 'center' just like fitToContent	Low


15. Recommended Production-Level Architecture
Keeping your existing React + Fabric.js + Express + Socket.IO + MongoDB stack intact, a production-ready upgrade path requires focused incremental additions rather than a rewrite:
text
                        [ Cloud / CDN / HTTPS Edge ]

                                     |

        +----------------------------+----------------------------+

        | REST APIs (Express + Zod + RateLimiter)                 | WebSockets (Socket.IO)

        v                                                         v

+------------------------------+                        +------------------------------+

| Auth & Board Guard Middleware|                        | RoomManager + Sync Engine    |

| - Require AUTH_SECRET in prod|                        | - Server-enforced guest TTL  |

| - Board Visibility ACL       |                        | - Idle RAM eviction -> DB    |

|   (Public Link / Private)    |                        | - Re-enliven Group deltas    |

+------------------------------+                        +------------------------------+

        |                                                         |

        +---> [ AI Orchestrator Service (aiService.ts) ]          |

        |       - Optional serialized Canvas Context              |

        |       - Gemini structured JSON + Zod validation         |

        |       - usageMetadata token logging -> MongoDB          |

        |       - Per-user / per-IP rate limiting                 |

        |                                                         |

        +------------------------+--------------------------------+

                                 v

                [ MongoDB Atlas (collabspaceDB) ]

                  - users (scrypt hashes, quotas)

                  - boards (ownerId, sharing ACL, title, seqId)

                  - board_objects (normalized per-shape JSON)

                  - ai_usage_logs (optional token/cost audit)

I now have a complete picture of CollabSpace end-to-end and will wait for your next instructions on which fixes or advanced AI features you want to prioritize first!