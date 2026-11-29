# มุมเล็กๆของ RY · RY's Little Corner

A standalone, static website for a personal timer and creative prompt generator.

## Features
- Custom countdown timer and configurable Pomodoro cycles.
- Drawing prompts: people, animals, objects, places, media, techniques and practice challenges.
- Writing prompt generator: genre, theme, ending, mood & tone, and key event. Each prompt bank has 20+ choices.
- Chinese / English language-of-the-day picker with small practice missions.
- Recent prompt history and Pomodoro preferences saved in this browser with localStorage.
- Responsive cozy visual theme; no account, server, API key, or Workspace dependency.

## Run locally
Open `index.html` in a modern browser. For a local server, run `python -m http.server 8000` from this directory and visit `http://localhost:8000`.

## Publish as a standalone site
This folder is intentionally self-contained. It can be deployed as the document root on any static hosting provider (GitHub Pages, Cloudflare Pages, Netlify, etc.). It does not import or depend on the parent Workspace application.

## Data & privacy
Timer settings and prompt history are stored in the browser's localStorage on the device being used. No data is sent to a server. Google Fonts are loaded from Google Fonts when an internet connection is available; system fallbacks are included.
