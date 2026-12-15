# AIMS — Comprehensive UI/UX & Anti-AI-Slop Design Audit

**Product:** AIMS (Academic Information Management System — COMSATS University Islamabad, Wah Campus)  
**Scope:** Complete frontend audit across all routes, portals, shared components, stylesheets, and auth flows (`frontend/`, `index.html`, `package.json`).  
**Audit Method & Tooling:**
- Full source-code inspection of all 26 frontend files (`App.jsx`, `main.jsx`, 5 pages, 17 components, 2 CSS files) and 5 service modules.
- Automated 7-pillar craft scan via `npx -y unslop-mcp@latest audit frontend --json --no-fail` (**Score: 49/100**; 198 errors, 597 warnings, 23 infos; filtered below to separate real defects from AST false positives).
- Exact WCAG 2.x luminance computation via `.agents/skills/antislop-human/contrast-check.py` on all AIMS CSS color pairings.
- Design rubric evaluation via installed **Impeccable**, **Emil Kowalski Design (`emil-design-eng`)**, **Taste (`design-taste-frontend`)**, **UI UX Pro Max**, and **Anti-Slop (`antislop`, `antislop-ui`, `antislop-human`)** skills.
- **Runtime/Screenshot Limitation:** Live Playwright browser execution and screenshot capture were **skipped per explicit user instruction** ("continue and skip the playwright testing"). Runtime rendering, Clerk's `#clerk-captcha` widget, and browser-computed visual overflow remain unverified in a live browser and are clearly marked as code-verified or inferred where applicable.

---

## 1. Executive Summary

### Verified Findings vs. Recommendations
- **Verified Findings:** All file paths, line numbers, CSS rules, inline style counts, contrast ratios, dead components, and accessibility/interaction gaps in Sections 1–19 are directly verified from the current codebase and static/contrast tooling.
- **Recommendations & Assumptions:** All redesign targets in Section 20 and expected UX gains are architectural design recommendations grounded in enterprise SaaS and university-system benchmarks.

### Verdict
AIMS is functionally rich on the backend (attendance eligibility windows, mid-semester weighted predictions, prerequisite dependency chains, probation risk calculation, CSV validation), **but its frontend reads as an ununified, developer-assembled AI-template prototype** rather than a serious university platform. It suffers from systemic visual drift, zero design tokens, poor information architecture, inconsistent portal patterns, accessibility failures, and rigid/non-responsive mobile behavior.

### Audit Health Snapshot

| Dimension | Score (0–4) | Key Verified Finding |
| :--- | :---: | :--- |
| **Design System & Theming** | **0.5 / 4** | 0 CSS custom properties; 74 raw hex literals across CSS + 63 inline `style={{}}` blocks across 13 JSX files. |
| **Accessibility (WCAG 2.1 AA)** | **1 / 4** | 0 `:focus-visible` rules; 45+ unlabelled inputs/selects; 4 verified AA contrast failures; clickable `<div>` cards; `window.prompt()` in admin flows. |
| **Navigation & IA** | **1.5 / 4** | Client-side `activeTab` state instead of URL routes (breaks browser Back/deep-linking); no mobile drawer; no page breadcrumbs on sub-views. |
| **Visual Craft & Hierarchy** | **1.5 / 4** | Cookie-cutter `#2557d6` + slate cards, 4-color decorative top stripes on course cards, generic `A` monogram badge, and stacked bordered `.panel` boxes. |
| **Motion & Interaction** | **1 / 4** | Missing `:active` press states; un-gated hover lifts on touch devices; no `prefers-reduced-motion`; zero toast/feedback dismissal; abrupt state swaps. |
| **Responsive Layout** | **1.5 / 4** | Single `820px` breakpoint; sidebar dumps into horizontal pill wrap; wide multi-assessment tables lack sticky columns/mobile treatment. |

**Top 5 Blocking / High-Impact Defects:**
1. **State-Driven Routing Without URLs:** All portal tabs and course drill-downs live in `useState` (`StudentPortal.jsx:27-29`, `TeacherPortal.jsx:15`, `AdminPortal.jsx:11`). Refreshing or pressing Browser Back ejects users or loses context; deep-linking to a section, student, or tab is impossible.
2. **Systemic Accessibility Failures:** Zero `htmlFor`/`id` bindings in `InputField.jsx` or raw `<label>` tags; 0 `:focus-visible` outlines alongside `outline: none` on inputs; clickable `<div>` elements in `AdminStudents.jsx`; 4 verified WCAG AA text-contrast failures (down to `2.56:1`).
3. **CSS Cascade Collisions & Zero Token Architecture:** `Login.css` (`* { margin: 0; padding: 0; }`) and `Dashboard.css` (`* { box-sizing: border-box; }`) are imported lazily per page and override global `body` rules asymmetrically, while 51 + 23 hardcoded hex colors and 63 inline `style={{}}` objects prevent any coherent theme.
4. **AI-Slop & Template Uniformity:** Generic navy-plus-bright-blue (`#111c36` / `#2557d6`) palette, decorative 10px colored top stripes cycling `blue/teal/indigo/amber`, uniform rounded `.panel` / `.dashboard-card` stacks, generic `"A"` crest, and `"Inter"` declared in CSS without actually loading the font.
5. **High-Friction Faculty & Admin Workflows:** `AdminTeachers.jsx:68` uses a blocking browser `window.prompt()` for password resets; `AdminStudents.jsx` renders 4 stacked sections on one endless scroll page; `TeacherGrades.jsx` mixes entry form, saved list, and full matrix gradebook on a single vertical page.

---

## 2. Overall Design Quality Assessment

Compared against production SaaS and academic benchmarks (**Linear**, **Stripe Dashboard**, **Vercel**, **Notion**, **Raycast**, and modern SIS platforms like Canvas/Workday Student):

- **Product Character:** Currently **generic and category-interchangeable**. Swapping the text "COMSATS University Islamabad" makes the UI indistinguishable from any boilerplate CRUD admin template.
- **Information Density:** Poorly calibrated. On `AdminStudents` and `TeacherGrades`, too many heavy panels stack vertically without progressive disclosure or master-detail drawers; conversely, `StudentPortal` course cards waste vertical space with decorative colored stripes, redundant progress bars, and `View course details →` footers.
- **Visual Consistency:** Weak. Buttons split into two unrelated families (`login-btn` / `secondary-btn` in `Login.css` vs. `btn-primary` / `btn-outline` / `btn-secondary` in `Dashboard.css`). Inputs use `.input-group` on auth pages and `.field-group` inside portals.
- **Craft Polish:** Missing. Unloaded `Inter` font falls back silently to system `Segoe UI`; tables lack sticky headers, numeric right-alignment, and sorting; loading states are plain single-line paragraphs; and `ProtectedRoute` renders a full-screen auth card (`"AIMS PORTAL"`) for session verification.

---

## 3. Complete Route and Page Inventory

Verified from [App.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/App.jsx) and [Sidebar.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/Sidebar.jsx):

