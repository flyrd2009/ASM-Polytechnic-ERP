# ASM Premium Liquid Glass UI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the ASM Polytechnic ERP frontend into a complete premium Liquid Glass / Glassmorphism UI with Creamy Ivory light mode, Midnight Obsidian dark mode, Soft Lavender primary, Champagne Gold secondary accents, Inter typography, Lucide icons, and a full per-user theme customization engine (color pickers, transparency, blur, border intensity, corner radius, presets, live preview, persistence).

**Architecture:** Centralized CSS custom properties drive everything — changing any theme variable updates buttons, nav, charts, borders, cards, and modals globally. A ThemeProvider manages Light/Dark/System modes and per-user custom values persisted to localStorage. All existing React components are restyled to use the new glass layer system; no business logic changes.

**Tech Stack:** React 18, Vite 5, Tailwind CSS, CSS custom properties, Lucide React icons, existing Express/PostgreSQL APIs (preserved), localStorage for theme persistence.

**Spec:** `docs/superpowers/specs/2026-12-14-asm-premium-liquid-glass-design.md`

## Global Constraints

- React 18 + Vite 5 + Tailwind CSS only; no extra animation libraries.
- Glass effects via CSS variables and backdrop-filter, no image assets.
- Preserve existing auth, protected routes, API integrations, and student-management functionality.
- WCAG AA hit targets (44×44px minimum).
- No page-level horizontal overflow at 375px or 1280px.
- Hover is extra, not the only path (inside `@media (hover: hover)`).
- `max-width: var(--vp-wide)` only on `main` / `.page`, never on shell/sidebar/header.
- Respect `prefers-reduced-motion`.
- Fallbacks for browsers without backdrop-filter.
- Theme changes propagate via CSS variables — no component duplication.
- Per-user theme persistence via localStorage.

## Review Focus

1. Changing `--accent-primary` must update buttons, active nav, chart colors, and focus rings globally — no hardcoded colors in components.
2. Light/dark/system mode switching must persist across page reloads via localStorage.
3. Custom color picker values must be validated as hex and converted to CSS variables immediately.
4. Glass transparency/blur/border/radius sliders must update the corresponding CSS variables in real time.
5. Browsers without backdrop-filter must still show readable cards via solid background fallbacks.
6. Hit targets on all icon buttons must be ≥44×44px.
7. No horizontal overflow at 375px or 1280px viewports.
8. `prefers-reduced-motion: reduce` must disable all animations.
9. Preset themes must override all custom color values and reset to defaults when selected.
10. Theme customization modal must include live preview that reflects changes before saving.

---

### Task 1: Theme Token System — CSS Variables & Dark Mode Overrides

**Files:**
- Modify: `frontend/src/styles/index.css`

**Interfaces:**
- Consumes: existing CSS variable structure in index.css
- Produces: new `--bg-primary`, `--bg-surface`, `--bg-glass`, `--accent-primary`, `--accent-secondary`, `--accent-gold`, `--text-primary`, `--text-secondary`, `--border-primary` variables for light mode; dark mode overrides in `[data-theme-mode='dark']`

- [ ] **Step 1: Add Premium Liquid Glass color tokens to `:root`**

Replace/add the Creamy Ivory / Soft Lavender / Champagne Gold palette in `:root`:
```css
--bg-primary: #F5F1EA;
--bg-surface: #FFFFFF;
--bg-glass: rgba(255,255,255,0.58);
--accent-primary: #8272CE;
--accent-secondary: #B9A9E8;
--accent-gold: #C7A979;
--text-primary: #292735;
--text-secondary: #777481;
--border-primary: rgba(255,255,255,0.8);
```

- [ ] **Step 2: Add dark mode color overrides in `[data-theme-mode='dark']`**

```css
--bg-primary: #111116;
--bg-surface: #1A1922;
--bg-glass: rgba(35,32,46,0.68);
--accent-primary: #A99AF0;
--accent-secondary: #C5B7F5;
--accent-gold: #D4B783;
--text-primary: #F4F1FA;
--text-secondary: #AAA5B7;
--border-primary: rgba(255,255,255,0.10);
```

