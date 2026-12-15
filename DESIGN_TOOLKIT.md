# AIMS Frontend Design Toolkit

Prepared environment for redesigning the **AIMS (Academic Information Management System)** frontend without modifying existing application routes, authentication, APIs, or database logic.

## 1. Existing AIMS Stack Baseline

Verified from [package.json](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/package.json) and [frontend/](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend):

- **UI Runtime:** React `^19.3.1`, React DOM `^19.3.1` (JavaScript `.jsx`, no TypeScript)
- **Routing:** `react-router-dom` `^7.18.7` (`BrowserRouter` in [App.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/App.jsx))
- **Build Tool:** Vite `^8.4.2` + `@vitejs/plugin-react` `^6.3.1`
- **Authentication:** `@clerk/react` `^6.22.1` ([main.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/main.jsx))
- **Styling:** Plain CSS ([Login.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/Login.css), [Dashboard.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/Dashboard.css)) — Tailwind CSS is not currently installed
- **Backend / DB:** FastAPI + PostgreSQL (`backend/app/`)

---

## 2. Installed Agent Skills (`.agents/skills/`)

All 16 skills are installed in project-local [.agents/skills/](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/.agents/skills) (tracked in [skills-lock.json](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/skills-lock.json)) and auto-discovered by Antigravity:

| Category | Skill(s) | Official Source | Purpose in AIMS |
| :--- | :--- | :--- | :--- |
| **UI Craft & Art Direction** | `impeccable` | `pbakaus/impeccable` | Core UI design critique, hierarchy, typography, color tokens, and `DESIGN.md` creation |
| **Visual Taste & Anti-Template** | `design-taste-frontend` | `Leonxlnx/taste-skill` | High-craft visual judgment, avoiding generic SaaS/card layouts |
| **Design Intelligence** | `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | Searchable palettes, font pairings, chart/table patterns, accessibility & layout rules |
| **Anti-Slop Guardrails** | `antislop`, `antislop-ui`, `antislop-human` | `miqdadbadjuber/anti-slop` | Eliminating AI clichés, contrast/keyboard/focus/affordance verification |
| **Motion & Interaction (Emil Kowalski)** | `emil-design-eng`, `animate`, `animation-performance`, `choreograph`, `interrupt-ui`, `fix-layout-shift`, `review-animations`, `improve-animations`, `remove-animations` | `emilkowalski/skills` | Restraint-first motion, composite-only GPU animations, interruptible UI, CLS elimination |
| **Browser Verification** | `playwright-cli` | `microsoft/playwright-cli` | Token-efficient CLI browser automation, screenshots, and E2E visual checks |

> Note: Mobile/native-only skills (`animate-expo`, `write-swift`, `mobile-native`) were intentionally excluded.

### Skill Usage Commands
- List installed skills: `npx -y skills list`
- Update skills later: `npx -y skills update`

---

## 3. MCP Servers & External Design Tools

| Tool | Status | Configuration / Setup |
| :--- | :--- | :--- |
| **Playwright MCP** | **Configured & Verified** | Configured in `C:\Users\SiliCon\.gemini\config\mcp_config.json` (`npx.cmd -y @playwright/mcp@latest --browser chrome`). Verified stdio JSON-RPC handshake (`Playwright 1.66.0-alpha-2026-12-10`) using installed Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`). |
| **Figma MCP** | **Pending User Install & OAuth** | Available via Antigravity Marketplace plugin `antigravity-plugins-partners/plugin/figma`. Install from the Marketplace plugin card and sign in with your Figma account in Plugins Manager. |
| **21st.dev (CLI & MCP)** | **Pending User Auth** | Verified `@21st-dev/cli` (`1.19.0`) and `@21st-dev/magic` (`0.2.3`). Catalog search (`find`, `get`, `theme`) and MCP (`https://21st.dev/api/mcp`) require user login (`npx -y @21st-dev/cli@latest login`) or an API key from `https://21st.dev/mcp` (`API_KEY_21ST` / `TWENTYFIRST_TOKEN`). `21st logo <query>` and `21st check` work without login. |

### Optional 21st.dev MCP Snippet (after obtaining an API key)
Add to `C:\Users\SiliCon\.gemini\config\mcp_config.json` under `mcpServers` once your key is generated at `https://21st.dev/mcp`:
```json
"21st": {
  "url": "https://21st.dev/api/mcp",
  "headers": {
    "x-api-key": "<YOUR_21ST_API_KEY>"
  }
}
```
*(Or use `"command": "npx.cmd"`, `"args": ["-y", "@21st-dev/magic@latest"]`, `"env": { "TWENTY_FIRST_API_KEY": "<YOUR_KEY>" }`.)*

---

## 4. Component & Animation Library Evaluation (React 19 + Vite)

None of these runtime libraries were blindly installed yet; `package.json` remains untouched until the design system direction is chosen.

