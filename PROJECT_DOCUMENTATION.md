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