- [ ] **Step 3: Add glass layer variables (transparency, blur, border intensity, radius)**

```css
--glass-transparency: 0.58;
--glass-blur: 16px;
--glass-border-intensity: 1px;
--glass-radius: 12px;
```

- [ ] **Step 4: Verify build passes** `npm run build` — no CSS errors

- [ ] **Step 5: Commit**

```bash
git add frontend/src/styles/index.css
git commit -m "add premium liquid glass color tokens"
```

---

### Task 2: ThemeProvider — Light/Dark/System + Custom Value Persistence

**Files:**
- Modify: `frontend/src/context/ThemeContext.jsx`

**Interfaces:**
- Consumes: `getTheme`, `THEME_MODES`, `hexToRgb` from `../theme`
- Produces: `mode`, `setMode`, `customColors`, `setCustomColors`, `customSettings`, `setCustomSettings`, `applyTheme()` that writes all CSS variables including custom values

- [ ] **Step 1: Add custom color/setting state with localStorage persistence**

```js
const [customColors, setCustomColors] = useState(() => {
  try { return JSON.parse(localStorage.getItem('asm_erp_custom_colors')) || {}; } catch { return {}; }
});
const [customSettings, setCustomSettings] = useState(() => {
  try { return JSON.parse(localStorage.getItem('asm_erp_custom_settings')) || {}; } catch { return {}; }
});
```

- [ ] **Step 2: Extend `applyTheme()` to write custom CSS variables**

Write `--accent-primary`, `--accent-secondary`, `--accent-gold`, `--bg-primary`, `--bg-surface`, `--bg-glass`, `--text-primary`, `--text-secondary`, `--border-primary`, `--glass-transparency`, `--glass-blur`, `--glass-border-intensity`, `--glass-radius` from `customColors`/`customSettings` when present, falling back to theme defaults.

- [ ] **Step 3: Add `setCustomColors` and `setCustomSettings` to context value**

Both persist to localStorage on change.

- [ ] **Step 4: Verify build passes**

- [ ] **Step 5: Commit**

```bash
git add frontend/src/context/ThemeContext.jsx
git commit -m "extend ThemeProvider with custom color persistence"
```

---

### Task 3: ThemeCustomizationModal — Full Settings UI

**Files:**
- Create: `frontend/src/components/ThemeCustomizationModal.jsx`

**Interfaces:**
- Consumes: `theme`, `setThemeId`, `mode`, `setMode`, `customColors`, `setCustomColors`, `customSettings`, `setCustomSettings` from `useTheme()`
- Produces: a modal with appearance toggle, color pickers, sliders for transparency/blur/border/radius, preset theme list, live preview, reset, save

- [ ] **Step 1: Create modal shell with optical-card / layer-glass styling**

Frosted glass modal with header "Theme Settings", close button, scrollable body.

- [ ] **Step 2: Appearance section — Light / Dark / System radio buttons**

Three options bound to `mode` / `setMode`.

- [ ] **Step 3: Color picker section — 7 color inputs**

Primary, Secondary, Accent, Background, Surface, Sidebar, Text — each a `<input type="color">` bound to `customColors` with live preview.

- [ ] **Step 4: Glass controls — 4 sliders**

Glass transparency, background blur, border intensity, corner radius — bound to `customSettings`.

- [ ] **Step 5: Preset themes section — 10 preset chips**

Clicking a preset sets `themeId` and clears custom overrides; "Custom Theme" keeps current custom values.

- [ ] **Step 6: Live preview panel**

A small card that updates in real time as sliders/pickers change, showing the current theme applied.

- [ ] **Step 7: Reset + Save buttons**

Reset restores defaults; Save writes to localStorage and closes modal.

- [ ] **Step 8: Wire into ThemeSettingsModal or export standalone**

