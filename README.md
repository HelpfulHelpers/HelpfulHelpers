# HappyHelpers

A browser-based assignment tracker for work and school, with a calendar for appointments and everyday planning.

## Run locally

From this folder, start the included server:

```bash
npm start
```

Then open `http://localhost:4173`.

The app stores calendars, events, tasks, messages, accounts, and settings in browser local storage.

## Send emails with Resend

Create a `.env` file in the project root:

```dotenv
RESEND_API_KEY=re_...
RESEND_FROM=HappyHelpers <hello@your-verified-domain.com>
```

Then start the app with `npm start`. Environment variables also work and override `.env` values.

`RESEND_API_KEY` is required. `RESEND_FROM` must use a sender address or domain verified in Resend. The
server never exposes the API key to the browser. `.env` is ignored by Git.