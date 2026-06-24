# Frontend URL Shortener

This is the frontend application for the URL Shortener project, built with React, TypeScript, and Vite.

## Functionality

-  **URL Shortening**: Users can input long URLs via a form, which are sent to the backend API (`POST /url/shorten`).
-  **History Tracking**: Recent conversions are stored locally in the browser's `localStorage` using `classic-react-hooks`.
-  **UI/UX**: Features a modern, responsive design using Tailwind CSS with a smooth ambient background effect.

## Key Technical Details

-  **API Interaction**: Uses `fetch` to communicate with the backend. The API base URL is retrieved from `VITE_API_BASE_URL`.
-  **State Management**: React `useState` and `useLocalStorage` are used to manage the conversion history state.
-  **Form Handling**: Simple form submission with validation and error state handling.

## Commands

-  `pnpm dev`: Starts the Vite development server.
-  `pnpm build`: Builds the application for production.
-  `pnpm format`: Runs the global formatter (if configured at the root).