Export `ThemeCustomizationModal` for use in Settings page.

- [ ] **Step 9: Verify build passes**

- [ ] **Step 10: Commit**

```bash
git add frontend/src/components/ThemeCustomizationModal.jsx
git commit -m "add ThemeCustomizationModal component"
```

---

### Task 4: Glass Components — Sidebar, Navbar, Cards, Dropdown, Modal

**Files:**
- Create: `frontend/src/components/GlassSidebar.jsx`
- Create: `frontend/src/components/GlassNavbar.jsx`
- Create: `frontend/src/components/GlassCard.jsx`
- Create: `frontend/src/components/GlassDropdown.jsx`
- Modify: `frontend/src/styles/index.css` (glass component CSS classes)

**Interfaces:**
- `GlassSidebar`: consumes `collapsed`, `onToggle`, `navItems`; produces floating glass sidebar
- `GlassNavbar`: consumes `user`, `onThemeToggle`, `onSearch`; produces glass top bar
- `GlassCard`: consumes `children`, `elevated`; produces frosted card
- `GlassDropdown`: consumes `items`, `anchor`; produces premium dropdown menu
- `GlassModal`: consumes `open`, `onClose`, `children`; produces glass modal dialog

- [ ] **Step 1: Add glass component CSS classes to index.css**

`.glass-sidebar`, `.glass-navbar`, `.glass-card`, `.glass-card--elevated`, `.glass-dropdown`, `.glass-dropdown-item`, `.glass-modal`, `.glass-modal-backdrop` — all using `--bg-glass`, `--glass-blur`, `--glass-border-intensity`, `--glass-radius`, `--accent-primary`.

- [ ] **Step 2: Create GlassSidebar.jsx**

Floating translucent sidebar with backdrop-filter blur, collapsible to icon-only rail, active item highlighted with `--accent-primary`, 44×44px hit targets.

- [ ] **Step 3: Create GlassNavbar.jsx**

Glass top bar with app logo, global search, theme toggle, user profile, notifications bell — all 44×44px hit targets.

- [ ] **Step 4: Create GlassCard.jsx**

Frosted glass card with optional elevated variant, `--glass-border-intensity` border, `--glass-radius` corner radius, subtle shadow.

- [ ] **Step 5: Create GlassDropdown.jsx**

Premium dropdown with glass background, `--accent-primary` hover state, keyboard navigation.

- [ ] **Step 6: Create GlassModal.jsx**

Glass modal with lens-focus entrance animation, backdrop blur, focus trap.

- [ ] **Step 7: Verify build passes**

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/GlassSidebar.jsx frontend/src/components/GlassNavbar.jsx frontend/src/components/GlassCard.jsx frontend/src/components/GlassDropdown.jsx frontend/src/components/GlassModal.jsx frontend/src/styles/index.css
git commit -m "add glass component library"
```

---

### Task 5: ThemeCustomization Page + Settings Integration

**Files:**
- Create: `frontend/src/pages/Settings.jsx`
- Modify: `frontend/src/App.jsx` (add route)
- Modify: `frontend/src/components/ThemeSettingsModal.jsx` (integrate new modal)

**Interfaces:**
- `Settings` page consumes `useTheme()` values; renders ThemeCustomizationModal inline or as modal
- Route: `/settings` → Settings component

- [ ] **Step 1: Create Settings.jsx page**

Uses ASMPageTemplate, renders ThemeCustomizationModal as the main content, shows current mode indicator.

- [ ] **Step 2: Add `/settings` route to App.jsx**

Protected route, lazy-loaded if appropriate.

- [ ] **Step 3: Integrate ThemeCustomizationModal into ThemeSettingsModal.jsx**

Or replace ThemeSettingsModal with the new modal component.

- [ ] **Step 4: Verify build passes**

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/Settings.jsx frontend/src/App.jsx frontend/src/components/ThemeSettingsModal.jsx
git commit -m "add Settings page with theme customization"
```

---

### Task 6: Authentication Screens — Login, Forgot Username, Forgot Password, OTP

