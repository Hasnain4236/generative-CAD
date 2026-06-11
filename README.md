<div align="center">

<img src="docs/images/hero.png" alt="GenCAD Hero Banner" width="100%"/>

# 🏗️ GenCAD — AI-Powered 3D CAD Studio

### *Describe it. Generate it. Export it.*

**A fully browser-based 3D CAD modeling environment powered by Google Gemini AI. Engineers, designers, and creators can generate, edit, and export precision 3D models using natural language — no installation, no expensive licenses, no steep learning curve.**

[![Built with React](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.183-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Gemini AI](https://img.shields.io/badge/Gemini_2.5_Flash-Google_AI-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-brightgreen?style=for-the-badge&logo=github)](CONTRIBUTING.md)
[![Stars](https://img.shields.io/github/stars/Hasnain4236/generative-CAD?style=for-the-badge&color=gold)](https://github.com/Hasnain4236/generative-CAD/stargazers)

[🚀 Try It Live](#-getting-started) · [📖 Documentation](#-table-of-contents) · [🤝 Contribute](CONTRIBUTING.md) · [🐛 Report Bug](https://github.com/Hasnain4236/generative-CAD/issues) · [💡 Request Feature](https://github.com/Hasnain4236/generative-CAD/issues)

</div>

---

## 🎬 Demo

<div align="center">
<img src="docs/images/ui-overview.png" alt="GenCAD Full UI Overview" width="100%"/>
<br/><em>Full CAD studio: scene tree, 3D viewport, properties panel — all in your browser</em>
</div>

---

## 📋 Table of Contents

- [🎯 Problem Statement](#-problem-statement)
- [💡 Our Solution](#-our-solution--gencad)
- [✨ Key Features](#-key-features)
- [📸 Screenshots](#-screenshots)
- [🏛️ System Architecture](#-system-architecture)
- [🔧 Tech Stack](#-tech-stack)
- [🧠 AI Generation Pipeline](#-ai-generation-pipeline)
- [⚙️ CAD Engine](#-cad-engine)
- [📦 Core Modules](#-core-modules)
- [🚀 Getting Started](#-getting-started)
- [📁 Project Structure](#-project-structure)
- [🔮 Roadmap](#-roadmap)
- [🤝 Contributing](#-contributing)
- [👥 Team](#-team)
- [📄 License](#-license)

---

## 🎯 Problem Statement

Traditional CAD software (SolidWorks, AutoCAD, Fusion 360) suffers from critical bottlenecks:

| Problem | Impact |
|---------|--------|
| 🧗 **Steep learning curve** | Weeks/months of training before becoming productive |
| 💸 **Expensive licenses** | $1,000–$10,000/year per seat |
| 🖥️ **Desktop-only** | No real-time collaboration, no cross-platform access |
| 🤖 **No AI integration** | Every shape must be manually constructed, point by point |
| 🏋️ **Heavy installations** | 5–20 GB installs, high system requirements |

> **What if anyone could describe a 3D model in plain English and get precise, engineering-grade geometry in seconds — right in their browser?**

---

## 💡 Our Solution — GenCAD

GenCAD is a **web-based AI CAD studio** that combines the power of:

- 🧠 **Google Gemini 2.5 Flash** — understands natural language and generates executable parametric CAD code
- 🎮 **Three.js + React Three Fiber** — real-time 3D rendering at 60fps, entirely in the browser
- ⚙️ **CSG Boolean Operations** (`three-bvh-csg`) — precise boolean geometry (union, subtract, intersect)
- 🤖 **HuggingFace AI Models** (Shap-E, Hunyuan3D-2) — for organic mesh generation

### GenCAD vs Traditional CAD

| Feature | Traditional CAD | **GenCAD** |
|---------|:--------------:|:----------:|
| Learning curve | Weeks | **Minutes** |
| Platform | Desktop only | **Any Browser** |
| AI Generation | ❌ | ✅ **Text → 3D** |
| Cost | $1,000+/year | **Free** |
| Installation | 5–20 GB | **Zero (web app)** |
| Collaboration | Limited | **Built for web** |
| Export formats | Proprietary | **OBJ, STL, JSON** |

---

## ✨ Key Features

### 🤖 AI-Powered Generation

<div align="center">
<img src="docs/images/ai-generation.png" alt="AI Text-to-3D Generation" width="90%"/>
<br/><em>Type a description → Gemini generates precise CAD code → 3D model appears instantly</em>
</div>

<br/>

| Mode | Description | Speed | Best For |
|------|-------------|-------|----------|
| 🔩 **AI CAD** | Gemini generates executable CAD code → precise parametric geometry | ~5–10s | Gears, bolts, buildings, mechanical parts |
| 🎨 **AI Mesh** | Shap-E / Hunyuan3D generates organic 3D meshes via HuggingFace | ~30–60s | Figurines, artistic shapes, organic forms |

### ⚙️ Boolean / CSG Operations

<div align="center">
<img src="docs/images/csg-operations.png" alt="CSG Boolean Operations" width="90%"/>
<br/><em>Drill holes, merge shapes, and intersect volumes with precision CSG operations</em>
</div>

<br/>

- **Subtract** — Cut one shape from another (e.g., drill a hole through a block)
- **Union** — Merge two shapes into one watertight solid
- **Intersect** — Keep only the overlapping volume
- Powered by `three-bvh-csg` with BVH acceleration for blazing performance

### 📐 Precision Tools

<div align="center">
<img src="docs/images/measurement-tool.png" alt="Measurement Tool" width="90%"/>
<br/><em>Click-to-measure tool shows exact 3D distances in real time</em>
</div>

<br/>

- **Snap-to-grid** — Configurable 1m grid with magnetic snapping
- **Measurement tool** — Click two points to measure exact 3D distance
- **Wireframe mode** — Toggle wireframe rendering for geometry inspection
- **Perspective / Orthographic** camera views
- **Transform gizmos** — Move (W), Rotate (E), Scale (R) with visual handles

### 🎨 Interactive 3D Editor
- **Primitive library** — Box, Sphere, Cylinder, Cone, Torus with parametric sliders
- **Multi-select** — Shift+click to select multiple objects
- **Object grouping** — Group/ungroup for complex assemblies
- **Real-time properties panel** — Position, rotation, scale, color, and material controls

### 🖌️ Sketch-to-3D
- Built-in **HTML5 Canvas sketch pad** with drawing tools
- **Gemini Vision API** analyzes sketches and generates matching 3D objects
- Supports **image-to-3D** upload for reference photos

### 💬 AI Scene Copilot
- **Floating chat panel** for conversational scene editing
- Context-aware — knows your current scene and selected objects
- Natural language commands: *"Make it twice as big"*, *"Add a red sphere on top"*, *"Change color to blue"*

### 📦 Export & File I/O
- **Save/Load** scenes as JSON
- **Export OBJ** — Industry-standard 3D format
- **Export STL** — Binary STL for 3D printing
- **Undo / Redo** — Full history stack with keyboard shortcuts

---

## 🏛️ System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        GenCAD Frontend                          │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│  │  React +  │  │  Three.js +  │  │    Shadcn/ui + Radix     │  │
│  │   Vite    │  │    R3F +     │  │    53 UI Components      │  │
│  │  SPA App  │  │    Drei      │  │    Tailwind CSS v3       │  │
│  └─────┬─────┘  └──────┬───────┘  └────────────┬─────────────┘  │
│        │               │                       │                │
│  ┌─────┴───────────────┴───────────────────────┴─────────────┐  │
│  │                     App.tsx (2,600+ LOC)                   │  │
│  │  Scene State · Object CRUD · Transform · History · Export  │  │
│  └─────┬───────────────┬───────────────────────┬─────────────┘  │
│        │               │                       │                │
│  ┌─────┴──────┐  ┌─────┴──────┐  ┌─────────────┴────────────┐  │
│  │ CAD Engine  │  │    CAD      │  │     Hunyuan3D / Shap-E   │  │
│  │(cad-engine) │  │ Generator   │  │     Mesh Generation      │  │
│  │             │  │(cad-gen-ts) │  │     (hunyuan3d.ts)       │  │
│  │• Primitives │  │• Gemini     │  │• @gradio/client          │  │
│  │• Extrude    │  │  prompt     │  │• Fallback chain:         │  │
│  │• Revolve    │  │  → code     │  │  Hunyuan → ShapE →      │  │
│  │• CSG Ops    │  │  → execute  │  │  Gemini JSON fallback    │  │
│  │• Gears      │  │• Sandbox    │  │• GLB buffer loading      │  │
│  │• Bolts      │  │  execution  │  │                          │  │
│  └─────────────┘  └─────┬──────┘  └──────────────────────────┘  │
│                         │                                       │
└─────────────────────────┼───────────────────────────────────────┘
                          │
              ┌───────────┴───────────┐
              │   Google Gemini API   │
              │   (gemini-2.5-flash)  │
              │                       │
              │ • Text → CAD Code     │
              │ • Text → JSON Prims   │
              │ • Sketch → 3D (Vision)│
              │ • Chat Copilot        │
              └───────────────────────┘
```

---

## 🔧 Tech Stack

### Frontend Framework

| Technology | Version | Purpose |
|-----------|---------|---------|
| **React** | 19.2 | UI framework with hooks & functional components |
| **TypeScript** | 5.9 | Type-safe development |
| **Vite** | 7.2 | Lightning-fast HMR dev server & build tool |

### 3D Graphics & CAD

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Three.js** | 0.183 | Core 3D rendering engine (WebGL) |
| **@react-three/fiber** | 9.5 | React renderer for Three.js |
| **@react-three/drei** | 10.7 | OrbitControls, TransformControls, Grid, and more |
| **three-bvh-csg** | 0.0.18 | Boolean CSG operations with BVH acceleration |
| **three-mesh-bvh** | 0.9 | Bounding Volume Hierarchy for mesh optimization |

### AI & Machine Learning

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Google Generative AI SDK** | 0.24 | Gemini 2.5 Flash for code gen, vision, and chat |
| **@gradio/client** | 2.1 | HuggingFace Spaces for Shap-E and Hunyuan3D |

### UI Component Library

| Technology | Version | Purpose |
|-----------|---------|---------|
| **Shadcn/ui** | Latest | 53 pre-built accessible UI components |
| **Radix UI** | Various | Headless accessible primitives |
| **Tailwind CSS** | 3.4 | Utility-first CSS framework |
| **Lucide React** | 0.562 | Beautiful, consistent icon set |

---

## 🧠 AI Generation Pipeline

### Mode 1: AI CAD — Precision Code Generation

This is GenCAD's core innovation: **Gemini generates executable CAD code**, not just coordinates.

```
User Prompt ──→ Gemini 2.5 Flash ──→ JavaScript CAD Code ──→ Sandbox Execution ──→ BufferGeometry
     │                  │                      │                      │                   │
  "A spur gear    System prompt with      makeGear(20,2,10)    new Function()        Three.js
   with 20        full CAD API docs       booleanSubtract()    execution with        geometry
   teeth"         teaches Gemini          extrudeProfile()     CAD_API exposed       ready to
                  our API                                      as parameters         render
```

**Why code generation, not just JSON coordinates?**

| Approach | Precision | Complexity | Bundle Size |
|----------|-----------|------------|-------------|
| JSON coordinates | ❌ Approximate | Simple shapes only | Small |
| **Gemini → CAD Code** | ✅ **Exact math** | Gears, threads, involute curves | **Small** |
| WASM CAD kernel | ✅ Exact | Very complex | **65MB overhead** |

### Mode 2: AI Mesh — Neural 3D Generation

```
User Prompt ──→ Hunyuan3D-2 (GPU) ──→ GLB Mesh
                     ↓ (fallback)
               Shap-E (confirmed) ──→ GLB Mesh
                     ↓ (fallback)
               Gemini JSON Prims ──→ Composed primitives
```

**Intelligent fallback chain** ensures the user always gets a result — even if cloud GPUs are busy.

---

## ⚙️ CAD Engine

Our custom CAD engine (`cad-engine.ts`, 473 LOC) provides precision geometry with **zero WASM overhead**.

### Primitive Builders
```typescript
makeBox(width, height, depth)
makeCylinder(radius, height, segments, radiusTop)
makeSphere(radius, segments)
makeCone(radius, height, segments)
makeTorus(radius, tube, segments)
```

### Profile Operations
```typescript
extrudeProfile(points, depth, bevel, bevelRadius)  // 2D → 3D extrusion
revolveProfile(points, angle, segments)             // Lathe/revolution
```

### Boolean CSG
```typescript
booleanUnion(geoA, geoB, posB, rotB)      // Merge solids
booleanSubtract(geoA, geoB, posB, rotB)   // Cut/drill
booleanIntersect(geoA, geoB, posB, rotB)  // Overlap only
```

### Complex Shape Generators
```typescript
makeGear(numTeeth, module, faceWidth, pressureAngle, holeRadius)
// → Involute gear profiles with precise pitch/addendum/dedendum

makeBolt(shankRadius, shankLength, headRadius, headHeight, threadPitch)
// → Hexagonal head + threaded shank with metric pitch

makeWall(length, height, thickness)
makeRoof(width, depth, peakHeight)
```

---

## 📦 Core Modules

| Module | File | LOC | Description |
|--------|------|-----|-------------|
| **Main App** | `App.tsx` | 2,605 | Scene management, UI, AI generation orchestration |
| **CAD Engine** | `cad-engine.ts` | 473 | Primitives, CSG booleans, gear/bolt generators |
| **CAD Generator** | `cad-generator.ts` | 221 | Gemini prompt engineering + sandboxed execution |
| **Mesh Generator** | `hunyuan3d.ts` | 200 | Hunyuan3D / Shap-E integration with fallback chain |
| **GLB Loader** | `glb-loader.ts` | 228 | GLTF/GLB binary parsing & geometry extraction |
| **UI Components** | `components/ui/` | 53 files | Full Shadcn/ui component library |

**Total codebase**: ~4,500+ lines of custom application code

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 20+
- **npm** 9+
- **Gemini API Key** — Free at [aistudio.google.com](https://aistudio.google.com/app/apikey)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Hasnain4236/generative-CAD.git
cd generative-CAD/app

# 2. Install dependencies
npm install

# 3. Set up your API key
echo "VITE_GEMINI_API_KEY=your_api_key_here" > .env

# 4. Start the dev server
npm run dev
```

The app will be available at **http://localhost:5173/**

### Build for Production

```bash
npm run build
npm run preview
```

### Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Q` | Select mode |
| `W` | Move/Translate |
| `E` | Rotate |
| `R` | Scale |
| `Del` | Delete selected |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` | Redo |
| `Ctrl+S` | Save scene |
| `Ctrl+D` | Duplicate |

---

## 📁 Project Structure

```
generative-CAD/
├── README.md                       # This file
├── CONTRIBUTING.md                 # Contribution guide
├── .gitignore                      # Git ignore rules
├── docs/
│   └── images/                     # Documentation screenshots
│       ├── hero.png
│       ├── ui-overview.png
│       ├── ai-generation.png
│       ├── csg-operations.png
│       └── measurement-tool.png
└── app/
    ├── .env                        # ⚠️ API key (never commit this!)
    ├── index.html                  # Entry HTML
    ├── package.json                # Dependencies & scripts
    ├── vite.config.ts              # Vite configuration
    ├── tailwind.config.js          # Tailwind CSS theme
    ├── tsconfig.json               # TypeScript config
    └── src/
        ├── main.tsx                # React entry point
        ├── App.tsx                 # Main application (2,600+ LOC)
        ├── App.css                 # Application styles
        ├── cad-engine.ts           # CAD geometry engine
        ├── cad-generator.ts        # Gemini → CAD code pipeline
        ├── hunyuan3d.ts            # AI mesh generation
        ├── glb-loader.ts           # GLB/GLTF loading
        ├── components/ui/          # 53 Shadcn/ui components
        ├── hooks/                  # Custom React hooks
        └── lib/                    # Utility functions
```

---

## 🔮 Roadmap

### ✅ Completed Phases

- [x] **Phase 1** — Core 3D editor (primitives, gizmos, properties, undo/redo)
- [x] **Phase 2** — AI generation (Gemini text-to-3D, sketch-to-3D, AI Copilot)
- [x] **Phase 3** — Precision CAD (custom engine, CSG booleans, gears, bolts)
- [x] **Phase 4** — Advanced features (AI mesh, GLB loading, STL/OBJ export, measurement)

### 🚧 Upcoming

- [ ] **Phase 5** — Real-time collaboration (WebSocket/WebRTC multi-user)
- [ ] **Phase 6** — Advanced operations (fillet, chamfer, patterns, constraints)
- [ ] **Phase 7** — Platform (PWA, mobile, STEP/IGES, AR/VR via WebXR)
- [ ] **Phase 8** — AI Evolution (voice-to-CAD, generative design, FEA preview)

See [CONTRIBUTING.md](CONTRIBUTING.md) to help build these features!

---

## 🏆 Technical Highlights

### 1. Zero-WASM CAD Precision
Engineering-grade precision **without** the ~65MB OpenCascade.js WASM bundle. Our custom engine uses Three.js + BVH-accelerated CSG to produce involute gear profiles, threaded bolts, and complex assemblies — all in <1MB of JavaScript.

### 2. AI Code-as-CAD
Gemini doesn't just output coordinates — it writes **executable CAD programs** using our API. It expresses loops, trigonometry, and conditional logic to create geometry impossible with simple JSON output.

### 3. Sandboxed AI Execution
AI-generated code runs in a restricted `new Function()` sandbox with only the CAD API exposed. No `import`, no `require`, no side effects — **safe by design**.

### 4. Intelligent Fallback Chain
Mesh generation gracefully degrades: Hunyuan3D-2 (best quality) → Shap-E (reliable) → Gemini JSON primitives (always works). Users always get a result.

### 5. Full Browser-Native
No plugins, no installs, no server infrastructure. The entire application runs client-side with only API calls to Gemini and HuggingFace Spaces.

---

## 🤝 Contributing

We welcome contributions! GenCAD is an open project and we'd love your help building the future of AI-powered CAD.

- 📖 Read the [Contributing Guide](CONTRIBUTING.md)
- 🐛 [Report a Bug](https://github.com/Hasnain4236/generative-CAD/issues/new?labels=bug)
- 💡 [Request a Feature](https://github.com/Hasnain4236/generative-CAD/issues/new?labels=enhancement)
- 💬 [Start a Discussion](https://github.com/Hasnain4236/generative-CAD/discussions)

**Priority contributions needed:** Fillet/chamfer tools, mobile responsiveness, unit tests, WebSocket collaboration. See the [full priority list](CONTRIBUTING.md#-priority-areas-for-contribution).

---

## 👥 Team

| Role | Name |
|------|------|
| **Lead Developer & Designer** | Hasnain |

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

You are free to use, modify, and distribute this software. If you build something cool with GenCAD, we'd love to hear about it!

---

<div align="center">

**⭐ If GenCAD saved you time or inspired you, please star this repo! It helps others discover the project.**

[![Star History Chart](https://img.shields.io/github/stars/Hasnain4236/generative-CAD?style=social)](https://github.com/Hasnain4236/generative-CAD/stargazers)

**Built with ❤️ using Google Gemini AI, Three.js, and React**

*GenCAD — Turning ideas into precise 3D reality*

</div>
