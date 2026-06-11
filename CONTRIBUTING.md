# 🤝 Contributing to GenCAD

Thank you for your interest in contributing to **GenCAD** — an AI-powered, browser-based 3D CAD studio! We welcome contributions of all kinds: bug fixes, new features, documentation improvements, and more.

---

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [How to Contribute](#how-to-contribute)
- [Development Setup](#development-setup)
- [Branch Naming](#branch-naming)
- [Commit Messages](#commit-messages)
- [Pull Request Process](#pull-request-process)
- [Priority Areas](#priority-areas)
- [Community](#community)

---

## 📜 Code of Conduct

Be kind, respectful, and constructive. We are committed to providing a welcoming and inclusive environment. Harassment, discrimination, or abusive behavior will not be tolerated.

---

## 🚀 Getting Started

1. **Fork** the repository on GitHub
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/YOUR_USERNAME/generative-CAD.git
   cd generative-CAD/app
   ```
3. **Install dependencies:**
   ```bash
   npm install
   ```
4. **Set up your API key:**
   ```bash
   echo "VITE_GEMINI_API_KEY=your_key_here" > .env
   ```
   Get a free key at [aistudio.google.com](https://aistudio.google.com/app/apikey)
5. **Start the dev server:**
   ```bash
   npm run dev
   ```

---

## 🛠️ How to Contribute

### 🐛 Reporting Bugs

- Use the **GitHub Issues** tab
- Include: OS, browser, steps to reproduce, expected vs actual behavior
- Attach screenshots or screen recordings if possible

### 💡 Suggesting Features

- Open a **GitHub Issue** with the label `enhancement`
- Describe the feature, its use case, and any implementation ideas

### 🔧 Submitting Code

1. **Check existing issues** — make sure your change isn't already being worked on
2. **Comment on an issue** to claim it, or open a new one
3. **Create a feature branch** from `main`
4. **Write clean, typed code** (TypeScript is required)
5. **Test your changes** thoroughly in the browser
6. **Submit a Pull Request**

---

## 🔧 Development Setup

### Requirements

| Tool | Version |
|------|---------|
| Node.js | 20+ |
| npm | 9+ |
| Browser | Chrome/Edge (WebGL 2.0 required) |

### Project Structure

```
generative-CAD/
├── README.md               # Main documentation
├── CONTRIBUTING.md         # This file
├── docs/images/            # Documentation images
└── app/
    └── src/
        ├── App.tsx         # Main application (entry point for most features)
        ├── cad-engine.ts   # CAD geometry engine (primitives, CSG, gears)
        ├── cad-generator.ts# Gemini AI → CAD code pipeline
        ├── hunyuan3d.ts    # AI mesh generation (Shap-E, Hunyuan3D)
        └── glb-loader.ts   # GLB/GLTF file loading
```

### Key Commands

```bash
npm run dev        # Start development server (http://localhost:5173)
npm run build      # Build for production
npm run lint       # Run ESLint
npm run preview    # Preview production build
```

---

## 🌿 Branch Naming

Use descriptive branch names:

| Type | Format | Example |
|------|--------|---------|
| Feature | `feature/description` | `feature/fillet-tool` |
| Bug fix | `fix/description` | `fix/csg-union-crash` |
| Docs | `docs/description` | `docs/api-reference` |
| Refactor | `refactor/description` | `refactor/cad-engine` |

---

## ✍️ Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add fillet/chamfer tool to CAD engine
fix: resolve CSG union producing inverted normals
docs: update README with deployment instructions
refactor: split App.tsx into smaller components
style: fix toolbar alignment on mobile
test: add unit tests for gear generator
```

---

## 📬 Pull Request Process

1. **Update the README** if you're adding a feature or changing behavior
2. **Ensure your branch is up to date** with `main` before submitting
3. **Fill out the PR template** completely
4. **Request a review** — PRs require at least 1 approval
5. **Respond to feedback** promptly

### PR Checklist

- [ ] Code compiles without errors (`npm run build`)
- [ ] No ESLint errors (`npm run lint`)
- [ ] Tested in browser (Chrome/Edge recommended)
- [ ] README updated if needed
- [ ] Screenshots added for UI changes

---

## 🎯 Priority Areas for Contribution

We especially welcome contributions in these areas:

| Area | Description | Difficulty |
|------|-------------|-----------|
| 🔧 **Fillet/Chamfer** | Add edge rounding/chamfering to CAD engine | Hard |
| 🔀 **Pattern Tools** | Linear, circular, mirror array operations | Medium |
| 📐 **Constraint System** | Parallel, perpendicular, concentric constraints | Hard |
| 📱 **Mobile Responsive** | Make the UI work on tablets/mobile | Medium |
| 🌐 **WebSocket Collab** | Real-time multi-user scene editing | Hard |
| 📄 **STEP Export** | Add STEP/IGES format export | Hard |
| 🧪 **Unit Tests** | Add tests for CAD engine functions | Easy |
| 📚 **Documentation** | Improve API docs and tutorials | Easy |
| 🎨 **Themes** | Add light mode and custom color themes | Easy |
| ⌨️ **Keyboard Shortcuts** | Expand hotkey support | Easy |

---

## 💬 Community

- **Discussions**: Use [GitHub Discussions](../../discussions) for questions and ideas
- **Issues**: Use [GitHub Issues](../../issues) for bugs and feature requests
- **Pull Requests**: Submit code contributions via [GitHub PRs](../../pulls)

---

*Happy coding! 🚀 Let's build the future of AI-powered CAD together.*
