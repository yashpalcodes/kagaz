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

## Intake wizard

One question per screen. The screens are: state, question (repeated), review.
frontend/src/
api/ types and a small fetch client for /states, /profile-fields, /eligibility
wizard/
flow.ts all question logic as pure functions (no React, no network)
useWizard.ts state, API calls and which screen to show
number.ts reading a typed number (commas allowed, min, max, whole numbers)
text.ts picking text in the chosen language, formatting answers
components/ StateStep, QuestionStep, ReviewStep, Progress, Wizard

### How the questions are chosen

After every answer the app sends the answers so far to `POST /eligibility` and asks the first
field from `nextQuestions` that has not been answered or skipped. That list is ranked by how many
schemes a field can still settle, and fields that no remaining scheme needs are left out. A male
applicant is never asked about pregnancy, for example. The progress text is therefore "about N":
the total shrinks as schemes are settled.

### Back, Skip and Change

- **Skip** leaves the field unanswered and does not ask it again. The schemes that need it show up
  later as "may apply", never as "not eligible".
- **Back** undoes the last question and shows it again with its old answer selected. From the first
  question it returns to the state screen.
- **Change** on the review screen asks one question again and keeps everything else. Back cancels it.

### Text and accessibility

Question text, hints, answer labels and state names come from the API (the `data/` files), in the
chosen language with English as the fallback. Interface text (buttons, errors) is in
`i18n/locales`. Focus moves to the heading of every new screen, choices are real buttons with
`aria-pressed`, number errors are announced with `role="alert"` and linked to the input, and the
progress bar has a text value.

Answers are kept in memory only. They are cleared when the page is closed. Saving them on
the device comes with the checklist work.

## Results page

Shown after the review, from "See my schemes". Three groups:

- **You qualify for**: a card per scheme with its summary, benefit, a note (`caveat`), links to the
  official source and the apply page, the date the rule was last checked, and a "Why you qualify"
  section.
- **May apply**: schemes that still need answers. Each card lists the questions that are missing, and
  "Answer these questions" reopens the skipped ones so they are asked again.
- **Do not qualify**: collapsed, one entry per scheme with "Why not".

### Where the text comes from

- Name, summary, benefit and note come from `GET /schemes` (the `scheme_text` data files), in the
  chosen language with English as the fallback. If that request fails the page still works, using
  scheme names from the eligibility response and without the extra details.
- Reasons arrive as data (`{ field, op, expected, actual }`). The app renders each one as
  "Your answer: 66 years · Needed: at least 60 years", using the translated question and answer
  labels, so no English sentence is shown in Kannada or Hindi. The operator wording is in
  `i18n/locales` under `results.ops`.
- Dates show Latin digits in every language, for example `28 Nov 2026`.

### Files

components/ResultsStep.tsx page and groups
components/SchemeCard.tsx one scheme
components/ReasonList.tsx the conditions behind a result
wizard/reasons.ts wording of a requirement
wizard/schemeText.ts text in the chosen language, date format

## Action plan

"See documents to collect" on the results page opens the plan, built by `POST /plan` from the same
answers.

- Documents are in **groups**. Group 1 can be started now, and later groups wait for earlier ones.
  Documents in the same group can be pursued at the same time.
- Each document shows what it is, which schemes need it, who issues it, the documents to get first,
  how long it stays valid (when known), a link to the office or portal, and a note when its details
  are not verified yet.
- **I already have this** sends the document in `owned`, and the plan is rebuilt without it and
  without what only it required. Owned documents move to "Documents you already have" and can be
  unchecked. The previous plan stays visible while the new one loads.
- **Also include documents for the schemes that may apply** sends `includePossible`.
- Two planned schemes that cannot be combined show a warning with their names.

Names, descriptions and issuers come from `GET /documents` in the chosen language, with English as
the fallback. The warnings from the API are not shown, because they are English. The app builds
them from structured data instead.

Files: `components/PlanStep.tsx`, `wizard/planView.ts` (grouping), `wizard/documentText.ts`.
Which documents the family holds is kept in memory for now. Saving it on the device comes next.

## Saved data and sharing

### What is saved on the device

After a state is chosen, the app saves one record in IndexedDB (database `kagaz`, store `kv`, key
`session`): the state, the answers, the skipped questions, the documents marked "I already had this
before", the documents ticked as collected, the "include schemes that may apply" choice and the
screen that was open. The language choice is kept separately in localStorage.

- On the home screen a saved check offers **Continue where I left off**, which returns to the same
  screen, and **Start a new check**.
- A saved record is validated every time it is loaded. Unknown questions, out-of-range values,
  removed documents and a state that no longer exists are dropped, so changed data never breaks a
  returning user. A corrupted record is ignored.
- **Delete my saved data** (home screen and inside the check) asks once, then clears everything,
  including the ticks of a shared list. The **Home** button leaves the data in place.
- When the browser cannot keep data (some private modes), nothing is saved, no saving notice or
  delete button is shown, and the app works as before.
- The service never stores answers. They are sent to it only to compute a result, and it does not log them.

### Two kinds of tick

- **I have collected this** tracks progress. It never changes the plan. When every document a step
  waits for is collected, the step shows "You have what you need. You can start this now."
- **I already had this before** removes the document and rebuilds the plan, since its prerequisites
  are no longer needed. It can be undone from "Documents you already have".

### Share link

https://<app>/#share=1&state=KA&docs=aadhaar.1,ration_card.2&lang=kn

The link holds only the state, each document with its group number, and the sender's language. It
holds no answers and no scheme names. It is in the `#` fragment, which browsers never send to a
server. Opening it shows a read-only checklist with the same cards (without "needed for" and
without "I already had this before"), in the sender's language, and the receiver's ticks are saved
on their device. A link is rejected as invalid if anything in it is unexpected: a bad state or
document id, an unknown group, a repeated document, more than 30 documents, or no known document.

The Share button uses the phone's share sheet when it exists. Copy link works everywhere, and the
link is always shown in a field so it can be copied by hand.

### Files

storage/store.ts IndexedDB key-value store, with memory and no-op versions
storage/session.ts saved record: shape check, restore against current questions
share/link.ts build and read the share link
share/progress.ts ticks saved for a shared list
components/ ShareBox, ForgetButton, DocumentCard, SharedPlanView
