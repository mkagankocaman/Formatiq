# Contributing to Formatiq

Thank you for your interest in contributing to **Formatiq**! This guide covers local setup, architectural conventions, and the pull request checklist.

---

## Prerequisites

- **Node.js `>= 20`** and **npm**
- Git

---

## Local Development

```bash
# Fork and clone the repository
git clone https://github.com/mkagankocaman/Formatiq.git
cd Formatiq

# Install dependencies
npm install

# Start the development server (copies Docxodus WASM runtime assets automatically)
npm run dev
```

Useful commands:

- `npm run lint` — TypeScript strict type-checking (`tsc --noEmit`)
- `npm test` — Run all unit and regression test suites (`node --import tsx --test src/test/*.spec.ts`)
- `npm run build` — Copy WASM runtime assets and build production output into `dist/`
- `npm run preview` — Preview the production build locally

---

## Architecture Overview

Formatiq is structured into clear layers to keep business logic fast, testable, and completely client-side:

- **`src/core/` (Pure TypeScript Engine):** Zero React or UI framework dependencies. Contains the OpenXML parser (`parser/`), rule compiler (`rules/`), 01–06 format checkers (`auditor/`), and lossless OpenXML auto-fixer (`autofixer/`). Core functions remain pure, deterministic, and backward-compatible.
- **`src/i18n/` (Type-Safe Bilingual TR / EN Parity):** Zero-dependency React Context (`LanguageContext.tsx`), browser locale detection (`languageDetection.ts`), and compile-time checked translation schemas (`uiTranslations.ts`). Any new UI string, audit message, or AI feedback must be added to both English (`en`) and Turkish (`tr`) schemas.
- **`src/features/` (UI Feature Modules):**
  - `audit/` — Document upload, audit issue cards, per-issue Fix/Undo controls, and metrics comparison.
  - `rules/` — Collapsible 01–06 rule builder, official academic presets (`APA 7`, `IEEE`, `MLA 9`), and lazy-loaded BYOK AI guide importer.
  - `viewer/` — Shared single-worker WASM preview (`DocxPreviewProvider`, `DocxDocumentViewer`, `ViewerToolbar`, `useSmoothZoom`, `viewerDomUtils`).
  - `legal/` — Bilingual GDPR / KVKK, privacy, terms, and disclaimer modal.
- **`src/services/ai/`:** Client-side BYOK AI key storage (`sessionStorage` default, opt-in `localStorage`), multi-format guide reader, strict anti-hallucination schemas, and direct Gemini/OpenAI clients.
- **`src/workers/` & `src/store/`:** Comlink Web Worker entry point (`docx.worker.ts`) and Zustand persisted application store (`useDocumentStore.ts`).

---

## Pull Request Checklist

Before opening a pull request, please verify every item below:

- [ ] `npm run lint` passes with **0 TypeScript errors**.
- [ ] `npm test` passes all existing unit/regression tests, and new behavior or bug fixes include tests under `src/test/`.
- [ ] `npm run build` completes with **0 errors**, **0 Vite chunk warnings**, and every generated JS chunk stays **`< 500 kB`** (use `React.lazy()` or dynamic `import()` for heavy optional features).
- [ ] **Zero secrets or API keys:** No hardcoded credentials, tokens, or `VITE_*` API keys are introduced in source files, `.env*` files, or `dist/`.
- [ ] **Bilingual TR / EN parity:** All new user-facing copy is localized in both English and Turkish without breaking compile-time `src/i18n/` schema checks.
- [ ] Changes stay focused, clean, and well-scoped to the issue or feature being addressed.

---

## Reporting Issues

- For bugs or feature requests, open an issue at [GitHub Issues](https://github.com/mkagankocaman/Formatiq/issues).
- For security vulnerabilities, please **do not** open a public issue — follow the private disclosure process in [SECURITY.md](./SECURITY.md).