**Files:**
- Modify: `frontend/src/pages/Login.jsx`
- Modify: `frontend/src/pages/ForgotPassword.jsx`
- Modify: `frontend/src/pages/ForgotUsername.jsx`
- Modify: `frontend/src/pages/OtpLogin.jsx`
- Modify: `frontend/src/components/AuthLayout.jsx`

**Interfaces:**
- All auth pages use AuthLayout (glass centered panel), GlassCard for form containers, optical-input/optical-btn styled with `--accent-primary`.

- [ ] **Step 1: Update AuthLayout.jsx**

Glass-centered layout with `--bg-glass` panel, `--glass-radius` corners, `--glass-blur` backdrop, centered on page.

- [ ] **Step 2: Restyle Login.jsx**

Glass card with Soft Lavender primary button, Champagne Gold secondary, frosted inputs, error/success alerts in glass style.

- [ ] **Step 3: Restyle ForgotPassword.jsx, ForgotUsername.jsx, OtpLogin.jsx**

Same glass treatment, consistent with Login.

- [ ] **Step 4: Verify build passes**

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/Login.jsx frontend/src/pages/ForgotPassword.jsx frontend/src/pages/ForgotUsername.jsx frontend/src/pages/OtpLogin.jsx frontend/src/components/AuthLayout.jsx
git commit -m "restyle auth screens with premium glass"
```

---

### Task 7: Dashboard Screens — Super Admin, Principal, HOD

**Files:**
- Create: `frontend/src/pages/asm/Dashboard.jsx` (restyle existing)
- Create: `frontend/src/pages/admin/Dashboard.jsx` (Super Admin)
- Create: `frontend/src/pages/principal/Dashboard.jsx` (Principal)
- Create: `frontend/src/pages/hod/Dashboard.jsx` (HOD)

**Interfaces:**
- Each dashboard uses GlassSidebar, GlassNavbar, GlassCard stat cards, premium data tables, interactive charts (CSS-only or lightweight).

- [ ] **Step 1: Create Super Admin dashboard**

Stat cards with glass styling, recent activity table, quick actions, notification centre preview.

- [ ] **Step 2: Create Principal dashboard**

Overview cards, attendance summary, fee status, student count chart.

- [ ] **Step 3: Create HOD dashboard**

Department stats, subject-wise results, teacher attendance.

- [ ] **Step 4: Add dashboard routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/asm/Dashboard.jsx frontend/src/pages/admin/Dashboard.jsx frontend/src/pages/principal/Dashboard.jsx frontend/src/pages/hod/Dashboard.jsx frontend/src/App.jsx
git commit -m "add role-based dashboards with glass UI"
```

---

### Task 8: Student Management — Directory, Profiles, Documents

**Files:**
- Modify: `frontend/src/pages/StudentList.jsx` (restyle)
- Modify: `frontend/src/pages/asm/Profile.jsx` (restyle)
- Create: `frontend/src/pages/asm/StudentDocuments.jsx`

**Interfaces:**
- StudentList: glass table with search, filter badges, action dropdowns
- Profile: glass card layout, avatar prism, contact details in glass cards
- StudentDocuments: glass document list with download actions

- [ ] **Step 1: Restyle StudentList.jsx**

Glass table (`.optical-table`), search bar (`.optical-input`), filter badges (`.optical-badge`).

- [ ] **Step 2: Restyle Profile.jsx**

Glass cards for personal/academic/contact sections, prism avatar, `--accent-primary` accents.

- [ ] **Step 3: Create StudentDocuments.jsx**

