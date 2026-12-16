# Frontend

React 19 + Vite + Tailwind CSS 4, shipped as an installable PWA.
Source code is in `frontend/`.

## Development commands

```bash
npm run dev:web       # http://localhost:5173, proxies /api to backend on port 3001
npm run build:web     # Type-check and production build into frontend/dist
npm run preview:web   # Serve production build on http://localhost:4173
```

Start the API in another terminal:

```bash
npm run dev:api
```

The service worker is only active in the production build. Test installability
and offline behaviour using `build:web` followed by `preview:web`.

## Structure

```text
frontend/
├── public/
│   ├── favicon/
│   └── generated icons/
├── scripts/
│   └── makeIcons.ts       # Generates PNG icons
└── src/
    ├── i18n/
    │   ├── i18next setup
    │   ├── language list
    │   └── locales/
    │       ├── en.json
    │       ├── kn.json
    │       └── hi.json
    ├── components/
    │   ├── LanguageSwitcher
    │   └── ApiStatus
    ├── App.tsx             # Home screen
    ├── main.tsx            # Entry point, fonts, service worker
    └── index.css           # Global styles
```

Generate icons with:

```bash
npm run icons -w frontend
```

## Languages

English, Kannada and Hindi are supported.

The selected language is determined in this order:

1. Previously saved user preference.
2. First supported browser language.
3. English as the default.

The selected language is stored in the browser using
`kagaz.language` and applied to the HTML `lang` attribute.

A test ensures that all three translation files contain exactly
the same keys.

Kannada and Devanagari fonts are bundled so that text renders
correctly offline.

Messages are reviewed by a native speaker before release (Day 20).

## PWA and privacy

- The manifest and icons make the app installable.
- Icons are generated rather than hand-drawn.
- The service worker caches the app shell only.
- Requests to `/api` are never cached because responses may contain
  sensitive family information.
- The selected language is stored on the device.
- The family profile is held in memory and, from Day 19,
  stored in IndexedDB locally on the device only.

## Styling

The frontend uses Tailwind CSS utility classes.

Design requirements:

- Base text size: 18px.
- Minimum touch target size: 48px.
- Visible keyboard focus outlines.
- Brand colour defined using `--color-brand` in `src/index.css`.

## Install screenshots

Chrome shows its richer install dialog only when the manifest lists at least one `wide` and one
`narrow` screenshot. They are generated from the running app, so they never need manual capture:

```bash
npm run screenshots
```

This starts the dev server, opens it in Playwright's Chromium at 1280x720 and 540x960, answers
the health check itself (no backend needed) and writes `frontend/public/screenshots/wide.png` and
`narrow.png`. Run it again whenever the home screen changes noticeably, and commit the images.
The first run needs the browser once: `npm exec -w frontend -- playwright install chromium`.

Screenshots are excluded from the service worker cache, because only the install dialog reads them.