| Route | Component | Auth / Role Guard | Sub-Views / Tabs (Client State Only) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `Login` + `LoginForm` | Public (redirects if signed in) | Password login, 2FA/Email code (`needsEmailCode`), Clerk unlinked provisioning (`needsProvisioning`), 3 Demo Login buttons | Hardcodes `"AimsDemo@2026!"` and demo emails in `LoginForm.jsx:7-20,114`. |
| `/register` | `Register` + `RegisterForm` | Public (redirects if signed in) | Registration form, `#clerk-captcha` mount, Email verification code step | Only provisions Student accounts. |
| `/student` | `StudentPortal` | `ProtectedRoute(["student"])` | `dashboard` (Course grid + unlinked student linking form + 3-tab Course Detail: `attendance`, `marks`, `prerequisites`), `attendance` (`StudentAttendance`), `gpa` (`StudentGpaCalculator` with `predictor` & `calculator` modes), `probation` (`StudentProbation`), `prerequisites` (`StudentPrerequisites`) | Also contains an admin impersonation dropdown (`user?.role === "admin"`, lines 175–201) unreachable via `ProtectedRoute(["student"])`! |
| `/teacher` | `TeacherPortal` | `ProtectedRoute(["teacher"])` | `dashboard` (Section cards), `attendance` (`TeacherAttendance`: entry + edit + history), `grades` (`TeacherGrades`: entry + saved list + matrix gradebook) | Clean 3-tab scope, but sub-views overload single vertical scrolls. |
| `/admin` | `AdminPortal` | `ProtectedRoute(["admin"])` | `dashboard` (4 KPI cards + Departments grid), `students` (`AdminStudents`), `teachers` (`AdminTeachers`), `policy` (`PolicySettings`: 4 sub-tabs `rules`, `grading`, `prereqs`, `logs`), `import` (`CsvImport`) | Topbar includes `Reset Seed Data` button with **no confirmation modal**. |
| `*` (404) | **MISSING** | None | None | Unknown routes render a blank empty page (no catch-all `<Route path="*">`). |

**Orphaned / Dead Files Discovered:**
- `frontend/components/RoleDropdown.jsx` — Unused legacy component.
- `frontend/components/RoleSelector.jsx` — Unused legacy component.

---

## 4. Global Design System Issues

1. **Zero Design Tokens:** Neither `Dashboard.css` nor `Login.css` defines CSS custom properties (`:root`). Every component pulls raw hex values (`#2557d6`, `#2f4dd0`, `#3b5bdb`, `#1e40af` — four different primary blues used inconsistently across `Dashboard.css`, `AdminStudents.jsx:79`, and `AdminTeachers.jsx:183`).
2. **Conflicting CSS Cascade & Scoping:** `Login.css` and `Dashboard.css` are imported at the page level (`Login.jsx`, `Register.jsx`, `StudentPortal.jsx`, etc.) rather than via a shared base layer in `main.jsx`.
   - `Login.css:1-5` runs `* { margin: 0; padding: 0; box-sizing: border-box; }`.
   - `Dashboard.css:1-3` only sets `* { box-sizing: border-box; }` (leaving browser default margins on headings/lists if visited first), and `Login.css:7-10` vs `Dashboard.css:5-11` both style `body` directly. Navigating between auth and portals mutates global `body` rules depending on chunk load order.
3. **63 Inline `style={{...}}` Overrides:** Inline styles bypass stylesheets for layout, spacing, font sizes, and even primary button colors (`CsvImport.jsx:174` forces green `#16a34a` on `.btn-primary`; `StudentPortal.jsx:231` overrides `.btn-outline` with `#f59e0b`).
4. **Duplicate Component Primitives:** Auth uses `.input-group`, `.auth-alert`, `.login-btn`, `.secondary-btn`; portals use `.field-group`, `.banner`, `.btn-primary`, `.btn-secondary`, `.btn-outline`. Both systems solve identical problems differently.
5. **Unloaded Webfont:** Both stylesheets declare `font-family: "Inter", -apple-system, ...`, yet [index.html](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/index.html) loads no font stylesheet or local `@font-face`. Users without Inter installed locally silently render Segoe UI / system default.

---

## 5. Navigation and Layout Issues

1. **Non-Routable Navigation State:** [Sidebar.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/Sidebar.jsx) triggers `onSelectTab(item.id)` state setters instead of nested React Router routes (`/student/attendance`, `/admin/students`, etc.). Users cannot bookmark tabs, open tabs in new windows, or press Browser Back from Course Detail (`selectedCourseCode`) without leaving `/student` entirely.
2. **Broken Fallback Branch in `Sidebar.jsx`:** Lines 130–139 render `<Link to="#">` when `onSelectTab` is omitted — a dead link pattern.
3. **Topbar Misalignment & Noise (`lms-topbar`):** Every portal topbar displays a static `"COMSATS University Islamabad · Wah Campus"` label, a blue/purple-tinted pill (`Fall 2026` or `Admin Console`), and a green `"FastAPI + PostgreSQL"` pill (`mode-pill connected`). Exposing backend/database implementation names (`"FastAPI + PostgreSQL"`, `"Clerk + PostgreSQL"`, `"Loading academic records from PostgreSQL..."`) in user-facing UI is internal developer jargon, not university UX.
4. **Unreachable Mobile Navigation Pattern:** Below `820px` (`Dashboard.css:881-912`), the 256px dark sidebar expands to `width: 100%` and wraps nav buttons into a multi-row cluster at the top of the viewport, pushing actual portal content below the fold on mobile phones.
5. **No Sticky Context on Long Pages:** Neither `.sidebar` (`position: sticky` missing) nor `.lms-topbar` stays anchored while scrolling long teacher rosters or admin student lists.

---

## 6. Student Portal Audit

Files inspected: [StudentPortal.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/pages/StudentPortal.jsx), [StudentAttendance.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/student/StudentAttendance.jsx), [StudentGpaCalculator.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/student/StudentGpaCalculator.jsx), [StudentProbation.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/student/StudentProbation.jsx), [StudentPrerequisites.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/student/StudentPrerequisites.jsx).

- **Card Overload & Repetitive Footers (`StudentPortal.jsx:266-343`):** Each course card uses a decorative 10px top strip cycling arbitrary colors (`blue`, `teal`, `indigo`, `amber`) unrelated to status or department, a nested bordered card, progress track, 2-column metrics, and a faux link footer (`View course details →`) inside an entire `<button className="course-card">`. Putting a full dashboard card inside a `<button>` creates huge accessible-name announcements for screen readers.
- **Unreachable Admin Selector (`StudentPortal.jsx:175-201`):** Renders a `"Student:"` selector when `user?.role === "admin"`, but `App.jsx:23` wraps `<StudentPortal />` in `<ProtectedRoute allowedRoles={["student"]}>`, making that code dead unless `ProtectedRoute` changes.
- **Redundant Attendance Views (`StudentAttendance.jsx:83-122`):** Repeats every course twice on the same screen — first as a 5-column table, then immediately below as a stack of full-width colored `.banner` alerts with identical numbers and status badges.
- **Duplicated Badges in Same Row (`StudentAttendance.jsx:64-73`):** Column 4 (`Absences Left`) and Column 5 (`Status`) both render pill `.badge` elements with identical semantic colors, creating visual clutter.
- **Overloaded GPA Predictor Screen (`StudentGpaCalculator.jsx`):** Combines 3 KPI cards, a clickable table (`<tr onClick>` without keyboard/button semantics!), a 6-column assessment breakdown table mixing official and estimated rows, a 5-field inline add form, and a Target Grade Advisor banner — all stacked vertically with zero collapsible sections.
- **Silent Network Failures (`StudentPortal.jsx:76,99`, `StudentPrerequisites.jsx:40,53`, `StudentGpaCalculator.jsx:166`):** `.catch(() => {})` silently swallows API failures when simulating course drops, checking prerequisites, or updating target grade advice.
- **Text Clutter:** Repeated developer copy (`"Calculated by FastAPI from mid-semester marks"`, `"Live from PostgreSQL assessments"`, `"Entered marks from PostgreSQL"`).