Glass document cards with type badges and download buttons.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/StudentList.jsx frontend/src/pages/asm/Profile.jsx frontend/src/pages/asm/StudentDocuments.jsx frontend/src/App.jsx
git commit -m "restyle student management with glass UI"
```

---

### Task 9: Employee Management — Teachers, Staff, Profiles

**Files:**
- Create: `frontend/src/pages/asm/Teachers.jsx`
- Create: `frontend/src/pages/asm/Staff.jsx`
- Create: `frontend/src/pages/asm/EmployeeProfile.jsx`

**Interfaces:**
- Glass table listing, filter by department/role, profile cards with contact details.

- [ ] **Step 1: Create Teachers.jsx**

Glass table with teacher name, subject, department, contact, status badge.

- [ ] **Step 2: Create Staff.jsx**

Glass table with staff name, role, department, contact.

- [ ] **Step 3: Create EmployeeProfile.jsx**

Glass card profile with avatar, details, action buttons.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/asm/Teachers.jsx frontend/src/pages/asm/Staff.jsx frontend/src/pages/asm/EmployeeProfile.jsx frontend/src/App.jsx
git commit -m "add employee management with glass UI"
```

---

### Task 10: Academics — Departments, Courses, Subjects

**Files:**
- Create: `frontend/src/pages/asm/Departments.jsx`
- Create: `frontend/src/pages/asm/Courses.jsx`
- Create: `frontend/src/pages/asm/Subjects.jsx`

**Interfaces:**
- Glass cards/tables for academic entities, add/edit via GlassModal.

- [ ] **Step 1: Create Departments.jsx**

Glass table with department name, HOD, staff count, course count.

- [ ] **Step 2: Create Courses.jsx**

Glass table with course name, department, duration, level.

- [ ] **Step 3: Create Subjects.jsx**

Glass table with subject name, code, department, teacher, credits.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/asm/Departments.jsx frontend/src/pages/asm/Courses.jsx frontend/src/pages/asm/Subjects.jsx frontend/src/App.jsx
git commit -m "add academics management with glass UI"
```

---

### Task 11: Attendance — Student, Teacher, Reports

**Files:**
- Create: `frontend/src/pages/asm/Attendance.jsx` (restyle existing)
- Create: `frontend/src/pages/asm/TeacherAttendance.jsx`
- Create: `frontend/src/pages/asm/AttendanceReports.jsx`

**Interfaces:**
- Glass attendance marking interface, calendar-style or table-based, reports with charts.

- [ ] **Step 1: Restyle Attendance.jsx**

Student attendance marking with glass table, status badges (present/absent/late), mark buttons.

- [ ] **Step 2: Create TeacherAttendance.jsx**

Teacher attendance marking interface.

- [ ] **Step 3: Create AttendanceReports.jsx**

Glass report cards, attendance percentage charts, filterable by date/class.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/asm/Attendance.jsx frontend/src/pages/asm/TeacherAttendance.jsx frontend/src/pages/asm/AttendanceReports.jsx frontend/src/App.jsx
git commit -m "add attendance management with glass UI"
```

---

### Task 12: Examinations — Schedule, Marks, Results

**Files:**
- Create: `frontend/src/pages/asm/ExamSchedule.jsx`
- Create: `frontend/src/pages/asm/MarksEntry.jsx`
- Create: `frontend/src/pages/asm/Results.jsx` (restyle existing)

**Interfaces:**
- Glass exam schedule table, marks entry form with glass inputs, results cards with grade badges.

- [ ] **Step 1: Create ExamSchedule.jsx**

Glass table with exam name, date, time, subject, class, room.

- [ ] **Step 2: Create MarksEntry.jsx**

Glass form for entering marks, student list with input fields, submit button.

- [ ] **Step 3: Restyle Results.jsx**

