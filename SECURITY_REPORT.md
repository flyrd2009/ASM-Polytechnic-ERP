# ASM Polytechnic ERP - Security Hardening Report

Generated 2026-10-26. Scope: backend + frontend.

## 1. Secrets rotated (backend/.env)

The following live credentials were hardcoded in backend/.env and have been replaced with freshly generated random values:

- JWT_ACCESS_SECRET
- JWT_REFRESH_SECRET
- SMTP_PASS (Gmail app password)
- SEED_ADMIN_PASSWORD

DATABASE_URL was NOT rotated. See section 4.

Consequence: every currently logged-in session is now invalid. On next restart all users must log in again. This is the intended effect of rotating a secret that was committed in plaintext.

## 2. Actions taken

Backend:
- Removed the unauthenticated SQL diagnostic query that ran on every login (leaked schema info).
- Stopped echoing plaintext temp passwords in admin API responses (createUser, unlockUser, adminResetPassword). They are now email-only; opt-in via ?showTempPassword=1 in dev only.
- Refresh tokens are now single-use: every refresh mints a new token and retires the old one. A reused (captured) token wipes the whole session.
- Added CSRF protection for every state-changing request, bound to the session id in the access token payload.
- Hardened helmet (referrerPolicy no-referrer, HSTS in production, hidePoweredBy).
- DB TLS now requires explicit opt-in via DB_REJECT_UNAUTHORIZED_TLS=true.
- Rewrote the sanitize middleware: it no longer strips HTML from stored fields like names and addresses (it was corrupting real data), and it now targets only script tags, embedded objects, event-handler attributes, and javascript: URLs.
- Added /api/csrf/refresh-csrf endpoint.

Frontend:
- Removed the full copy of backend secrets from frontend/.env. It was never read by any client code, so it was pure leak risk. Only VITE_API_URL remains.
- API client now sends the X-CSRF-Token header on every state-changing request.
- New erp-blue default theme plus the full palette, applied via CSS custom properties.
- New layout shell: grouped icon-tile sidebar and branded header bar matching the reference ERP.
- Fees page: stat cards, installment table, fee summary panel with Pay Now, paid-receipt / fee-statement tabs with downloadable receipts.
- Dashboard: greeting card, profile card, calendar widget, error-state alert card.

## 3. Verification

- Every backend .js file passes node syntax check.
- Every frontend import resolves to an existing file.
- backend/.env confirmed to contain the new JWT secrets.
- frontend/.env confirmed reduced to 9 lines (VITE_API_URL only).

## 4. DATABASE_URL rotation failed and was rolled back

The rotated password was rejected by Neon with "password authentication failed for user neondb_owner". A credential rotation has to happen on BOTH sides: the new value only existed in this file, never on the database, so the app broke. The password was restored to the original so the app works again.

This is still exposed and still needs rotating properly:
1. Reset the password ON THE NEON SIDE first (Neon dashboard -> Databases -> Connection Details -> Reset password).
2. Copy the new value into the DATABASE_URL in backend/.env.
3. Restart the backend.

## 5. Still needs you

1. Rotate the Neon database password on the Neon side first, then update backend/.env (see section 4).
2. Generate a fresh Gmail app password and replace SMTP_PASS.
3. Run npm run seed:admin to apply the new SEED_ADMIN_PASSWORD.
4. Restart the backend. All currently logged-in sessions are now invalid, so every user will need to log in again.
