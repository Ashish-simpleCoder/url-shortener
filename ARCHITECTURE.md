# Architecture Overview: URL Shortener

This document outlines the project structure, technology stack, coding standards, and tooling for the URL Shortener application.

## 1. High-Level Architecture

The project is organized into independent `frontend/` and `backend/` folders with a root-level `shared/` package for cross-cutting Zod validation schemas.

```mermaid
graph TD
    Root["Root (package.json: Prettier & concurrently)"]
    Shared["shared/ (Zod urlSchemas)"]
    Frontend["frontend/ (React 19 + Vite 8 + Tailwind CSS 3)"]
    Backend["backend/ (Express 5 + Prisma 7)"]
    DB[("PostgreSQL 16 (Docker)")]

    Root -->|pnpm dev| Frontend
    Root -->|pnpm dev| Backend
    Frontend -->|"file:../shared"| Shared
    Backend -->|"file:../shared"| Shared
    Backend -->|Prisma + pg adapter| DB
```

---

## 2. Repository Structure

```text
1_url_shortner/
├── .nvmrc                          # Node.js version (v24.17.0)
├── .prettierignore                 # Prettier ignore rules
├── package.json                    # Root scripts (dev, build, format, clear) & Prettier config
├── ARCHITECTURE.md                 # Architecture, coding standards & tooling guide
├── shared/                         # Shared validation package (linked via file:../shared)
│   ├── package.json
│   └── url.schema.ts               # Zod schemas (createUrl, getUrl)
├── backend/                        # Express 5 API
│   ├── docker-compose.yml          # PostgreSQL 16 (postgres:16-alpine) container
│   ├── nodemon.json                # Watches src/ and ../shared, executes via tsx
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma           # Prisma schema (Url model -> urls table)
│   │   └── migrations/
│   ├── prisma7.config.ts           # Prisma 7 configuration
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                # App entry, CORS, /api & /health routes, graceful shutdown
│       ├── config/
│       │   └── reservedWords.ts    # Reserved words blocked from custom aliases
│       ├── lib/prisma.ts           # Prisma client instance
│       ├── middlewares/
│       │   ├── error-handler.ts    # AppError class & global errorHandler
│       │   └── validate.ts         # Zod request validation middleware
│       ├── resources/
│       │   ├── analytic/           # Analytics & click-log reporting module
│       │   │   ├── analytic.route.ts
│       │   │   ├── analytic.controller.ts
│       │   │   └── analytic.service.ts
│       │   ├── click/              # Click ingestion & enrichment module
│       │   │   ├── click.service.ts
│       │   │   └── click-enricher.ts
│       │   └── url/                # URL lifecycle & resolution module
│       │       ├── url.route.ts
│       │       ├── url.controller.ts
│       │       ├── url.service.ts
│       │       └── url.schema.ts
│       ├── types/urls.type.ts      # Domain TypeScript types
│       └── utils/index.ts          # Utility helpers
└── frontend/                       # React 19 + Vite 8 SPA
    ├── .oxlintrc.json              # oxlint configuration
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js          # Custom dark theme tokens & animations
    ├── tsconfig.json               # Solution tsconfig (app + node references)
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── vite.config.ts
    └── src/
        ├── main.tsx                # React root entry
        ├── App.tsx                 # Main UI, client-side Zod validation & history
        ├── App.css
        ├── index.css
        └── components/
            └── AmbientBackground.tsx
```

---

## 3. Tech Stack & Tooling

### Runtime & Package Management

-  **Node.js**: `v24.17.0` (specified in `.nvmrc`)
-  **Package Manager**: `pnpm` (`pnpm@10.5.2` at root, `pnpm@10.34.4` in `backend/`)
-  **Parallel Execution**: `concurrently` (`^10.0.7`) runs `dev:backend` and `dev:frontend` together via `pnpm dev`

### `shared` (`shared/`)

-  **Validation**: `zod` (`^4.4.3`)
-  **Linkage**: Referenced by both `frontend` and `backend` as `"shared": "file:../shared"` in `package.json`, ensuring a single source of truth for `urlSchemas` (`createUrl`, `getUrl`, including `customAlias` format and boundary rules).