---

## 7. Teacher Portal Audit

Files inspected: [TeacherPortal.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/pages/TeacherPortal.jsx), [TeacherAttendance.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/teacher/TeacherAttendance.jsx), [TeacherGrades.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/teacher/TeacherGrades.jsx).

- **Misleading Card Styling (`TeacherPortal.jsx:113`):** Reuses `.course-card` (which has hover lift `translateY(-2px)` and shadow transition in `Dashboard.css:291`) with inline `cursor: "default"`, so the card looks clickable on hover even though only its two footer buttons act.
- **No Unsaved-Changes Guard / Inline Validation Preview (`TeacherAttendance.jsx`):** Teachers marking attendance for 40+ students scroll through a long table with two segmented buttons per row (`Present` / `Absent`). Active `Present` uses `#16a34a` with `#ffffff` text (**3.30:1 contrast — WCAG AA FAIL**).
- **Stacked History & Form (`TeacherAttendance.jsx` & `TeacherGrades.jsx`):** Both screens stack the full creation/editing form + full student roster directly above the historical sessions/assessments table and (in `TeacherGrades.jsx`) a third wide multi-column `Section Gradebook Summary` matrix. With 6+ assessments, the gradebook table overflows horizontally and lacks sticky `Reg. Number` / `Student Name` columns.
- **Raw Date Formatting & Locale Inconsistency:** Mixes ISO strings (`2026-12-15`) with `new Date(...).toLocaleDateString()` in adjacent table columns without tabular alignment.
- **Edit Mode Confusion:** Clicking `Edit` on a past session (`TeacherAttendance.jsx:54`) or `Edit Grades` (`TeacherGrades.jsx:65`) populates the top form off-screen without scrolling the viewport to the form or opening a dedicated drawer/modal.

---

## 8. Admin Portal Audit

Files inspected: [AdminPortal.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/pages/AdminPortal.jsx), [AdminStudents.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/admin/AdminStudents.jsx), [AdminTeachers.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/admin/AdminTeachers.jsx), [PolicySettings.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/admin/PolicySettings.jsx), [CsvImport.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/admin/CsvImport.jsx).

- **Destructive Action Without Confirmation (`AdminPortal.jsx:62-64`):** `"Reset Seed Data"` sits prominently in the global topbar header and immediately wipes/resets database seed state on a single click without a confirmation modal or warning dialog.
- **Excessive Stacking in `AdminStudents.jsx`:** Renders 4 separate panels vertically (`Students by Department` card grid → `Students by Class` card grid → `All Student Data` filter/table → `Student Record` detail panel). Clicking a row button (`View Data`) updates the bottom panel off-screen without scrolling or opening a slide-over drawer.
- **Non-Semantic Clickable Divs (`AdminPortal.jsx:151`, `AdminStudents.jsx:67,113`):** Department and Class filter cards are `<div className="mini-card clickable" onClick={...}>` — completely unreachable via keyboard `Tab`/`Enter` and invisible to screen readers.
- **Native Browser `window.prompt()` (`AdminTeachers.jsx:68-71`):** Password reset triggers `window.prompt("Enter a new password...")` — unstyled, insecure (plaintext visible input), non-accessible, and jarring in a modern web app.
- **Inefficient Section Assignment Matrix (`AdminTeachers.jsx:171-200`):** Checkbox chips for assigning sections wrap unpredictably without search or grouping by department/term, and the `Assign Teachers to Course Sections` table uses unlabelled inline `<select>` elements.
- **CSV Import UX (`CsvImport.jsx`):** Uses a raw browser `<input type="file">` alongside a monospace `<textarea>` instead of a clean dropzone + column mapping preview; `Confirm & Import` button applies inline `style={{ background: "#16a34a" }}` (**3.30:1 contrast fail**).
- **Policy Settings (`PolicySettings.jsx`):** `handleCreatePreset` silently does nothing when `newPresetName` is empty unless backend rejects it; `Grading Scale` table uses unlabelled `.marks-input` boxes inside every cell with no drag/sort ordering or validation summary.

---

## 9. Authentication UI Audit

Files inspected: [Login.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/pages/Login.jsx), [Register.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/pages/Register.jsx), [LoginForm.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/LoginForm.jsx), [RegisterForm.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/RegisterForm.jsx), [ProtectedRoute.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ProtectedRoute.jsx), [Login.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/Login.css).