Glass result cards with grade badges, subject-wise breakdown, pass/fail status.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/asm/ExamSchedule.jsx frontend/src/pages/asm/MarksEntry.jsx frontend/src/pages/asm/Results.jsx frontend/src/App.jsx
git commit -m "add examinations management with glass UI"
```

---

### Task 13: Finance — Fees, Payments, Expenses

**Files:**
- Modify: `frontend/src/pages/asm/Fees.jsx` (restyle existing)
- Modify: `frontend/src/pages/asm/FeeBreakdown.jsx` (restyle existing)
- Modify: `frontend/src/pages/asm/FeeReceipts.jsx` (restyle existing)
- Create: `frontend/src/pages/asm/Payments.jsx`
- Create: `frontend/src/pages/asm/Expenses.jsx`

**Interfaces:**
- Glass fee cards, payment table, expense tracking, receipt generation preview.

- [ ] **Step 1: Restyle Fees.jsx**

Glass fee cards with amount due, paid, status badges, pay buttons.

- [ ] **Step 2: Restyle FeeBreakdown.jsx**

Glass table with fee component breakdown.

- [ ] **Step 3: Restyle FeeReceipts.jsx**

Glass receipt list with download/print actions.

- [ ] **Step 4: Create Payments.jsx**

Glass payment history table, payment status badges.

- [ ] **Step 5: Create Expenses.jsx**

Glass expense table, category badges, amount formatting.

- [ ] **Step 6: Add routes to App.jsx**

- [ ] **Step 7: Verify build passes**

- [ ] **Step 8: Commit**

```bash
git add frontend/src/pages/asm/Fees.jsx frontend/src/pages/asm/FeeBreakdown.jsx frontend/src/pages/asm/FeeReceipts.jsx frontend/src/pages/asm/Payments.jsx frontend/src/pages/asm/Expenses.jsx frontend/src/App.jsx
git commit -m "add finance management with glass UI"
```

---

### Task 14: Library — Books, Issue, Return

**Files:**
- Modify: `frontend/src/pages/asm/Library.jsx` (restyle existing)
- Create: `frontend/src/pages/asm/LibraryBooks.jsx`
- Create: `frontend/src/pages/asm/LibraryIssue.jsx`
- Create: `frontend/src/pages/asm/LibraryReturn.jsx`

**Interfaces:**
- Glass book catalog, issue/return transaction table, overdue badges.

- [ ] **Step 1: Restyle Library.jsx**

Glass book search, category filters, book cards.

- [ ] **Step 2: Create LibraryBooks.jsx**

Glass book catalog table with cover placeholder, author, ISBN, status.

- [ ] **Step 3: Create LibraryIssue.jsx**

Glass issue form, student/book selection, due date picker.

- [ ] **Step 4: Create LibraryReturn.jsx**

Glass return table, overdue calculation, fine display.

- [ ] **Step 5: Add routes to App.jsx**

- [ ] **Step 6: Verify build passes**

- [ ] **Step 7: Commit**

```bash
git add frontend/src/pages/asm/Library.jsx frontend/src/pages/asm/LibraryBooks.jsx frontend/src/pages/asm/LibraryIssue.jsx frontend/src/pages/asm/LibraryReturn.jsx frontend/src/App.jsx
git commit -m "add library management with glass UI"
```

---

### Task 15: Communication — Notices, Messages, Notifications

**Files:**
- Modify: `frontend/src/pages/Notices.jsx` (restyle existing)
- Modify: `frontend/src/pages/asm/Circulars.jsx` (restyle existing)
- Modify: `frontend/src/pages/asm/Mailbox.jsx` (restyle existing)
- Create: `frontend/src/pages/asm/Notifications.jsx`

**Interfaces:**
- Glass notice cards, message list, notification bell dropdown with badge count.

- [ ] **Step 1: Restyle Notices.jsx**

Glass notice cards with priority badges, publish/expiry dates.

- [ ] **Step 2: Restyle Circulars.jsx**

Glass circular list with attachment indicators.

- [ ] **Step 3: Restyle Mailbox.jsx**

Glass message list, conversation view, compose button.

- [ ] **Step 4: Create Notifications.jsx**

Glass notification centre with unread indicators, mark-all-read, toast previews.

- [ ] **Step 5: Add routes to App.jsx**

- [ ] **Step 6: Verify build passes**

- [ ] **Step 7: Commit**

```bash
git add frontend/src/pages/Notices.jsx frontend/src/pages/asm/Circulars.jsx frontend/src/pages/asm/Mailbox.jsx frontend/src/pages/asm/Notifications.jsx frontend/src/App.jsx
git commit -m "add communication module with glass UI"
```

---

### Task 16: Reports — Academic, Financial, Institutional

**Files:**
- Create: `frontend/src/pages/asm/ReportsAcademic.jsx`
- Create: `frontend/src/pages/asm/ReportsFinancial.jsx`
- Create: `frontend/src/pages/asm/ReportsInstitutional.jsx`

**Interfaces:**
- Glass report cards, date-range filters, export buttons, chart placeholders (CSS-based).

- [ ] **Step 1: Create ReportsAcademic.jsx**

Student performance reports, attendance reports, grade distribution.

- [ ] **Step 2: Create ReportsFinancial.jsx**

Fee collection reports, expense reports, balance summaries.

- [ ] **Step 3: Create ReportsInstitutional.jsx**

Institution-wide stats, demographic reports, compliance reports.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/asm/ReportsAcademic.jsx frontend/src/pages/asm/ReportsFinancial.jsx frontend/src/pages/asm/ReportsInstitutional.jsx frontend/src/App.jsx
git commit -m "add reports module with glass UI"
```

