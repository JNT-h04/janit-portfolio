# JANIT://SYS portfolio

My portfolio site. Each project has its own page covering the problem it solves, how it works and what it
scored, with a link to its code on GitHub. Every number on the site comes from that project's own repository.

The site is fully static. There is no server behind it, so it costs nothing to host and cannot go down.

**Live site:** https://jnt-h04.github.io/janit-portfolio/

## Projects

| Codename | Project | Repository |
| --- | --- | --- |
| ECHO | Meeting minutes on open models, with every name and decision checked against the transcript | [ai-meeting-assistant](https://github.com/JNT-h04/ai-meeting-assistant) |
| SENTINEL | Credit card fraud detection with XGBoost and LightGBM, tested on a later time period | [fraud-detection-xgboost-lightgbm](https://github.com/JNT-h04/fraud-detection-xgboost-lightgbm) |
| FORESIGHT | Weekly pharma sales forecasting, baselines against ETS, Prophet and XGBoost | [pharma-sales-forecasting](https://github.com/JNT-h04/pharma-sales-forecasting) |
| FRACTURE | Concrete crack severity from a photo with a fine tuned ResNet50 | [structural-crack-detection](https://github.com/JNT-h04/structural-crack-detection) |
| LEXICON | Chapter summaries and flashcards from a PDF book with Gemini | [BookSummary](https://github.com/JNT-h04/BookSummary) |

The project pages are written in `frontend/src/projects/writeups.ts` and the project list in `frontend/src/data/projects.ts`.
A "What I changed and why" section appears only where a revision fixed something genuinely hard to spot.

## What else is on the site

- **NOVA**, a guide drone that gives a tour of the page and answers questions about any project. It is not a
  language model. Every answer is a place on the site or a sentence taken from a project page, so it cannot invent
  facts. Its rules are in `frontend/src/layout/ufo/brain.ts`, with tests next to them.
- **A terminal** built on xterm.js. It is a sandboxed command interpreter with a pretend file system, never a
  real shell. Type `help`.
- **About, skills, experience and contact**, all read from `frontend/src/data/profile.json`. The contact form
  opens the visitor's own mail app with the message written in.

## Running it

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm test           # NOVA's tests
npm run lint
```

## Publishing

```bash
cd frontend && npm run build:static
```

This builds with `VITE_BASE=/janit-portfolio/` and copies `index.html` to `404.html`, plus one copy at
`projects/<slug>/index.html` for every project so those pages are served with a 200 status (link previews on
LinkedIn and Slack give up on a 404). The contents of `frontend/dist` are what GitHub Pages serves.

## Résumé

`resume/resume.html` is the source. `npm run resume` renders it to `frontend/public/Janit_B_Resume.pdf` with
Chrome, so the PDF keeps real, selectable text.

## Built with

React, TypeScript, Vite, Tailwind CSS and Framer Motion.

## Earlier version

Until November 2026 the site also ran live demos from a FastAPI backend. That code is kept under the git tag
`live-demos-archive`.