### `backend` (`backend/`)

-  **Framework**: Express 5 (`^5.2.1`) with `cors` and `dotenv`
-  **Database & ORM**: PostgreSQL 16 (`docker-compose.yml`) with Prisma 7 (`^7.10.1`) and `@prisma/adapter-pg`
-  **Dev & Build**: `nodemon` + `tsx` for hot-reloading (`src/` and `../shared`), `tsc` for TypeScript compilation (`dist/`), `rimraf` for clean builds
-  **API Endpoints**: See [Section 4: API Route Graph & Live Preview](#4-api-route-graph--live-preview)

---

## 4. API Route Graph & Live Preview

### Route Hierarchy Graph

```mermaid
flowchart TD
    App["Express App (backend/src/app.ts)"]

    App --> Health["GET /health<br/>DB check (SELECT 1) -> 200 / 503"]
    App --> Api["/api (analytic.route.ts + url.route.ts)"]

    Api --> UrlsGroup["/urls"]
    Api --> Resolve["GET /:short_code<br/>validate(getUrl, params)<br/>url.controller: resolveAndTrack -> 308 Redirect"]

    UrlsGroup --> Shorten["POST /shorten<br/>validate(createUrl, body)<br/>url.controller: createShortCode -> 201 Created"]
    UrlsGroup --> Deactivate["PATCH /:short_code/deactivate<br/>validate(getUrl, params)<br/>url.controller: deactivateUrl -> 200 OK"]
    UrlsGroup --> Reactivate["PATCH /:short_code/reactivate<br/>validate(getUrl, params)<br/>url.controller: reactivateUrl -> 200 OK"]
    UrlsGroup --> Stats["GET /:short_code/stats<br/>validate(getUrl, params)<br/>analytic.controller: getUrlStats -> 200 OK"]
    UrlsGroup --> Clicks["GET /:short_code/clicks<br/>validate(getUrlClicksParams, params) + validate(getUrlClicksQuery, query)<br/>analytic.controller: getUrlClicks -> 200 OK"]
```

### Route Tree

```text
/ (Express App)
├── GET  /health                              # PostgreSQL connectivity check (200 | 503)
└── /api                                      # analytic.route.ts + url.route.ts
    ├── GET  /:short_code                     # url.route.ts -> resolve & record click (ClickService) -> 308 redirect
    └── /urls
        ├── POST  /shorten                    # url.route.ts -> create short URL (UrlService) -> 201
        ├── PATCH /:short_code/deactivate     # url.route.ts -> deactivate short URL (UrlService) -> 200
        ├── PATCH /:short_code/reactivate     # url.route.ts -> reactivate short URL (UrlService) -> 200
        ├── GET   /:short_code/stats          # analytic.route.ts -> fetch URL stats & analytics (AnalyticsService) -> 200
        └── GET   /:short_code/clicks         # analytic.route.ts -> paginated click logs (AnalyticsService) -> 200
```

### Runtime Route Analyzer & Realtime Web Preview

-  **Runtime Analyzer (`backend/src/utils/route-analyzer.ts`)**: Introspects Express 5's `app.router.stack` at runtime, tracks nested `use()` mount paths, and extracts Zod schema field metadata from `validate()` middleware.
-  **Dev Introspection Endpoints (`backend/src/app.ts`)**: In non-production mode, exposes `GET /api/__routes` (JSON snapshot) and `GET /api/__routes/stream` (SSE stream).
-  **CLI Watch & Preview (`pnpm run routes:preview`)**: Runs `backend/src/scripts/routes-preview.ts`, prints the live ASCII route tree in the terminal, watches `backend/src` & `shared` for changes, and serves a realtime SSE preview at `http://localhost:4100`.
-  **Frontend API Explorer (`frontend/src/components/ApiExplorer.tsx`)**: Interactive `#/routes` view in the web app with collapsible route tree, search/method filter, Zod schema inspector, and a live "Try Endpoint" runner.

### `frontend` (`frontend/`)

-  **Framework**: React 19 (`^19.2.7`) bundled with Vite 8 (`^8.1.0`)
-  **Styling**: Tailwind CSS 3 with custom color tokens (`background`, `accent`, `foreground`), `Poppins`/`Inter` font stack, and custom `float` keyframes
-  **State & Utilities**: `classic-react-hooks` (`useLocalStorage`) and `classic-react-components`
-  **Linter**: `oxlint` (`^1.69.0`) configured in `frontend/.oxlintrc.json` with `react`, `typescript`, and `oxc` plugins

---

## 4. Short Link Generation

Short links are created via `POST /api/urls/shorten`, which validates the request body with `urlSchemas.createUrl` (`shared/url.schema.ts`) and delegates to `UrlService.createShortenUrl` (`backend/src/resources/url/url.service.ts`). Depending on whether `customAlias` is provided, the service routes through either the **Base62 Random Short Code** path or the **Custom Alias** path.

```mermaid
flowchart TD
    Req["POST /api/urls/shorten"] --> Val["Validate body (urlSchemas.createUrl)"]
    Val -->|Invalid| Err400["400 Bad Request"]
    Val -->|Valid| Branch{"customAlias provided?"}

    Branch -->|Yes| Reserved{"In RESERVED_WORDS_CUSTOM_ALIAS?"}
    Reserved -->|Yes| ErrReserved["400 Bad Request (Reserved word)"]
    Reserved -->|No| SaveCustom["prisma.url.create (isCustomAlias: true)"]
    SaveCustom -->|P2002| Err409["409 Conflict (Alias taken)"]
    SaveCustom -->|Success| Res201["201 Created"]

    Branch -->|No| Gen["generateRandomCode(7) via crypto.randomBytes"]
    Gen --> SaveRand["prisma.url.create (isCustomAlias: false)"]
    SaveRand -->|Success| Res201
    SaveRand -->|"P2002 & attempt < 5"| Gen
    SaveRand -->|"P2002 & attempt == 5"| ErrRetry["Error: Max retries (5) exceeded"]
```

### Base62 Short Code Algorithm

-  **Implementation**: `generateRandomCode(length = 7)` in `backend/src/utils/index.ts`
-  **Alphabet**: 62 URL-safe characters (`0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ`)
-  **Generation**: Allocates `length` cryptographically random bytes via `crypto.randomBytes(length)` and maps each byte into the alphabet using `bytes[i] % 62`.
-  **Keyspace**: $62^7 = 3,521,614,606,208$ (~3.52 trillion) possible 7-character codes, keeping collision probability negligible at moderate scale while producing compact, non-sequential identifiers.

### Collision Handling & Persistence

-  **Database Enforcement**: Uniqueness is enforced at the PostgreSQL layer via `@unique` on `Url.shortCode` (`urls.short_code` in `backend/prisma/schema.prisma`).
-  **Bounded Retry Loop**: `UrlService.createShortenUrl` attempts to persist the generated code via `prisma.url.create` (`isCustomAlias: false` by default) up to `MAX_RETRIES = 5` times.
-  **Prisma `P2002` Handling**: If `prisma.url.create` throws `Prisma.PrismaClientKnownRequestError` with code `P2002` (unique constraint violation), the loop generates a new 7-character code and retries. On the 5th consecutive collision, an error is thrown; non-`P2002` errors are re-thrown immediately.

### Custom Alias Path

-  **Format Rules**: Enforced by `urlSchemas.createUrl` in `shared/url.schema.ts` (3–30 characters, `[a-zA-Z0-9_-]`, cannot start or end with `-` or `_`).
-  **Reserved Words**: `UrlService.createWithCustomAlias` performs a case-insensitive lookup against `RESERVED_WORDS_CUSTOM_ALIAS` (`backend/src/config/reservedWords.ts`) to protect system and API routes (`/api`, `/health`, `/admin`, etc.), throwing `AppError(..., 400)` on match.
-  **Persistence & Conflicts**: Persisted directly via `prisma.url.create` with `isCustomAlias: true`. Duplicate `short_code` (`P2002`) throws `AppError(..., 409)` without retrying.

### Design Rationale

-  **Stateless & Non-Sequential**: Generating random Base62 codes with a database unique constraint avoids central auto-increment/sequence bottlenecks, prevents URL enumeration, and supports straightforward horizontal scaling across backend instances.
-  **Known Characteristics**: Reducing `crypto.randomBytes` via `% 62` introduces minor modulo bias (`256 % 62 = 8`), which is acceptable for short URL identifiers that are not used as cryptographic security tokens.

---

## 5. Coding Standards & Compiler Rules

### Formatting (Prettier)

Configured in root `package.json` and enforced via `pnpm run format`:

-  **Indentation**: 3 spaces (`tabWidth: 3`)
-  **Quotes**: Single quotes (`singleQuote: true`, `jsxSingleQuote: true`)
-  **Semicolons**: Disabled (`semi: false`)
-  **Line Width**: `120` characters
-  **Trailing Commas**: `es5`
-  **Arrow Parens**: `always`
-  **Line Endings**: `lf`

### TypeScript Standards

-  **Backend (`backend/tsconfig.json`)**:
   -  `strict: true`, `module: "nodenext"`, `target: "esnext"`
   -  `noUncheckedIndexedAccess: true` and `exactOptionalPropertyTypes: true`
   -  `isolatedModules: true` and `noUncheckedSideEffectImports: true`
-  **Frontend (`frontend/tsconfig.app.json`)**:
   -  `moduleResolution: "bundler"`, `verbatimModuleSyntax: true`, `erasableSyntaxOnly: true`
   -  `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`

### Linting (`frontend/.oxlintrc.json`)

-  `react/rules-of-hooks`: `error`
-  `react/only-export-components`: `warn` (with `allowConstantExport: true`)

### Backend Architectural Conventions

-  **Resource-Based Modules**: Domain logic is grouped under `src/resources/<domain>/` (`*.route.ts`, `*.controller.ts`, `*.service.ts`, `*.schema.ts`).
-  **Request Validation**: Routes use the `validate(schema, target)` middleware (`body` | `params` | `query`) with shared Zod schemas, returning `400` with the first validation issue message on failure.
-  **Error Handling**: Domain/application errors throw `AppError(message, statusCode)`, handled centrally by `errorHandler` in `src/middlewares/error-handler.ts`.
-  **Short Code & Custom Aliases**: Random 7-character codes retry up to `5` times on Prisma unique constraint (`P2002`) collisions. Custom aliases are checked case-insensitively against `RESERVED_WORDS_CUSTOM_ALIAS` (`src/config/reservedWords.ts`, returning `400`), persisted with `isCustomAlias: true` on the `Url` model, and return `409` on duplicate conflicts.
-  **Security & Resilience**: JSON payload limit (`10kb`), explicit CORS origin (`http://localhost:5173`), and graceful `SIGTERM`/`SIGINT` server and Prisma shutdown.

---

## 6. Development Workflow

### Root Commands

-  `pnpm dev`: Starts both backend and frontend dev servers in parallel via `concurrently`
-  `pnpm run dev:backend`: Starts Docker PostgreSQL (`docker compose up -d`) and `nodemon`
-  `pnpm run dev:frontend`: Starts Vite dev server
-  `pnpm start`: Starts both backend and frontend production builds in parallel via `concurrently`
-  `pnpm run start:backend`: Starts the backend production build (`node dist/index.js`)
-  `pnpm run start:frontend`: Serves the frontend production build (`vite preview --port 5173`)
-  `pnpm run build`: Builds `backend` (`rimraf dist && prisma generate && tsc`) then `frontend` (`tsc -b && vite build`)
-  `pnpm run routes:preview`: Analyzes Express routes at runtime, prints the route tree, and starts the realtime web preview (`http://localhost:4100`)
-  `pnpm run format`: Formats the repository with Prettier
-  `pnpm run clear`: Removes `frontend/dist` and `backend/dist`

### Package-Specific Commands

-  **Backend**: `pnpm --dir backend prisma:generate`, `pnpm --dir backend prisma:migrate`, `pnpm --dir backend prisma:studio`, `pnpm --dir backend start`
-  **Frontend**: `pnpm --dir frontend lint`, `pnpm --dir frontend preview`, `pnpm --dir frontend start`