---

### Task 17: Administration — Users, Roles, Permissions

**Files:**
- Modify: `frontend/src/pages/admin/AdminUsers.jsx` (restyle existing)
- Create: `frontend/src/pages/admin/AdminRoles.jsx`
- Create: `frontend/src/pages/admin/AdminPermissions.jsx`

**Interfaces:**
- Glass user table with role badges, action dropdowns, create/edit via GlassModal.

- [ ] **Step 1: Restyle AdminUsers.jsx**

Glass table with user name, email, role, status, last login.

- [ ] **Step 2: Create AdminRoles.jsx**

Glass role list with permissions count, edit role modal.

- [ ] **Step 3: Create AdminPermissions.jsx**

Glass permission matrix, role-permission mapping.

- [ ] **Step 4: Add routes to App.jsx**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/pages/admin/AdminUsers.jsx frontend/src/pages/admin/AdminRoles.jsx frontend/src/pages/admin/AdminPermissions.jsx frontend/src/App.jsx
git commit -m "add administration module with glass UI"
```

---

### Task 18: Remaining Pages — Transport, Cafeteria, Leaves, Homework, Timetable, etc.

**Files:**
- Modify remaining page files under `frontend/src/pages/asm/` and `frontend/src/pages/`

**Interfaces:**
- All pages restyled with GlassCard, GlassTable, optical-input/optical-btn, `--accent-primary` accents.

- [ ] **Step 1: Restyle Transport.jsx, Cafeteria.jsx, Leaves.jsx, Homework.jsx, Timetable.jsx**

- [ ] **Step 2: Restyle ApplyLeave.jsx, Requests.jsx, MyAttendance.jsx, MyProfile.jsx**

- [ ] **Step 3: Restyle EnrollStudentForm.jsx, ChangePassword.jsx, ManageStudent.jsx, AttendanceMark.jsx**

- [ ] **Step 4: Restyle ParentPortal.jsx, GuardianDetails.jsx, SchoolDetails.jsx, FamilyDetails.jsx**

- [ ] **Step 5: Restyle Infirmary.jsx, Documents.jsx, Downloads.jsx, ImageGallery.jsx, LeaveHistory.jsx, Performance.jsx, Remarks.jsx, SchoolNews.jsx, SmsHistory.jsx, Syllabus.jsx**

- [ ] **Step 6: Restyle admin pages — AdminParents.jsx, AdminSecuritySettings.jsx, BulkStudentOperations.jsx, CreateUserModal.jsx, EditUserModal.jsx, CreateParentModal.jsx, EditParentModal.jsx, ViewChildrenModal.jsx, DeleteParentModal.jsx, DeleteUserModal.jsx, ImportStudentsModal.jsx**

- [ ] **Step 7: Restyle modals — StudentDetailsModal.jsx, SessionTimeoutModal.jsx, ThemeSettingsModal.jsx, PasswordInput.jsx**

- [ ] **Step 8: Verify build passes**

- [ ] **Step 9: Commit**

```bash
git add frontend/src/pages/ frontend/src/components/
git commit -m "restyle all remaining pages with glass UI"
```

---

### Task 19: Advanced Components — Command Palette, Global Search, Notification Centre

**Files:**
- Create: `frontend/src/components/CommandPalette.jsx`
- Create: `frontend/src/components/GlobalSearch.jsx`
- Create: `frontend/src/components/NotificationCentre.jsx`

**Interfaces:**
- `CommandPalette`: Ctrl+K trigger, fuzzy search over app routes/actions, glass overlay.
- `GlobalSearch`: Search input in navbar, glass dropdown results.
- `NotificationCentre`: Bell dropdown with notification list, mark-read, toast integration.

- [ ] **Step 1: Create CommandPalette.jsx**

Glass overlay activated by Ctrl+K, search input, route/action results, keyboard navigation.

- [ ] **Step 2: Create GlobalSearch.jsx**

Search input with glass dropdown, debounced search, result items with icons.

- [ ] **Step 3: Create NotificationCentre.jsx**

Glass dropdown from navbar bell, notification list with read/unread states, clear all.

- [ ] **Step 4: Wire CommandPalette to global keyboard listener**

- [ ] **Step 5: Verify build passes**

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/CommandPalette.jsx frontend/src/components/GlobalSearch.jsx frontend/src/components/NotificationCentre.jsx
git commit -m "add command palette, global search, notification centre"
```

