# SkillTrack — Course & Skills Matrix Tracker

A full-stack learning and team-competency tracker built with **Angular 22 (SSR + SCSS)** and **Express 5 + SQLite**.

## Tech Stack & Why

| Layer                     | Choice                                              | Why                                                                                                                  |
| :------------------------ | :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| **Frontend Framework**    | **Angular 22** (Standalone + Signals + OnPush)      | Built-in reactivity with Signals and standalone components without NgRx boilerplate, plus `@if`/`@for` and `@defer`. |
| **Styling**               | **SCSS + CSS Custom Properties**                    | Component-scoped styles with shared utility classes and `[data-theme='dark']` switching via CSS variables.           |
| **Language**              | **TypeScript (`strict: true`)**                     | Catches nullability and type mismatches at compile time across both client and server.                               |
| **Backend & Persistence** | **Express 5 + Node `node:sqlite`**                  | Runs inside the Angular SSR server with no external DB setup, giving real SQLite persistence and cookie sessions.    |
| **Testing & Tooling**     | **Vitest, ESLint, Prettier, Husky (`lint-staged`)** | Fast JSDOM unit tests, Angular template checks, and automatic formatting/linting on commit.                          |

---

## Functionalities

- **Authentication & Role-Based Access (`member` vs `manager`)**
  - Server-rendered `/login` page with Reactive Forms validation and one-click demo account quick-fill.
  - `HttpOnly; SameSite=Lax` cookie sessions (24h TTL, server-side logout revocation, sliding-window login rate limiting) restored on startup via `provideAppInitializer`.
  - Route guards (`authGuard`, `roleGuard(['manager'])`) paired with backend `requireAuth` (`401`) and `requireManager` (`403`) middleware.
- **My Learning (`/my-learning`)**
  - Track assigned and self-study courses, check off chapters (`0–100%` progress derived from durations or chapter count), filter by status, and search with debounced input.
  - Create self-study courses with dynamic chapter rows, skill tags, and local-date validation.
- **Team Overview (`/team`, Manager Only)**
  - Inspect each team member's courses and completed-course counts, filter by status or member search, and assign new courses from the catalog or from scratch.
- **Skills Matrix (`/skills-matrix`)**
  - Managers view the full team matrix with role-fit scoring, per-skill column sorting, and category/member filters; members view and update their own skill levels (`0–10`).
  - Toggle between **Badge View** and **Heatmap View** with color-blind-safe presets (Deuteranopia/Protanopia, Tritanopia), custom low/high color pickers, a `0–100%` gradient midpoint slider, and saved custom presets.
- **Skills & Tags Catalog (`/manage-skills`, Manager Only)**
  - Create, edit, and delete skills and category tags (tag/skill removals cascade via SQLite foreign keys).
- **Course Catalog (`/manage-courses`, Manager Only)**
  - Create, edit, and delete reusable course templates with pre-filled chapters and skill tags.
- **UI Utilities**
  - Persistent Light/Dark theme toggle (with pre-paint inline script to prevent theme flash) and toast notifications (`NotificationService`) for API errors and confirmations.

---

## Quick Start & Demo Accounts

### Commands

```bash
npm install                        # Install dependencies and set up Husky git hooks
npm start                          # Run Angular dev + SSR server (http://localhost:4200)
npm test -- --watch=false          # Run Vitest unit tests (31 files, 147 tests)
npm run lint                       # Run ESLint + Angular template checks
npm run format                     # Format src/**/*.{ts,html,scss} with Prettier
npm run format:check               # Verify Prettier formatting
npm run build                      # Production SSR + browser build
npm run serve:ssr:course-tracker   # Run built Express + SSR server (http://localhost:4000)
```

### Demo Accounts

- **Manager:** `alex.manager@company.dev`
- **Member:** `samira@company.dev`

---

## What Was Done (by Learning Chapter)