- **AI-Slop Centered Card Over Dark Gradient (`Login.css:12-29`):** Full-viewport `linear-gradient(145deg, #0f1a33 0%, #1b2d56 55%, #223b73 100%)` with a floating white `450px` rounded card (`border-radius: 16px`, heavy `0 24px 50px` shadow), a pill eyebrow badge (`AIMS PORTAL`) above `<h1>Welcome Back</h1>` — textbook generic AI auth template.
- **Unlinked `<label>` Accessibility (`InputField.jsx:19-28`):** Labels are never bound to `<input>` via `htmlFor` / `id`. Clicking a label does not focus the input, and screen readers announce unlabelled edit fields.
- **Show/Hide Password Button (`InputField.jsx:30-37`):** Lacks `aria-label` or `aria-pressed` state context (only says `"Show"` / `"Hide"` without naming which password field on Register's two-password form).
- **Hardcoded Demo Credentials in Production Bundle (`LoginForm.jsx:7-20, 110-116`):** Ships real email addresses and `"AimsDemo@2026!"` directly in client source alongside a 3-button `"Portal Demo Sign-In (Clerk + PostgreSQL)"` footer.
- **Failing Footer Contrast (`Login.css:275-280`):** `"COMSATS University Islamabad, Wah Campus"` uses `#94a3b8` on `#ffffff` (**2.56:1 ratio — WCAG AA FAIL**).
- **Generic Verification Loading Screen (`ProtectedRoute.jsx:8-18`):** Displays a static centered card (`"Verifying Session..."`) on every portal hard refresh with no skeleton matching the portal shell, causing a jarring flash before the sidebar + workspace appear.

---

## 10. Typography and Color Audit

### Typography Findings (Verified in `Dashboard.css`, `Login.css`, `index.html`)
- **Missing Font Import:** CSS specifies `"Inter"`, yet `index.html` has no `<link>` or `@font-face` for Inter.
- **14 Arbitrary Font Sizes + Half-Pixel Drift:** `Dashboard.css` uses `11px`, `11.5px`, `12px`, `12.5px`, `13px`, `13.5px`, `14px`, `15px`, `16px`, `17px`, `17.5px`, `18px`, `25px`, `26px`. Half-pixel increments (`11.5px`, `12.5px`, `13.5px`, `17.5px`) blur on 1x displays and show lack of a modular scale.
- **Sub-12px Body/Label Text:** `.sidebar-role` (`11px`), `.sidebar-section-label` (`11px`), `.course-code-tag` (`11.5px`), `.course-metric-label` (`11.5px`), `.sidebar-user-meta` (`11.5px`) fall below the 12px minimum readability floor.
- **Weight Mixing:** Combines `500`, `600`, `700`, `800` arbitrarily (e.g., `.brand-crest` uses `800`, headings `700`, buttons `600`, body `400`, nav `500`), while missing `font-variant-numeric: tabular-nums` on table numbers, attendance ratios, and marks inputs (only `.course-metric-value` and `.dashboard-card h2` have `tabular-nums`).

### Color & WCAG 2.1 Contrast Findings (Verified via `contrast-check.py`)
51 unique hex colors in `Dashboard.css` + 23 in `Login.css` + inline hex literals in JSX (`#2f4dd0`, `#3b5bdb`, `#f59e0b`, `#93c5fd`, `#f5f7ff`, `#fafbff`).

| Foreground | Background | Used In | Computed Ratio | WCAG AA Verdict |
| :--- | :--- | :--- | :---: | :--- |
| `#94a3b8` | `#ffffff` | `.footer-text` (`Login.css:278`) | **2.56:1** | **FAIL** (Normal & Large) |
| `#ffffff` | `#16a34a` | `.seg-btn.present.active` (`Dashboard.css:661`), `CsvImport.jsx:174` | **3.30:1** | **FAIL** (Normal text < 4.5:1) |
| `#6c80ab` | `#111c36` | `.sidebar-section-label` (`Dashboard.css:79`) | **4.27:1** | **FAIL** (Normal text < 4.5:1) |
| `#64748b` | `#f6f8fb` | `.portal-subtitle`, `.summary-text` on page ground (`Dashboard.css:241,877`) | **4.47:1** | **FAIL** (Normal text < 4.5:1) |
| `#64748b` | `#ffffff` | `.demo-label`, `.course-card-meta` on white panels | **4.76:1** | Pass (borderline) |
| `#93a8d0` | `#111c36` | `.sidebar-role`, `.sidebar-user-meta` | **7.04:1** | Pass |
| `#2557d6` | `#ffffff` | Primary CTA / active accents | **6.15:1** | Pass |
| `#475569` | `#f8fafc` | Muted text on light surface | **7.24:1** | Pass |

---

## 11. Spacing, Alignment, and Layout Audit

- **7 Different Border Radii Without Hierarchy (`Dashboard.css` + `Login.css`):** Mixes `6px`, `7px`, `8px`, `10px`, `12px`, `14px`, `16px`, and `999px` (pills). Example: `.marks-input` uses `7px`, `.field-group input` uses `8px`, `.mini-card` uses `12px`, `.panel` uses `14px`, `.login-card` uses `16px`.
- **Inconsistent Container Padding & Gaps:** `.panel` uses `24px 26px`; `.course-card-body` uses `20px 22px`; `.dashboard-card` uses `20px 22px`; `.course-detail-hero` uses `22px 26px`; `.dashboard-content` uses `28px 36px 44px`. Odd 22px/26px numbers indicate ad-hoc manual tweaking rather than a 4px/8px grid.
- **Nested Box Fatigue:** Pages frequently wrap `.panel` → `.mini-grid` → `.mini-card` → `.badge` (e.g., `AdminStudents.jsx`, `StudentPortal.jsx`, `TeacherGrades.jsx`), stacking multiple bordered rounded containers around simple key-value metrics.
- **Vertical Button Alignment Hacks:** `StudentGpaCalculator.jsx:561` and `PolicySettings.jsx:384` use `style={{ justifyContent: "flex-end" }}` inside `.form-grid` to push submit buttons to the bottom of the grid row, leaving uneven baseline alignment when labels wrap.

---

## 12. Component-Level Issues

- **`InputField.jsx`:** No `id` / `htmlFor` link, no inline validation error state (`aria-invalid`, `aria-describedby`), no helper text slot.
- **`Sidebar.jsx`:** Inline switch statement of 10 raw `<svg>` paths (`strokeWidth="2"`) with no `aria-hidden="true"` on decorative icons; no active `aria-current="page"`.
- **Tables (`.data-table`):** Repeated manually across 9 components with zero shared `<DataTable>` abstraction. No sorting, no sticky headers, no right-aligned numeric columns, no mobile card/responsive collapse, and clickable table rows (`StudentGpaCalculator.jsx:356` `<tr onClick>`) break keyboard accessibility.
- **Banners (`.banner`):** Used simultaneously as dismissible action feedback (`TeacherAttendance`, `AdminTeachers`, `CsvImport`, `PolicySettings`), permanent course status rows (`StudentAttendance`), and static tip bars (`StudentGpaCalculator` Target Grade Advisor). There is no `role="status"` / `role="alert"` and no dismiss control.
- **Segmented Controls (`.segmented-group`):** Used for `Class/Lab` and `Present/Absent` without `role="radiogroup"` / `aria-pressed` semantics.

---

## 13. Responsive Design Audit

- **Single Breakpoint (`@media (max-width: 820px)` in `Dashboard.css:881`):** No tablet (`1024px`) or small-phone (`390px`–`480px`) breakpoints exist anywhere in `Dashboard.css` or `Login.css`.
- **Mobile Sidebar Collapse Failure:** Below `820px`, `.sidebar` stays rendered above `.workspace-shell` as a full-width dark banner containing wrapped nav pills (`flex-wrap: wrap`). On a `390px` screen, the brand header + 5 wrapped links + user card + Logout button consume ~350–450px of vertical height before the topbar or `<h1>` even starts.
- **Auth Mobile Sizing (`Login.css`):** `.demo-buttons` uses `grid-template-columns: repeat(3, 1fr)` (`Login.css:253`) with no mobile breakpoint. On `390px` inside `padding: 28px 16px` + card padding `36px 34px`, the inner width is only ~290px — squeezing 3 buttons (`Student Demo`, `Teacher Demo`, `Admin Demo`) into ~91px each!
- **Wide Tables:** `TeacherGrades.jsx` (`Section Gradebook Summary`) and `AdminTeachers.jsx` (`Teacher Accounts`) rely solely on `.table-wrap { overflow-x: auto }` with no sticky identifier column or mobile summary view.
- **Tap Targets < 44px:** `.btn-sm` (`padding: 6px 12px`, height ~29px), `.toggle-password-btn` (`padding: 4px 9px`, height ~24px), `.seg-btn` (`padding: 7px 13px`, height ~32px), and `.back-link-btn` (`padding: 7px 13px`) all fall under WCAG / mobile 44px touch-target ergonomics.

---

## 14. Accessibility Audit

1. **Zero `:focus-visible` Styles + `outline: none` Violations:** `Dashboard.css:550,756` and `Login.css:132` strip `outline: none` on inputs/selects (replacing with a faint `rgba(37, 87, 214, 0.12)` shadow), while buttons, `.sidebar-link`, `.subtab-btn`, `.seg-btn`, `.course-card`, and `.demo-btn` have **no custom `:focus-visible` ring at all**.
2. **45+ Unlabelled Form Controls:** Verified by `unslop-mcp` (`25` unlabelled `<input>`, `20` unlabelled `<select>`) and code inspection:
   - `InputField.jsx:19-28`: `<label>` without `htmlFor` / `id`.
   - Every `<div className="field-group">` in `StudentPrerequisites`, `StudentGpaCalculator`, `TeacherAttendance`, `TeacherGrades`, `AdminStudents`, `AdminTeachers`, `PolicySettings`, and `CsvImport` omits `htmlFor` / `id`.
   - Inline table `<select>` / `<input className="marks-input">` controls in `TeacherGrades`, `StudentGpaCalculator`, `AdminTeachers`, and `PolicySettings` have **no `<label>` and no `aria-label`**.
3. **Non-Semantic Clickable Elements:**
   - `<div className="mini-card clickable" onClick={...}>` in `AdminPortal.jsx:151` and `AdminStudents.jsx:67,113`.
   - `<tr onClick={...}>` in `StudentGpaCalculator.jsx:356`.
4. **4 Verified WCAG 2.1 AA Contrast Failures:** Documented in Section 10 (`2.56:1`, `3.30:1`, `4.27:1`, `4.47:1`).
5. **Missing Landmarks & Heading Hierarchy Gaps:**
   - `Login.jsx` and `Register.jsx` have no `<main>` landmark.
   - `StudentPortal` and `AdminPortal` skip heading levels (`<h1>` → `<h3>` in `.dashboard-card h3` with `<h2>` below it for the number — inverted semantic hierarchy inside every KPI card!).
   - `ProtectedRoute.jsx` renders an `<h1>` (`Verifying Session...`) without `<main>`.
6. **No `prefers-reduced-motion` Support:** Neither CSS file includes `@media (prefers-reduced-motion: reduce)`.

---

## 15. Animation and Interaction Audit

Evaluated against **Emil Kowalski (`emil-design-eng`)** principles:

| Location | Current Behavior | Issue | Recommended Fix |
| :--- | :--- | :--- | :--- |
| `.course-card` (`Dashboard.css:288-295`) | `transform: translateY(-2px)` on `:hover`, `160ms ease`, applies on touch too | Un-gated `:hover` triggers sticky hover on mobile; `TeacherPortal` applies `cursor: default` so non-clickable cards still lift! | Restrict hover lift via `@media (hover: hover) and (pointer: fine)`; remove hover transform on non-interactive teacher cards. |
| All buttons (`.btn-primary`, `.login-btn`, `.subtab-btn`, `.seg-btn`) | Zero `:active` press state | Clicks feel flat and unresponsive. | Add subtle press feedback (`transform: scale(0.98)`) with `120ms cubic-bezier(0.23, 1, 0.32, 1)`. |
| `.weight-bar-fill` (`Dashboard.css:824`) | `transition: width 0.2s ease` | Animates layout-affecting `width` property rather than GPU-composited `transform: scaleX()`. | Use `transform: scaleX(...)` with `transform-origin: left` for compositor-only rendering. |
| Tab switches, Course Detail entry, Alerts (`StudentPortal`, `TeacherPortal`, `AdminPortal`) | Instant unmount/mount (`0ms`), no focus management | Entering course detail or toggling subtabs feels abrupt; alerts pop in and shift page content down. | Add subtle state continuity or toast notifications (e.g., Sonner-style) for save confirmations instead of pushing forms down with `.banner`. |
| Reduced motion | Not implemented | Violates `prefers-reduced-motion`. | Add `@media (prefers-reduced-motion: reduce)` preserving state visibility while disabling transforms. |

---

## 16. AI-Slop Identification

Verified AI-generated / template telltales present in the codebase:
1. **Default Navy + Bright Blue SaaS Palette (`#111c36` + `#2557d6` + `#f6f8fb`):** Indistinguishable from generic Tailwind/AI boilerplate dashboards.
2. **Eyebrow Pill + Centered Gradient Auth Card (`Login.jsx`, `Register.jsx`):** Floating white card with heavy shadow over a 3-stop blue gradient (`145deg`), topped by an uppercase `"AIMS PORTAL"` capsule badge above `"Welcome Back"`.
3. **Decorative 10px Colored Top Stripes (`BANNER_TONES = ["", "teal", "indigo", "amber"]`):** Purely ornamental color strips cycling across course cards with zero semantic meaning (violates `antislop` R-01 / `antislop-ui` Colored Left/Top Stripe).
4. **Developer-Facing Internal Stack Pills:** `"FastAPI + PostgreSQL"` (`AdminPortal`, `TeacherPortal`), `"Portal Demo Sign-In (Clerk + PostgreSQL)"` (`LoginForm`), and `"Calculated by FastAPI..."` / `"from PostgreSQL"` across student/admin subtitles.
5. **Nested Card & KPI Box Repetition:** Uniform `.dashboard-cards` grids + `.panel` + `.mini-grid` + `.mini-card` boxes everywhere instead of typography and whitespace hierarchy.
6. **Generic Placeholder Crest:** `.brand-crest` renders a gradient square with the letter `"A"` (`Sidebar.jsx:109`).
7. **Generic Action Arrows (`→`):** Added inconsistently on `"View course details →"`, `"Probation Alert ... →"`, `"Simulate Untaken Quizzes →"`.

---

## 17. Technical Frontend Audit

- **Dependencies (`package.json`):** Clean and minimal (`@clerk/react`, `react` 19.3.1, `react-router-dom` 7.18.7, `vite` 8.4.2, `@vitejs/plugin-react` 6.3.1). Zero bloated UI dependencies installed.
- **Dead / Orphaned Components:** `RoleDropdown.jsx` and `RoleSelector.jsx` remain in `frontend/components/` with zero imports.
- **Dead / Unreachable Code:** `StudentPortal.jsx:175-201` implements an Admin student-switcher blocked by `ProtectedRoute allowedRoles={["student"]}`.
- **CSS Architecture:** Only 2 monolithic stylesheets (`Dashboard.css` 912 lines, `Login.css` 280 lines), loaded at page level, causing cross-route global cascade conflicts.
- **Unslop Static Audit Summary (`unslop-mcp@2.1.2`):**
  - Overall score: **49 / 100** across 26 files.
  - Real verified clusters: `SLOP-COLOR-008` / `SLOP-TOKEN-001` (122 hardcoded color/token bypasses), `SLOP-UX-009` (25 unlabelled `<input>`), `SLOP-UX-010` (20 unlabelled `<select>`), `SLOP-UX-003` (missing `:focus-visible`), `SLOP-UX-001` (3 non-semantic clickable `<div>`s), `SLOP-COLOR-005` (contrast failures), `SLOP-LAYOUT-002` (4 nested card containers), `SLOP-TYPE-008` (4 mixed font weights: 500/600/700/800).
  - *False-positive note:* `unslop-mcp` flagged 114 instances of `SLOP-UX-004` (`Missing hover state`) because its JSX analyzer does not always resolve external `.css` `:hover` rules; those were discounted in our manual review, while `SLOP-UX-003` (missing `:focus-visible`) and `SLOP-UX-005` (missing `:active`) were confirmed true in CSS.
- **Silent Promise Catches:** Multiple `.catch(() => {})` calls hide network errors on secondary predictions (`StudentPortal.jsx`, `StudentPrerequisites.jsx`, `StudentGpaCalculator.jsx`).

---

## 18. Screenshot Evidence and Visual References

- **Playwright Status:** Live browser execution and screenshot capture were **skipped per user instruction** ("continue and skip the playwright testing"). Any aborted pre-skip `chrome-error` placeholder images were removed so no misleading visuals remain.
- **Next Visual Verification Step:** Once redesign implementation begins, capture `1440×900` and `390×844` baselines via the configured Playwright MCP (`@playwright/mcp@latest --browser chrome`) or `playwright-cli` against `http://localhost:5173/` for every route (`/`, `/register`, `/student`, `/teacher`, `/admin`).

---

## 19. Prioritized Issue Register

| ID | Affected Page / Component | Current Problem | Why It Is a UX / Visual Problem | Severity | Recommended Solution | Expected Improvement |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **AIMS-01** | `AdminPortal.jsx:62` | `"Reset Seed Data"` runs immediately on click with no confirmation modal | Single misclick wipes university database state | **Critical** | Gate behind an explicit destructive confirmation dialog requiring confirmation | Eliminates accidental data loss |
| **AIMS-02** | `InputField.jsx`, all form components | 45+ `<input>`/`<select>` controls lack `htmlFor`/`id` or `aria-label` | Screen readers announce unlabelled fields; clicking labels fails to focus | **Critical** | Generate/pass `id` + `htmlFor` on every `InputField` and form group; add `aria-label` to table inputs | Full form accessibility and click-label usability |
| **AIMS-03** | `Dashboard.css`, `Login.css` | Zero `:focus-visible` styles; 3 `outline: none` rules | Keyboard users cannot track focus across navigation, tabs, buttons, or inputs | **Critical** | Remove bare `outline: none`; define high-contrast global `:focus-visible` ring (`2px solid` + offset) | Complete WCAG 2.1 AA keyboard operability |
| **AIMS-04** | `StudentPortal`, `TeacherPortal`, `AdminPortal`, `Sidebar.jsx` | Sub-views and course details stored in `useState` instead of URL routes; no 404 route | Browser Back exits the portal; tabs/courses cannot be bookmarked or shared | **High** | Migrate portal tabs & course detail to nested React Router routes + `<Route path="*">` | Predictable browser history, deep linking, and clean IA |
| **AIMS-05** | `Dashboard.css:881-912`, `Login.css:251` | Sidebar wraps vertically at `<=820px`; 3-col demo buttons squeeze on `390px`; touch targets `<44px` | Mobile screens bury content under a tall dark nav block and cramp buttons | **High** | Add a collapsible mobile drawer with topbar trigger (`Escape` + focus return) and `>=44px` tap targets | Clean, usable mobile layout across all 3 portals |
| **AIMS-06** | `Login.css:278`, `Dashboard.css:79,241,661,877`, `CsvImport.jsx:174` | 4 verified WCAG AA contrast failures (`2.56:1`, `3.30:1`, `4.27:1`, `4.47:1`) | Low-vision users and bright-screen readers cannot reliably read footer, labels, or Present buttons | **High** | Adjust token palette so all body/UI text exceeds `4.5:1` (`#15803d` -> `#166534` on buttons, `#475569` for subtitles) | 100% WCAG AA text contrast compliance |
| **AIMS-07** | `AdminTeachers.jsx:68-71` | Uses native `window.prompt()` for teacher password reset | Unstyled blocking OS dialog, plaintext input, inaccessible and breaks app polish | **High** | Replace with an in-app accessible modal dialog with masked/toggleable password input and validation | Consistent, secure, accessible admin flow |
| **AIMS-08** | `AdminPortal.jsx:151`, `AdminStudents.jsx:67,113`, `StudentGpaCalculator.jsx:356` | Clickable `<div>` cards and `<tr onClick>` rows without button/link semantics | Keyboard and assistive-tech users cannot reach filters or select courses | **High** | Convert clickable cards to `<button type="button">` and clickable rows to explicit action buttons/links | Full keyboard and screen-reader parity |
| **AIMS-09** | `Dashboard.css`, `Login.css`, `index.html` | 0 CSS tokens, 74 raw hex literals, 63 inline `style={{}}` blocks, CSS cascade conflict, unloaded `Inter` font | Visual drift across portals, inconsistent blues/radii, maintenance overhead | **High** | Introduce `src/styles/tokens.css` + global base reset in `main.jsx`; load chosen webfont; remove inline styles | Single cohesive design system across all routes |
| **AIMS-10** | `AdminPortal`, `TeacherPortal`, `LoginForm`, `StudentGpaCalculator` | Exposes internal stack labels (`FastAPI`, `PostgreSQL`, `Clerk + PostgreSQL`) in UI chrome | Reads like a student demo/prototype rather than an official university platform | **Medium** | Replace with user-relevant domain labels (Academic Term, Sync Status, Role) | Authentic, trustworthy institutional tone |
| **AIMS-11** | `StudentPortal`, `TeacherPortal`, `AdminStudents` | KPI cards use `<h3>` label above `<h2>` value; `Login`/`Register` lack `<main>` | Inverted heading outline confuses screen-reader navigation | **Medium** | Use semantic `<main>`, single `<h1>` per view, `<h2>` sections, and `<dt>/<dd>` or `<p>` for KPI labels | Valid document outline and landmark navigation |
| **AIMS-12** | `StudentPortal.jsx:266-343`, `TeacherPortal.jsx:113` | Decorative 10px cycling color banners on course cards; `<button>` wrapping entire card; lifting non-clickable teacher cards | Visual noise (AI-slop), verbose screen-reader labels, misleading hover affordance | **Medium** | Replace decorative stripes with structured card header + semantic status badge; lift only clickable cards | Calmer visual hierarchy and honest affordances |
| **AIMS-13** | `StudentAttendance.jsx`, `AdminStudents.jsx`, `TeacherGrades.jsx` | Duplicate table + alert list (`StudentAttendance`); 4 stacked panels (`AdminStudents`); un-scrolled `Edit` jumps | Excessive page length, duplicate information, disorienting jumps on edit | **Medium** | Consolidate table + guidance row in `StudentAttendance`; use slide-over detail drawer in `AdminStudents` and modals/drawers for edits | Faster task completion and cleaner density |
| **AIMS-14** | `LoginForm.jsx:7-20`, `ProtectedRoute.jsx:8-18` | Hardcoded demo password in client source; static card loader on auth check | Security hygiene issue in production builds; jarring flash during session load | **Medium** | Gate demo quick-fill behind `import.meta.env.DEV`; render lightweight inline/shell skeleton on auth check | Cleaner production security & smoother entry |
| **AIMS-15** | `Dashboard.css`, `Login.css` | Missing `:active` press states, layout-animating `width` progress bar, no `prefers-reduced-motion` | Flat button feel, potential layout/paint cost, ignores user motion preferences | **Low** | Add subtle `:active` scale, `scaleX()` progress bars, and `@media (prefers-reduced-motion: reduce)` | Crisp, tactile, accessible interactions |
| **AIMS-16** | `RoleDropdown.jsx`, `RoleSelector.jsx`, `StudentPortal.jsx:175` | Unused legacy components and unreachable admin student switcher | Dead code cluttering codebase and automated audits | **Low** | Remove dead components (when approved in redesign phase) and clarify admin impersonation intent | Leaner, maintainable frontend tree |

---

## 20. Recommended Premium Design Direction

To transform AIMS from a generic AI template into a serious **University Academic Platform** (combining the precision of Linear/Stripe with institutional academic clarity):

### 1. Visual Identity & Color Palette (CSS Custom Properties)
Move away from generic dark-navy + bright-electric-blue (`#111c36` / `#2557d6`) and decorative rainbow card stripes toward an **Institutional Slate & Oxford Navy** system:
- **Canvas & Surfaces:**
  - `--bg-canvas`: `#f8fafc` (clean neutral paper, not cold blue-grey)
  - `--bg-surface`: `#ffffff` (primary tables, forms, drawers)
  - `--bg-subtle`: `#f1f5f9` (table headers, grouped wells, segmented tracks)
  - `--bg-sidebar`: `#0f172a` (or crisp light `#f8fafc` rail with hairline border — light rail reduces contrast fatigue for 8-hour admin/faculty work!)
- **Text Hierarchy (all >= 4.5:1 verified):**
  - `--text-primary`: `#0f172a`
  - `--text-secondary`: `#475569` (7.24:1 on `#f8fafc` — fixes `#64748b`'s 4.47:1 failure!)
  - `--text-muted`: `#526075` (minimum AA-safe muted ink on white/canvas)
- **Brand & Semantic Accents (1 core accent + 3 semantic states):**
  - `--accent-primary`: `#1d4ed8` (restrained academic cobalt; hover `#1e40af`)
  - `--status-safe-bg` / `--status-safe-fg`: `#ecfdf5` / `#166534` (solid action `#15803d` darkened to `#166534` for white text -> **7.13:1**)
  - `--status-warn-bg` / `--status-warn-fg`: `#fffbeb` / `#92400e`
  - `--status-danger-bg` / `--status-danger-fg`: `#fef2f2` / `#991b1b`
- **Borders:** Hairline `--border-subtle`: `#e2e8f0`, `--border-strong`: `#cbd5e1` (replace floating shadows with crisp 1px borders).

### 2. Typography System
- Load a real, legible UI sans + mono pair in `index.html` (e.g., **Plus Jakarta Sans** or **IBM Plex Sans** for institutional authority + **JetBrains Mono** or **IBM Plex Mono** strictly for Registration Numbers like `CIIT/FA24-BSE-099/WAH` and CSV headers).
- Strict 7-step type scale (`12px`, `13px`, `14px`, `16px`, `18px`, `22px`, `28px`) — eliminate all half-pixel sizes (`11.5px`, `12.5px`, `13.5px`, `17.5px`) and sub-12px body text.
- Enforce `font-variant-numeric: tabular-nums` globally on all tables, GPA readouts, percentages, and marks inputs.

### 3. Spacing, Border Radius & Elevation Rules
- **4px / 8px Spacing Grid:** Standardize padding/gaps to `4`, `8`, `12`, `16`, `20`, `24`, `32px`.
- **3-Tier Radius Scale:**
  - `--radius-sm`: `6px` (inputs, table controls, small buttons, code tags)
  - `--radius-md`: `8px` (cards, panels, navigation items, alerts)
  - `--radius-lg`: `12px` (auth container, modals, slide-over drawers)
  - Reserve `999px` strictly for compact status pills (`.badge`).
- **Flat-First Elevation:** Data panels and course cards sit flat with `1px solid var(--border-subtle)` and `box-shadow: none`. Reserve shadows exclusively for floating layers (popovers, slide-over drawers, modals, active segmented thumb).

### 4. Navigation & Workspace Architecture
- **URL-Driven App Shell:** Nested React Router routes (`/student/courses`, `/student/courses/:code`, `/student/attendance`, `/student/gpa`, `/teacher/attendance`, `/admin/students`, etc.) with `<Route path="*">` fallback.
- **Persistent Left Rail + Sticky Top Header:** Fixed `240px` desktop rail with grouped section labels, `aria-current="page"`, and a compact sticky header showing breadcrumbs (`My Courses / CSC201`) + current Academic Term (`Fall 2026`).
- **Master-Detail Drawers:** Inspecting a student record (`AdminStudents`) or editing an attendance/assessment record (`TeacherAttendance`, `TeacherGrades`) opens a right-hand slide-over drawer rather than jumping to the bottom or top of a 2,000px page.

### 5. Table, Form & Button Standards
- **Reusable `<DataTable>`:** Sticky header, right-aligned numeric columns (`tabular-nums`), horizontal scroll container with sticky first identifier column, explicit empty/loading/error states.
- **Accessible Forms:** Reusable `<FormField>` wrapper guaranteeing `id`/`htmlFor`, inline validation errors (`aria-describedby`), helper text, and uniform control height (`40px` desktop, `44px` mobile).
- **Button Hierarchy:** One unified button system (`primary`, `secondary`, `ghost`, `danger`) with `160ms` `:hover` and `transform: scale(0.98)` `:active` press feedback, plus `cursor: not-allowed` on disabled states.
- **Auth Entry:** Split or quiet institutional sign-in layout (clean campus/institution identity on one side or calm matte surface on `#f8fafc`, zero generic blue-purple glow/gradients, demo shortcuts hidden in production builds).

### 6. Animation & Responsive Principles
- **Motion Restraint (Emil Kowalski Standard):** Keep all transitions `120ms–220ms` using `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`. Never animate `width`/`height` (use `transform` + `opacity` only). Wrap hover transforms in `@media (hover: hover) and (pointer: fine)` and honor `@media (prefers-reduced-motion: reduce)`.
- **Responsive Breakpoints:** Define explicit `1024px` (tablet compact rail/grid) and `768px` (mobile topbar + slide-out navigation drawer + stacked form actions + `>=44px` tap targets).

---

## 21. Phase 2–4 Remediation Status

Updated following implementation of **Phase 2 (Global Design System)**, **Phase 3 (Shared Application Shell)**, and **Phase 4 (Student Portal)** — verified via `vite build` (`dist/` production bundle) and `contrast-check.py`:

| Issue ID | Scope | Status | Resolution Summary |
| :--- | :--- | :---: | :--- |
| **AIMS-01** | `AdminPortal` (`Reset Seed Data`) | **Pending (Admin Phase)** | Deferred per Phase 2–4 boundary ("Do not redesign Teacher or Admin page-specific interfaces yet"). |
| **AIMS-02** | `InputField`, `FormField`, Student forms | **Resolved (Shared + Student)** | Wired `useId()` `htmlFor`/`id` in `InputField.jsx` & `FormField.jsx`; all Student Portal selects/inputs now carry explicit labels or `aria-label`. Teacher/Admin forms deferred to next phase. |
| **AIMS-03** | Global focus rings | **Resolved** | Removed bare `outline: none`; added global `:focus-visible` `2px solid var(--accent)` ring in `base.css`. |
| **AIMS-04** | Student URL routing & 404 | **Resolved (Student + 404)** | Student Portal migrated to nested routes (`/student`, `/student/courses`, `/student/courses/:courseCode`, `/student/attendance`, `/student/grades`, `/student/standing`, `/student/prerequisites`) + `<Route path="*">` 404 view. Teacher/Admin nested routes deferred. |
| **AIMS-05** | Mobile shell & `Login.css` demo grid | **Resolved (Shell + Auth)** | Replaced wrapped mobile sidebar with off-canvas `AppShell` drawer (`<=900px`, `44×44px` trigger, `Escape` close); demo buttons stack to 1 column `<=480px`. |
| **AIMS-06** | WCAG AA contrast failures | **Resolved** | Updated `tokens.css`, `Dashboard.css`, and `Login.css`: all 8 core pairings verified `>= 5.02:1` via `contrast-check.py`. |
| **AIMS-07** | `AdminTeachers` `window.prompt()` | **Pending (Admin Phase)** | Deferred per Phase 2–4 boundary; reusable `<Modal>` primitive created in `components/ui/Modal.jsx` for Admin phase. |
| **AIMS-08** | Clickable `<div>` & `<tr>` rows | **Resolved (Student)** | Replaced `<tr onClick>` in `StudentGpaCalculator` with explicit `Button` controls and `<Link>` navigation in `StudentOverview` / `StudentCourses`. Admin clickable `<div>` cards deferred to Admin phase. |
| **AIMS-09** | Global design tokens & fonts | **Resolved** | Added `tokens.css`, `base.css`, `ui.css`, Google Fonts (`Plus Jakarta Sans` + `IBM Plex Mono`), and token-aligned `Dashboard.css` / `Login.css`. |
| **AIMS-10** | Internal stack jargon in UI chrome | **Resolved (Shell + Student)** | Removed `"FastAPI + PostgreSQL"` topbar pills and PostgreSQL/FastAPI technical copy across Student Portal and shared `Topbar`. |
| **AIMS-11** | Headings & landmarks | **Resolved (Shell + Student)** | `AppShell` renders semantic `<main>`; Student views enforce single `<h1>` -> `<h2>` hierarchy and metric strip labels. |
| **AIMS-12** | Decorative card stripes & `<button>` cards | **Resolved (Student)** | Replaced Student card grid with flat `aims-metric-strip` and structured `DataTable` + `CourseDetail` views. |
| **AIMS-13** | Duplicate attendance lists & long scroll | **Resolved (Student)** | Consolidated `StudentAttendance` into a single filterable table; split `StudentGpaCalculator` into 3 focused tabs (`Mid-Semester Forecast`, `What-If GPA Calculator`, `Completed Transcript`). |
| **AIMS-14** | `ProtectedRoute` loader & demo creds | **Partially Resolved** | Replaced `ProtectedRoute` static card with clean `LoadingState` inside `<main>`; demo login buttons left intact in `LoginForm` until Auth phase. |
| **AIMS-15** | Motion & `prefers-reduced-motion` | **Resolved** | Added `:active` press scale, GPU `scaleX()` progress meters, `@media (hover: hover)` guards, and global `prefers-reduced-motion` in `base.css`. |
| **AIMS-16** | Unused legacy components | **Pending Cleanup** | `RoleDropdown.jsx` and `RoleSelector.jsx` remain untouched pending Auth/Admin cleanup phase. |

---

## 22. Phase 5–7 Remediation Status (Teacher, Admin & Cross-Portal Consistency)

Implemented in this phase and verified with `npm run build` (Vite production bundle) plus manual source review. No Playwright, browser automation, screenshots, or visual-regression tooling was used, per instruction.

| Issue ID | Scope | Status | Resolution Summary |
| :--- | :--- | :---: | :--- |
| **AIMS-01** | `AdminPortal` (`Reset Seed Data`) | **Resolved (Admin)** | Topbar reset action now opens a destructive `ConfirmDialog` that explains seed replacement, shows a loading state, and only then calls the reset endpoint. |
| **AIMS-02** | All Teacher/Admin forms & table inputs | **Resolved** | Every control now uses `FormField` (`useId` → `htmlFor`/`id`, `aria-invalid`, `aria-describedby`) or an explicit `aria-label` for inline table inputs/selects. |
| **AIMS-04** | Teacher/Admin navigation state | **Partially Resolved** | Student Portal keeps nested URL routes; Teacher/Admin remain in-shell `activeTab` state to preserve existing behavior and role guards. Browser Back/bookmarking of teacher/admin tabs is still not supported. |
| **AIMS-06** | Contrast failures in admin/teacher surfaces | **Resolved** | New views use only token-based text/status colors; inline `#16a34a` import button and ad-hoc badge hexes were removed in favor of `aims-btn--primary` and tonal badges. |
| **AIMS-07** | `AdminTeachers` password reset | **Resolved (Admin)** | Native `window.prompt()` replaced by shared `ResetPasswordModal` (masked input, minimum length validation, loading state) used from both Users & Roles and Teachers. |
| **AIMS-08** | Clickable `<div>` cards and dead detail panels | **Resolved (Admin)** | Department/class clickable divs removed; filters are labelled form controls and record inspection happens in an accessible `Modal size="xl"` opened by an explicit button. |
| **AIMS-10** | Internal stack jargon in UI chrome | **Resolved (Teacher/Admin)** | Removed `PostgreSQL`/`FastAPI` references from Teacher and Admin copy; loading and import messages now say “the AIMS database” or omit implementation detail. |
| **AIMS-11** | Heading hierarchy in teacher/admin views | **Resolved** | Each tab renders one `PageHeader` `<h1>` followed by `<h2>` surface titles; metric labels are not headings. |
| **AIMS-12** | Decorative stripes and non-interactive hover lifts | **Resolved (Teacher/Admin)** | Section progress is communicated with status badges and segmented meters; no decorative color stripes or card-wide hover lifts. |
| **AIMS-13** | Excessive stacking and off-screen edit jumps | **Resolved (Teacher/Admin)** | Teacher attendance/grades now use `PageHeader` → toolbar → primary table → entry surface → summary, with explicit scroll-to-editor and edit-state banners; admin records open in modals; `AdminStudents` is a single paginated directory instead of four stacked panels. |
| **AIMS-16** | Unused legacy components | **Still Pending** | `RoleDropdown.jsx` and `RoleSelector.jsx` remain unreferenced; flagged for a separate cleanup change. |

### Phase 5–7 highlights

- **Shared primitives added:** `PageHeader`, `MetricStrip`/`MetricCell`, `Pagination`, `ConfirmDialog`, `Modal` size variants.
- **Shared academic logic:** `frontend/utils/academics.js` centralizes weighted standing, section weight, status/grade tones, and date formatting so Teacher Dashboard, Attendance, Grades, Students, and Admin views agree.
- **Teacher Portal:** new dashboard with real attention items, redesigned attendance entry/history, redesigned assessments and gradebook summary, new Students & Performance tab with per-student record modal.
- **Admin Portal:** new Administration Overview, new Users & Roles tab, redesigned Student Directory, Teachers & Assignments, Academic Policies (4 sub-tabs), and Data Import (4-step workflow + validation report).
- **Consistency:** unified sidebar labels/icons, shared topbar and breadcrumbs, tokenized tables/forms/buttons/badges/dialogs, and responsive rules at `1024px`, `900px`, and `600px`.

### Remaining limitations

- Teacher/Admin tabs are still not URL-addressable (documented above).
- CSV import supports file selection or pasted CSV, but not drag-and-drop or interactive column mapping.
- `Dashboard.css` remains as a compatibility layer for legacy Student Portal classes; new work is token-based in `ui.css`.
- Dead `RoleDropdown.jsx` / `RoleSelector.jsx` files remain until an approved cleanup.
- Demo credentials remain in `LoginForm.jsx` (AIMS-14 partial) until the Auth phase.
- Runtime rendering, focus trapping edge cases, and computed contrast in-browser were not verified because browser automation was explicitly excluded.
