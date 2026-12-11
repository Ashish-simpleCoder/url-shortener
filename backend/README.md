# Backend URL Shortener

This is the backend service for the URL Shortener application. It provides RESTful endpoints to create short URLs from long URLs and redirect users to the original destination.

## Structure

The project is organized in a domain-driven fashion under `src/resources/`. The `url` resource includes:

-  **`url.controller.ts`**: Handles request orchestration.
-  **`url.route.ts`**: Defines `/api` endpoints (`POST /urls/shorten`, `GET /:short_code`, `GET /urls/:short_code/stats`).
-  **`url.schema.ts`**: Re-exports Zod schemas from `shared` (`urlSchemas.createUrl`, `urlSchemas.getUrl`).
-  **`url.service.ts`**: Manages business logic (e.g., short code generation/retries, custom alias validation).

## API Route Tree

```text
/ (Express App)
├── GET  /health
└── /api
    ├── GET  /:short_code
    └── /urls
        ├── POST /shorten
        └── GET  /:short_code/stats
```

## Commands

-  `pnpm dev`: Runs the application using `nodemon`.
-  `pnpm routes:preview`: Analyzes routes at runtime and serves an interactive realtime preview at `http://localhost:4100`.
-  `pnpm format`: Formats code globally.
