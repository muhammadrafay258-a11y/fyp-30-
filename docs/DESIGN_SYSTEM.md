# AIMS Design System (Phase 2–7 Implementation)

**Design Direction:** Institutional Slate & Academic Cobalt — flat-first enterprise precision inspired by Linear, Stripe, and Vercel, tailored for university operations.

---

## 1. CSS Architecture & Token Files

Imported globally once in [main.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/main.jsx):
1. [tokens.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/tokens.css) — CSS custom properties for colors, typography, spacing, radii, shadows, motion, and shell dimensions.
2. [base.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/base.css) — Global reset (`box-sizing: border-box`), body defaults, `:focus-visible` outline policy, cursor rules, `.tabular-nums`, `.mono`, `.sr-only`, and `prefers-reduced-motion`.
3. [ui.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/ui.css) — Styles for UI primitives, shared `AppShell`, `Sidebar`, `Topbar`, and Student Portal layouts/visualizations.
4. [Dashboard.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/Dashboard.css) — Token-aligned legacy portal classes preserving Teacher & Admin page compatibility.
5. [Login.css](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/styles/Login.css) — Token-aligned auth styling without global `body` or `*` cascade overrides.

---

## 2. Color Tokens (WCAG 2.1 AA Verified)

| Role | Token | Value | Contrast Pair Verified |
| :--- | :--- | :--- | :--- |
| Canvas | `--bg-canvas` | `#f8fafc` | Primary surface ground |
| Surface | `--bg-surface` | `#ffffff` | Cards, tables, popovers, modals |
| Subtle Surface | `--bg-subtle` | `#f1f5f9` | Table headers, tab tracks, wells |
| Primary Text | `--text-primary` | `#0f172a` | `17.9:1` on `#ffffff` |
| Secondary Text | `--text-secondary` | `#475569` | `7.24:1` on `#f8fafc` |
| Muted Text | `--text-muted` | `#526075` | `6.10:1` on `#f8fafc` |
| Brand Accent | `--accent` / `--accent-hover` | `#1d4ed8` / `#1e40af` | `6.70:1` with `#ffffff` |
| Accent Soft | `--accent-soft` / `--accent-text` | `#eff6ff` / `#1e40af` | `8.01:1` |
| Safe Status | `--status-safe-bg` / `--status-safe-fg` / `--status-safe-solid` | `#ecfdf5` / `#166534` / `#15803d` | `6.77:1` soft, `5.02:1` solid |
| Warning Status | `--status-warn-bg` / `--status-warn-fg` / `--status-warn-solid` | `#fffbeb` / `#92400e` / `#b45309` | `6.84:1` |
| Danger Status | `--status-danger-bg` / `--status-danger-fg` / `--status-danger-solid` | `#fef2f2` / `#991b1b` / `#b91c1c` | `7.60:1` |

---

## 3. Typography System

- **UI Sans:** `Plus Jakarta Sans`, loaded via Google Fonts in [index.html](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/index.html) (`400`, `500`, `600`, `700`).
- **Technical / IDs Monospace:** `IBM Plex Mono` (`400`, `500`, `600`), applied via `.mono` strictly to Registration Numbers, Course Codes, and CSV headers.
- **Scale (7 steps, `>= 12px` floor):** `--text-xs` (`12px`), `--text-sm` (`13px`), `--text-base` (`14px`), `--text-md` (`16px`), `--text-lg` (`18px`), `--text-xl` (`22px`), `--text-2xl` (`28px`).
- **Numeric Discipline:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) applied on all metrics, GPA values, attendance percentages, and table figures.

---

## 4. Spacing, Radii, Elevation & Motion