| Chapter                               | Implementation in This Project                                                                                                                                                                                                                                                            |
| :------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **JavaScript**                        | Strict equality (`===`), nullish coalescing (`??`), immutable array/set updates (`.map`/`.filter`/`.reduce`/spread), `try/catch` guards around `localStorage`, and local calendar date formatting.                                                                                        |
| **TypeScript**                        | `"strict": true`, `noImplicitOverride`, `noImplicitReturns`, zero `any` types, typed domain models (`src/app/core/models/`), and explicit narrowing (`requireUser(req)`, `@if (...; as ...)`).                                                                                            |
| **CSS & SCSS**                        | Global `box-sizing: border-box`, CSS custom properties with `[data-theme='dark']`, Flexbox/Grid layouts, `100dvh` matrix viewport with `@media` mobile/short-screen fallback, and shared `.btn-*` / `.outlined-gradient-text` utilities.                                                  |
| **HTTP, DOM & Rendering**             | `HttpClient` with `httpErrorInterceptor` (`15s` timeout, `GET` exponential-backoff `retry`, `ApiError` mapping) and `authInterceptor` (`withCredentials`), `NotificationService` toasts, SSR-safe `isPlatformBrowser` / `DOCUMENT` guards, and interpolation-based XSS protection.        |
| **Angular**                           | Standalone components split into `.ts`/`.html`/`.scss` (with tiny UI atoms single-file), `@if`/`@for` (`track`), `input()`/`output()`, `inject()`, `OnPush` change detection, Reactive Forms + custom `futureOrTodayDateValidator`, lazy routes, and 31 Vitest + `TestBed` specs.         |
| **RxJS**                              | `toSignal()` + `debounceTime(200)` + `distinctUntilChanged()` for search, `forkJoin` for parallel page loads, `concatMap` + inner `catchError` queues on rapid chapter/skill edits (preventing lost updates), `takeUntilDestroyed()`, and zero nested `.subscribe()` calls.               |
| **State Management (Flux & Signals)** | Signal-based stores (`AuthService`, `CourseService`, `SkillsService`, `TeamService`) with `.reset()` on logout; `SkillsService` and `AuthService` expose `.asReadonly()` views over private signals.                                                                                      |
| **Tooling**                           | `@angular/build:application` (Vite + esbuild), `package-lock.json`, ESLint flat config (`eslint.config.js`) + `eslint-config-prettier`, Prettier (`.prettierrc`), `husky` + `lint-staged` pre-commit hook, and Vitest.                                                                    |
| **Authentication & Security**         | `scrypt` password hashing with `timingSafeEqual`, `HttpOnly; SameSite=Lax` session cookies (24h TTL + `/api/auth/logout` revocation), login rate limiting (`429` + `Retry-After`), `requireAuth` (`401`) / `requireManager` (`403`), security headers + CSP, and `100kb` JSON body limit. |
| **Accessibility**                     | Color-blind-safe heatmap palettes (Deuteranopia/Protanopia & Tritanopia presets, custom colors, midpoint), semantic HTML, `templateAccessibility`, `:focus-visible`, and `aria-invalid`/`aria-describedby` (full screen-reader coverage intentionally kept minimal).                      |
| **Rendering Modes (SSR / CSR)**       | Hybrid `ServerRoute[]` in `src/app/app.routes.server.ts` (`/login` with `RenderMode.Server`, `**` with `RenderMode.Client`), `provideClientHydration()`, and `@defer` on the Skills Matrix table.                                                                                         |
| **REST & API Design**                 | Level 2 REST endpoints under `/api/*` (`GET`, `POST`, `PATCH`, `DELETE`), server-derived course progress & `dueDate` validation, normalized SQLite join tables (`ON DELETE CASCADE`), and **RFC 9457 `ProblemDetail`** (`application/problem+json`) error payloads.                       |

---

## Future Possible Improvements

- **Product Features**
  - **Team Assembler:** Suggest best-fit project teams by balancing skill profiles and factoring in member availability/calendar allocations.
  - **Skill Level Spotlight:** Clicking a level in the heatmap legend highlights matching cells and dims all others.
  - **User & Org Management:** Account creation/deletion, organization tree overview, and per-role/per-manager visibility rules controlling who can see whom across overviews.
  - **Completion Alerts:** Automatic notifications to superiors when a team member finishes a course they had an alert assigned to.
  - **External Platform Integrations:** Sync courses and completions from external learning platforms (such as Udemy).
- **Technical & UX Polish**
  - **Full Accessibility Pass:** Visible keyboard focus ring on Badge View `<select>` overlays, `aria-describedby` cleanup when login fields are valid, and dark-mode adaptive tier/status badge colors.
  - **Backend Hardening & Tests:** Async `crypto.scrypt` on login, stricter payload/FK validation (`PATCH /api/skills` integer check, `DELETE /api/tags/:name` 404 handling, `400` on malformed JSON), and integration tests for `src/server/**`.
  - **Routing & State Consistency:** Add a `guestGuard` on `/login`, wrap `CourseService` / `TeamService` signals with `.asReadonly()`, and memoize matrix lookups if team size grows significantly.
  - **Optional Modernization:** Angular Signal Forms (`form()` + `[formField]`) or an `openapi.yaml` contract if ever splitting the API into a standalone backend.
