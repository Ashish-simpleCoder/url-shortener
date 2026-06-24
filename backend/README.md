# Backend URL Shortener

This is the backend service for the URL Shortener application. It provides RESTful endpoints to create short URLs from long URLs and redirect users to the original destination.

## Structure

The project is organized in a domain-driven fashion under `src/resources/`. The `url` resource includes:

-  **`url.controller.ts`**: Handles request orchestration.
-  **`url.route.ts`**: Defines endpoints (`POST /url/shorten`, `GET /url/shorten/:short_code`).
-  **`url.schema.ts`**: Uses Zod to validate input data (long URL format and short code length).
-  **`url.service.ts`**: Manages business logic (e.g., short code generation/retries).
-  **`url.repository.ts`**: Handles database interactions (using `pg` pool).

## Key Technical Details

-  **Validation**: Centralized `validate` middleware standardizes `400 Bad Request` responses for invalid inputs using Zod.
-  **Database**: Connects to the database pool as configured in `configs/db.ts`.

## Commands

-  `pnpm dev`: Runs the application using `nodemon`.
-  `pnpm format`: Formats code globally.