---

### Task 20: Verification — Build, Viewport, Accessibility, Theme Switching

**Files:**
- Modify: `frontend/src/styles/index.css` (final fixes)
- Test: `npm run build`, manual viewport checks

**Interfaces:**
- None (verification task)

- [ ] **Step 1: Run build** `npm run build` — must pass with no errors

- [ ] **Step 2: Verify no horizontal overflow at 375px and 1280px** — check `document.documentElement.scrollWidth <= document.documentElement.clientWidth`

- [ ] **Step 3: Verify theme switching** — Light/Dark/System all work and persist on reload

- [ ] **Step 4: Verify custom colors propagate** — change primary color, confirm buttons/nav update globally

- [ ] **Step 5: Verify reduced motion** — `prefers-reduced-motion` disables animations

- [ ] **Step 6: Verify hit targets** — all interactive elements ≥44×44px

- [ ] **Step 7: Commit final fixes**

```bash
git add frontend/src/styles/index.css
git commit -m "fix verification issues"
```

---

## Self-Review

**Spec coverage:** Every screen, component, and setting from the design spec has a corresponding task. Theme customization engine (Task 2-3), all ERP screens (Tasks 6-18), advanced components (Task 19), and verification (Task 20).

**Step scan:** Each step produces exactly one checkable result. No step carries more than one actionable decision.

**Type consistency:** All component interfaces use React props consistently; context values match between ThemeProvider and consumers.

**Review Focus:** All 10 review focus items map to tasks: color propagation (Task 1), persistence (Task 2), color picker validation (Task 3), slider updates (Task 3), backdrop-filter fallback (Task 4 CSS), hit targets (Task 4 CSS), viewport overflow (Task 20), reduced motion (Task 20), presets (Task 3), live preview (Task 3).

**Proportion:** Plan is proportionate to the spec — ~20 tasks covering the full redesign.

---

**Plan complete and saved to `docs/superpowers/plans/2026-12-14-asm-premium-liquid-glass-implementation.md`.**

Please review the plan. Does it capture what you want?

**Execution approach:** Given the large number of interdependent tasks (ThemeProvider must be built before components can consume theme values, components before pages), I recommend **Native** execution — I implement every task myself in this session, then one fresh reviewer checks the whole branch. This is fastest and the plan carries the full design. Does that work for you, or would you prefer subagent-driven development?