- **Spacing Scale (`4px` grid):** `--space-1` (`4px`), `--space-2` (`8px`), `--space-3` (`12px`), `--space-4` (`16px`), `--space-5` (`20px`), `--space-6` (`24px`), `--space-8` (`32px`), `--space-10` (`40px`).
- **Border Radii:** `--radius-sm` (`6px` inputs/buttons/code tags), `--radius-md` (`8px` alerts/wells/nav items), `--radius-lg` (`12px` panels/modals), `--radius-pill` (`9999px` status badges and meter tracks only).
- **Elevation:** Flat-first (`1px solid var(--border-subtle)`). Shadows (`--shadow-xs`, `--shadow-sm`, `--shadow-popover`) reserved strictly for active navigation items, floating popovers, and modals.
- **Motion:** `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `140ms` (`--duration-fast`) and `180ms` (`--duration-base`). Interactive buttons press via `transform: scale(0.98)`, progress meters animate via `transform: scaleX()` on the GPU, hover lifts are gated behind `@media (hover: hover) and (pointer: fine)`, and `@media (prefers-reduced-motion: reduce)` is enforced globally.

---

## 5. Reusable Component Library (`frontend/components/ui/`)

| Component | File | Purpose & Accessibility |
| :--- | :--- | :--- |
| `Button` | [Button.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/Button.jsx) | Variants `primary \| secondary \| ghost \| danger`, `sm \| md`, `loading` spinner (`aria-busy`), `:active` scale |
| `Badge` | [Badge.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/Badge.jsx) | Semantic `safe \| warning \| short \| info \| neutral`, optional real-state `dot` |
| `FormField`, `TextInput`, `SelectInput` | [FormField.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/FormField.jsx) | Auto-generates `useId()` wiring `htmlFor` + `aria-invalid` + `aria-describedby` |
| `DataTable` | [DataTable.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/DataTable.jsx) | Sticky headers, numeric alignment, optional sticky first column, explicit empty state |
| `LoadingState`, `EmptyState`, `ErrorState`, `StatusBanner` | [StateBlocks.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/StateBlocks.jsx) | Informative skeleton, empty guidance, retryable error state, live-region banners |
| `Modal` | [Modal.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/Modal.jsx) | Accessible dialog (`role="dialog"`, `aria-modal="true"`, `Escape` close, focus restoration); `size="md \| lg \| xl"` for record inspection and multi-field forms |
| `PageHeader` | [PageHeader.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/PageHeader.jsx) | One `<h1>` per view with optional description, `meta` slot (active policy badge), and right-aligned `actions` |
| `MetricStrip`, `MetricCell` | [MetricStrip.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/MetricStrip.jsx) | Flat hairline metric band (`columns=4` default) with label, value, and supporting meta; no nested KPI cards |
| `Pagination` | [Pagination.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/Pagination.jsx) | Windowed page buttons with `aria-current="page"` and a `Showing x–y of n` summary |
| `ConfirmDialog` | [ConfirmDialog.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/ui/ConfirmDialog.jsx) | Reusable confirmation dialog built on `Modal` + `Button`; `tone="danger"` for destructive actions, loading state blocks double submits |

### Shared academic helpers (`frontend/utils/academics.js`)

| Helper | Purpose |
| :--- | :--- |
| `computeWeightedStanding(studentId, sectionAssessments, policy)` | Running weighted percentage and letter grade across only the assessed weight, matching the backend rule. |
| `computeSectionWeight(assessments)` | Sum of assessment weights, used by the weight meter and “weight remaining” warnings. |
| `getSessionCounts(session, students)` | Present / absent counts and percentage for one attendance session. |
| `statusTone`, `gradeTone` | Map attendance standing and letter grades to semantic badge/status tones. |
| `formatDateLabel`, `formatDateTime`, `formatAuditStamp`, `percentLabel`, `roundPct` | Consistent date, audit, and numeric formatting across Teacher and Admin views. |

---

## 6. Shared Application Shell (`frontend/components/layout/`)

- [AppShell.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/layout/AppShell.jsx) + [Sidebar.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/Sidebar.jsx) + [Topbar.jsx](file:///c:/Users/SiliCon/Desktop/FYP_INTERNAL/frontend/components/layout/Topbar.jsx):
  - Sticky `244px` left rail on desktop (`#f8fafc` + hairline right border), grouped navigation with `aria-current="page"` and live alert count badges.
  - Responsive off-canvas drawer below `900px` with `44×44px` trigger button, `Escape` close, backdrop click, and focus return.
  - Sticky `56px` topbar with clickable breadcrumbs, academic term pill, real-data Academic Alerts popover (Student Portal), and Account Menu popover (initials avatar, identity, role badge, Sign Out).
  - The same shell serves all three portals: `role="teacher"` uses `My Sections / Attendance / Marks & Grades / Students & Performance`; `role="admin"` uses `Overview / Users & Roles / Students / Teachers` plus a `Governance` group (`University Policies`, `Data Import`).