| Library / Tool | Latest Verified Version | React 19 + Vite 8 Compatibility | Verdict for AIMS |
| :--- | :--- | :--- | :--- |
| **React Bits** (`reactbits.dev`) | Copy-paste / `jsrepo` / `shadcn` CLI | **Compatible** — supports `-JS-CSS` (plain JS + CSS) and `-JS-TW`; zero Next.js lock-in | **Adopt selectively** (e.g., subtle `SplitText`, `AnimatedList`, empty-state accents on Login/Portal headers). Avoid heavy shader backgrounds on data pages. |
| **Motion Primitives** (`motion-primitives.com`) | Built on `motion` `15.0.2` (`react: ^18 \|\| ^19`) | **Compatible** — works in Vite + React 19; source uses TS + Tailwind | **Recommended for micro-interactions** (number tickers for GPA/attendance, smooth tabs, dialogs/disclosures). Adapt `.tsx` → `.jsx` (and CSS or Tailwind v4). |
| **Kokonut UI** (`kokonutui.com`) | `shadcn` registry (`lucide-react` `1.91.0`, `motion` `15.0.2`) | **Compatible with adaptation** — built for Tailwind v4 + Next.js | **Use selectively with caution** — strip any `next/link` or `next/image` imports in favor of `react-router-dom` `<Link>` and standard `<img>`. |
| **Watermelon UI** (`ui.watermelon.sh`) | Copy-paste / `shadcn` registry | **Compatible with adaptation** — React 19 + Vite + Tailwind v4 | **Optional / secondary** — overlaps heavily with Motion Primitives and Kokonut UI; pull individual primitives only if needed to avoid duplication. |
| **Animate.js** (`animejs`) | `5.0.1` (`three` peerDep is optional) | **Compatible** — supports React `useEffect` via `createScope({ root })` | **Skip unless needed** — `motion` + CSS transitions cover AIMS UI motion cleanly per Emil Kowalski principles; avoid redundant animation engines. |
| **Three UI** (`three` / R3F) | `three` `0.187.0`, `@react-three/fiber` `9.8.2` (`react >=19 <19.4`), `@react-three/drei` `10.7.9` | **Compatible technically**, heavy WebGL bundle | **Not recommended for AIMS** — academic portals prioritize dense data legibility, speed, and accessibility over 3D scenes. |
| **Unslope / Unslop** (`unslop-mcp`) | `2.1.2` (CLI / stdio MCP) | **Framework-agnostic dev/audit tool** (0 runtime bundle cost) | **Recommended for QA** — pair installed `antislop*` skills with `npx -y unslop-mcp@latest audit frontend` during redesign reviews. |

### Styling Foundation Note for the Redesign Phase
Many modern registries (Motion Primitives, Kokonut UI, Watermelon UI, 21st.dev) assume **Tailwind CSS** (`tailwindcss` `4.3.5` + `@tailwindcss/vite` `4.3.5`, which supports Vite `^8`). Before migrating pages, decide between:
1. **Installing Tailwind CSS v4 (`@tailwindcss/vite`)** alongside structured CSS tokens (fastest path to use Motion Primitives / 21st.dev / Kokonut UI cleanly), **or**
2. **Keeping pure CSS Modules / custom CSS tokens** with React Bits `-JS-CSS` + `motion` `15.0.2` + `lucide-react` `1.91.0`.

---

## 5. Recommended Page-by-Page Redesign Workflow for AIMS

1. **Establish Design System First (`impeccable` + `ui-ux-pro-max` + `design-taste-frontend`)**
   - Define a cohesive institutional academic palette, typography scale (including tabular numerals for GPAs/credits/attendance percentages), spacing, and `DESIGN.md` tokens before editing any JSX.
   - Pull reference tokens/layouts from **Figma MCP** (once connected) or **21st.dev** (once signed in).
2. **Design & Implement Page by Page**
   - Start with the shared shell & auth entry: `Login` / `Register` → `Sidebar` & Workspace Shell → `StudentPortal` → `TeacherPortal` → `AdminPortal`.
   - Keep `AuthSessionProvider`, `ProtectedRoute`, `apiClient`, and FastAPI service contracts untouched.
   - Apply **Emil Kowalski skills** (`emil-design-eng`, `animate`, `animation-performance`, `fix-layout-shift`) so transitions are crisp, interruptible, and layout-stable.
3. **Audit & Visually Verify Every Page**
   - Run anti-slop & accessibility passes (`antislop`, `antislop-ui`, `antislop-human`, `npx -y unslop-mcp@latest audit frontend`).
   - Run **Playwright MCP** / `playwright-cli` against the live Vite dev server (`http://localhost:5173`) at desktop (`1440x900`) and mobile (`390x844`) viewports to verify contrast, zero horizontal overflow, keyboard focus, and console-error-free rendering.
