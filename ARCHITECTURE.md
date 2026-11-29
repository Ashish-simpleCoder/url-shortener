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
│       ├── lib/prisma.ts           # Prisma client instance
│       ├── middlewares/
│       │   ├── error-handler.ts    # AppError class & global errorHandler
│       │   └── validate.ts         # Zod request validation middleware
│       ├── resources/url/          # URL domain module
│       │   ├── url.route.ts        # Express router
│       │   ├── url.controller.ts   # Request/response handling
│       │   ├── url.service.ts      # Business logic
│       │   └── url.schema.ts       # Re-exports urlSchemas from shared
│       ├── store/prismaStore.ts    # Data persistence layer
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
-  **Linkage**: Referenced by both `frontend` and `backend` as `"shared": "file:../shared"` in `package.json`, ensuring a single source of truth for `urlSchemas` (`createUrl`, `getUrl`).

### `backend` (`backend/`)

-  **Framework**: Express 5 (`^5.2.1`) with `cors` and `dotenv`
-  **Database & ORM**: PostgreSQL 16 (`docker-compose.yml`) with Prisma 7 (`^7.10.1`) and `@prisma/adapter-pg`
-  **Dev & Build**: `nodemon` + `tsx` for hot-reloading (`src/` and `../shared`), `tsc` for TypeScript compilation (`dist/`), `rimraf` for clean builds
-  **API Endpoints**:
   -  `POST /api/urls/shorten`: Validates body with `urlSchemas.createUrl` and creates a short URL
   -  `GET /api/:short_code`: Validates params with `urlSchemas.getUrl`, tracks click, and redirects
   -  `GET /api/urls/:short_code/stats`: Validates params with `urlSchemas.getUrl` and returns URL stats
   -  `GET /health`: Verifies API and PostgreSQL connectivity (`SELECT 1`)

### `frontend` (`frontend/`)

-  **Framework**: React 19 (`^19.2.7`) bundled with Vite 8 (`^8.1.0`)
-  **Styling**: Tailwind CSS 3 with custom color tokens (`background`, `accent`, `foreground`), `Poppins`/`Inter` font stack, and custom `float` keyframes
-  **State & Utilities**: `classic-react-hooks` (`useLocalStorage`) and `classic-react-components`
-  **Linter**: `oxlint` (`^1.69.0`) configured in `frontend/.oxlintrc.json` with `react`, `typescript`, and `oxc` plugins

---

## 4. Coding Standards & Compiler Rules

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
-  **Security & Resilience**: JSON payload limit (`10kb`), explicit CORS origin (`http://localhost:5173`), and graceful `SIGTERM`/`SIGINT` server and Prisma shutdown.

---

## 5. Development Workflow

### Root Commands

-  `pnpm dev`: Starts both backend and frontend dev servers in parallel via `concurrently`
-  `pnpm run dev:backend`: Starts Docker PostgreSQL (`docker compose up -d`) and `nodemon`
-  `pnpm run dev:frontend`: Starts Vite dev server
-  `pnpm run build`: Builds `backend` (`rimraf dist && prisma generate && tsc`) then `frontend` (`tsc -b && vite build`)
-  `pnpm run format`: Formats the repository with Prettier
-  `pnpm run clear`: Removes `frontend/dist` and `backend/dist`

### Package-Specific Commands

-  **Backend**: `pnpm --dir backend prisma:generate`, `pnpm --dir backend prisma:migrate`, `pnpm --dir backend prisma:studio`, `pnpm --dir backend start`
-  **Frontend**: `pnpm --dir frontend lint`, `pnpm --dir frontend preview`