---

## 7. Teacher Portal Patterns (`frontend/components/teacher/`)

- **Single workspace load:** `TeacherPortal` fetches `loadTeacherWorkspace()` once and passes `sections`, `attendanceSessions`, `assessments`, and the active `policy` to every tab, so tabs never re-fetch or drift out of sync.
- **Dashboard (`TeacherDashboard`):** `PageHeader` + 4-cell `MetricStrip` + assigned-sections `DataTable` with per-row attendance and assessment-weight meters, a “Needs Your Attention” data list derived from real gaps (no sessions recorded, unassigned assessment weight), and an active-policy key/value panel.
- **Attendance (`TeacherAttendance`):** section selector, segmented `Class / Lab` session type, per-student Present/Absent segmented controls with an “mark all” helper, a sticky action bar showing audit attribution, and a history table with edit-window locking (`isWithinEditWindow`) and duplicate-session detection.
- **Assessments (`TeacherGrades`):** assessment list with class averages and Edit Grades action, a 6-field entry form (type, title, total marks, weight, date, student filter), a segmented weight meter that warns when the 100% assessment budget is exceeded, per-student marks entry with inline invalid-state feedback, and a gradebook summary using `computeWeightedStanding`.
- **Students (`TeacherStudents`):** searchable/filterable roster (needs attention, missing marks) with attendance meter, graded-count and weighted-standing columns, `Pagination`, and a `Modal size="lg"` per-student record showing assessment breakdown and recent attendance sessions.

---

## 8. Admin Portal Patterns (`frontend/components/admin/`)

- **Overview (`AdminDashboard`):** 4-cell `MetricStrip`, departments table, operational status list (unassigned sections, inactive accounts, attendance alerts, pending marks), recent policy changes, and recent imports — every item navigates to the owning tab; no mock analytics.
- **Users & Roles (`AdminUsers`):** full account directory with role/status filters, search, pagination, self-deactivation guard (`useAimsSession`), `ConfirmDialog` for activate/deactivate, and a shared `ResetPasswordModal` with masked input and client validation.
- **Students (`AdminStudents`):** department/class/search filters, paginated directory, and an `xl` record modal combining attendance, semester GPA, prior CGPA, standing, current enrollments, and completed past results.
- **Teachers (`AdminTeachers`):** faculty account directory, `Create Teacher Login` modal with a checkbox-tile section picker, inline section-to-teacher assignment selects, activate/deactivate confirmation, and shared password reset.
- **Policies (`PolicySettings`):** four sub-tabs (Attendance & Probation, Grading Scale, Course Prerequisites, Change History), editable grade-scale tiers, policy preset switching with confirmation, prerequisite add/remove with confirmation, and an append-only change log.
- **Data Import (`CsvImport`):** 4-step workflow indicator (Data Type → Provide CSV → Validate Rows → Commit Import), sample/template download, required-column hint, validation report with per-row status and error notes, `MetricStrip columns={3}` totals, and a `ConfirmDialog` before writing to PostgreSQL.
- **Destructive actions:** the topbar `Reset Seed Data` button opens a `ConfirmDialog` explaining that seed data will replace test records.

---

## 9. Responsive & Verification Notes

- **Breakpoints:** `1024px` collapses the admin detail strip to two columns; `900px` stacks toolbars, collapses workflow step labels, and turns the sidebar into the off-canvas drawer; `600px` stacks metric strips, detail cells, pagination, action bars, and modal widths.
- **Tables:** wide gradebook and assignment tables scroll inside `.aims-table-wrap`; identifier columns can be pinned with `stickyFirstColumn`.
- **Verification:** lightweight only — `npm run build` (Vite production build), plus manual source review of imports, props, and CSS class coverage. No Playwright, browser automation, screenshots, or visual regression tooling is used.

### Known limitations

- Teacher and Admin tabs still use in-shell `activeTab` state rather than nested URL routes, so browser Back/bookmarks do not preserve a tab. Student Portal already uses nested routes.
- CSV import accepts file upload or pasted text but does not provide a drag-and-drop dropzone or interactive column mapping.
- `Dashboard.css` remains as a token-aligned compatibility layer for legacy Student Portal classes; new Teacher/Admin work uses `ui.css` only.

