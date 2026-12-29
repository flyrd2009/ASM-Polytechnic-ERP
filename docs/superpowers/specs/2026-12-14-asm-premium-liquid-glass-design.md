# ASM Polytechnic ERP — Premium Liquid Glass Design

**Subject**: Engineering polytechnic ERP — academic operations (attendance, grades, fees, scheduling, communication)  
**Audience**: Students, faculty, administrators, parents  
**Style**: Premium Liquid Glass / Glassmorphism  
**Light mode**: Creamy Ivory (#F5F1EA)  
**Dark mode**: Midnight Obsidian (#111116)  
**Primary accent**: Soft Lavender (#8272CE)  
**Secondary accent**: Champagne Gold (#C7A979)  
**Typography**: Inter  
**Icons**: Lucide  

## Design Identity: ASM Premium Liquid Glass

Surfaces are multi-layer translucent glass with subtle illuminated edges and diffused ambient shadows. Navigation is a floating glass sidebar. Cards are frosted glass. Borders are subtle illuminated edges. Animation is smooth and subtle.

## Color Tokens

### Light Mode
| Token | Value | Use |
|-------|-------|-----|
| `--bg-primary` | #F5F1EA | Page background (Creamy Ivory) |
| `--bg-surface` | #FFFFFF | Card / panel surface |
| `--bg-glass` | rgba(255,255,255,0.58) | Glass surfaces |
| `--accent-primary` | #8272CE | Soft Lavender — primary actions |
| `--accent-secondary` | #B9A9E8 | Secondary accent |
| `--accent-gold` | #C7A979 | Champagne Gold — highlights |
| `--text-primary` | #292735 | Headings, body |
| `--text-secondary` | #777481 | Muted text |
| `--border-primary` | rgba(255,255,255,0.8) | Glass borders |

### Dark Mode
| Token | Value | Use |
|-------|-------|-----|
| `--bg-primary` | #111116 | Page background (Midnight Obsidian) |
| `--bg-surface` | #1A1922 | Card / panel surface |
| `--bg-glass` | rgba(35,32,46,0.68) | Glass surfaces |
| `--accent-primary` | #A99AF0 | Soft Lavender — primary actions |
| `--accent-secondary` | #C5B7F5 | Secondary accent |
| `--accent-gold` | #D4B783 | Champagne Gold — highlights |
| `--text-primary` | #F4F1FA | Headings, body |
| `--text-secondary` | #AAA5B7 | Muted text |
| `--border-primary` | rgba(255,255,255,0.10) | Glass borders |

Dark mode is not an inversion — it has its own lighting, transparency, and contrast.

## Theme Modes
1. **Light** — Creamy Ivory
2. **Dark** — Midnight Obsidian
3. **System** — follows OS/browser preference

All stored in CSS custom properties. Changing one color updates buttons, nav, charts, borders everywhere.

## Theme Customization Settings
- Appearance: Light / Dark / System
- Primary colour picker
- Secondary colour picker
- Accent colour picker
- Background colour picker
- Surface colour picker
- Sidebar colour picker
- Text colour picker
- Glass transparency (slider)
- Background blur (slider)
- Border intensity (slider)
- Corner radius (slider)
- Live theme preview
- Ready-made colour presets
- Custom HEX input
- Reset to default
- Save preferences
- Per-user theme persistence (localStorage)

## Preset Themes
1. Cream Lavender Glass
2. Champagne Glass
3. Pearl White Glass
4. Rose Quartz Glass
5. Arctic Blue Glass
6. Emerald Glass
7. Midnight Obsidian
8. Midnight Purple
9. Graphite Glass
10. Custom Theme

## Screens
Auth: Login, Forgot Username, Forgot Password, OTP  
Dashboards: Super Admin, Principal, HOD  
Admissions: Enquiries, Applications, Registration  
Students: Directory, Profiles, Documents  
Employees: Teachers, Staff, Profiles  
Academics: Departments, Courses, Subjects  
Attendance: Student, Teacher, Reports  
Examinations: Schedule, Marks, Results  
Finance: Fees, Payments, Expenses  
Library: Books, Issue, Return  
Communication: Notices, Messages, Notifications  
Reports: Academic, Financial, Institutional  
Administration: Users, Roles, Permissions  
Settings: General, Themes, Security, Preferences

## Advanced Glass Components
- Floating translucent sidebar
- Glass navigation bar
- Frosted dashboard cards
- Premium dropdown menus
- Glass modal dialogs
- Animated notification centre
- Command palette (Ctrl + K)
- Global search
- Interactive charts
- Premium data tables
- Multi-level navigation
- Contextual action menus
- Customizable dashboard widgets

## Technical Constraints
- React 18 + Vite 5 + Tailwind CSS
- CSS variables, not image assets, for glass effects
- No unnecessary animation libraries
- Lazy-load ERP modules
- Accessibility: sufficient contrast, keyboard navigation
- Fallbacks for browsers without backdrop-filter
- WCAG AA hit targets (44×44px)
- viewport compliance: no horizontal overflow at 375px / 1280px
- Preserve existing auth, protected routes, API integrations

## Anti-Patterns to Avoid
- Glass on glass on glass (muddy, illegible)
- ALL CAPS labels
- Emoji as icons
- Centered layouts (keep left-aligned optical bench style)
- Gradient washes as decoration
- Soft shadows everywhere (rgba(0,0,0,0.1))
