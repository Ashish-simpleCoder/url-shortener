# Architecture Overview: URL Shortener

This architectural document outlines the structure, technology stack, and design patterns of the URL Shortener project, which has been refactored into a scalable monorepo using **Turborepo** and **pnpm workspaces**.

## 1. High-Level Architecture

The project employs a workspace-based monorepo architecture, ensuring shared code integrity between the client and the server.

```mermaid
graph TD
    %% Define workspaces
    Frontend[@repo/frontend]
    Backend[@repo/backend]
    Shared[@repo/shared]

    %% Dependencies
    Frontend -->|Imports Zod Schemas| Shared
    Backend -->|Imports Zod Schemas| Shared

    %% Build/Orchestration
    Turbo[Turborepo] --> Frontend
    Turbo --> Backend
    Turbo --> Shared
```

## 2. Repository Structure

```text
1_url_shortner/
├── turbo.json              # Turborepo task orchestration
├── pnpm-workspace.yaml     # Monorepo workspace definition
├── package.json            # Root configuration
├── ARCHITECTURE.md         # This file
├── packages/
│   └── shared/             # Shared logic (Zod schemas)
├── backend/                # Express API (Domain-Driven Design)
└── frontend/               # React Application (Vite + Tailwind)
```

## 3. Component Details

### `@repo/shared`

Acts as the single source of truth for data integrity.

-  **Purpose**: Contains cross-cutting concerns that need to be synchronized between client and server.
-  **Key Files**:
   -  `src/url.schema.ts`: Defines `urlSchemas` (e.g., `createUrl`, `getUrl`) using **Zod**. This ensures that the URL format validation logic is identical in both the frontend and the backend.

### `@repo/backend`

Built with Express using a Domain-Driven Design (DDD) approach.

-  **Pattern**: Uses `src/resources/` to encapsulate domain-specific logic.
-  **Structure per Domain (e.g., `url`)**:
   -  `url.controller.ts`: Handles request/response orchestration.
   -  `url.repository.ts`: Handles database interaction/persistence.
   -  `url.service.ts`: Contains core business logic.
   -  `url.route.ts`: Defines API endpoints and integrates validation middleware.
   -  `url.schema.ts`: Imports and exports the shared Zod schema from `@repo/shared`.

### `@repo/frontend`

A React application bootstrapped with **Vite** and styled with **Tailwind CSS**.

-  **State Management**: Utilizes `classic-react-hooks` for local state and `localStorage` persistence of conversion history.
-  **Validation**: Integrates the shared Zod schemas in `src/App.tsx` via `urlSchemas.createUrl.safeParse()` to provide immediate user feedback and prevent unnecessary API requests.

## 4. Data Flow & Validation

The application ensures strict data validation across its lifecycle:

1. **User Input**: User submits a long URL in the frontend form.
2. **Client-Side Validation**: `frontend/src/App.tsx` invokes `urlSchemas.createUrl.safeParse()`.
   -  If invalid: Error is displayed immediately.
   -  If valid: The request proceeds.
3. **Network Request**: Request sent to the backend.
4. **Server-Side Validation**: `backend/src/middlewares/validate.ts` utilizes the _same_ Zod schema from `@repo/shared` to enforce validation again, ensuring the API cannot be bypassed.
5. **Business Logic**: If valid, the request is passed to the Domain Controller/Service layer for processing.

## 5. Development Workflow

The project is managed by **Turborepo**, simplifying local development and CI/CD tasks.

-  **Commands (executed from root)**:
   -  `pnpm dev`: Starts both the backend and frontend simultaneously via Turbo.
   -  `pnpm build`: Executes the build pipeline (Typecheck -> Compile) across all workspaces.
