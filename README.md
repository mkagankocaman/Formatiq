# Formatiq

[![CI](https://github.com/mkagankocaman/Formatiq/actions/workflows/ci.yml/badge.svg)](https://github.com/mkagankocaman/Formatiq/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-1E3A5F.svg)](./LICENSE)
[![Languages: English | Türkçe](https://img.shields.io/badge/Languages-English%20%7C%20T%C3%BCrk%C3%A7e-2563EB.svg)](./README.tr.md)
[![100% Client-Side](https://img.shields.io/badge/Architecture-100%25%20Client--Side%20%7C%20Zero%20Server-059669.svg)](#privacy--security-architecture)
[![Stack: Vite + React 19 + TypeScript](https://img.shields.io/badge/Stack-Vite%206%20%2B%20React%2019%20%2B%20TypeScript-646CFF.svg)](#tech-stack)

**[Live Demo -> formatiq.vercel.app](https://formatiq.vercel.app)** · **[🇹🇷 Türkçe Dokümantasyon (README.tr.md)](./README.tr.md)**

**Formatiq** is a **100% client-side** Web Studio for auditing Microsoft Word (`.docx`) documents against formatting rules, visualizing categorized compliance metrics, and losslessly repairing OpenXML structures directly in the browser.

Built for theses, academic papers, corporate reports, and technical documentation, Formatiq lets you inspect and fix everything from page geometry and paired typography to heading hierarchy, footnotes, tables, and word limits in seconds—without ever uploading your document to a server.

---

## Key Features

- **100% Client-Side Web Worker OpenXML Audit:** Your `.docx` files never leave your device. OpenXML (`word/document.xml`, `word/styles.xml`, `word/footnotes.xml`, headers, and footers) parsing and repair run inside a Comlink-powered Web Worker with zero-copy `Transferable` buffers, keeping the main UI thread responsive while reactive rule audits recalculate in `< 1 ms`.
- **Official Academic Presets (`APA 7`, `IEEE`, `MLA 9`):**
  - Choose `A4` or `US Letter` paper standards from the **Academic Presets** section at the top of the rule builder and apply official **APA 7** (6 paired font–size combinations), **IEEE** (official A4 `19/43/14.3/14.3 mm` and US Letter `19.05/25.4/15.9/15.9 mm` margins), or **MLA 9** rules in one click.
- **01–06 Modular Rule Builder & Font–Size Pairing Consistency Engine:**
  1. **Page Setup & Margins:** Paper size (`A4`, `Letter`, `A5`), orientation, top/bottom/left/right/header/footer/gutter margins, and cover page protection.
  2. **Body Typography & Footnotes:** Paired **Font–Size rules** (e.g., APA 7's `Times New Roman 12 pt`, `Calibri 11 pt`, `Arial 11 pt` with document-wide single-pair consistency auditing), line spacing, before/after paragraph spacing, first-line indent, alignment, and footnote formatting.
  3. **Heading Formats (H1–H4):** Per-level font size, bold/italic, letter casing rules, alignment, spacing, and page-break-before checks.
  4. **Page Numbering:** Placement, format (`1, 2, 3` / Roman numerals), suppress on first page, and starting number.
  5. **Tables, Figures & Block Quotes:** Vertical table border rules, table font size, caption placement, and block quote indentation/line-spacing rules.
  6. **Word Limits:** Minimum and maximum word count checks.
  - Empty fields follow a *"Leave untouched & do not audit"* policy.
- **Lossless Auto-Fix, Per-Issue Fix & Out-of-Order Undo:** Repairs OpenXML in strict ECMA-376 child-element order either all at once (**Fix by Rules**) or individually from any audit card (**Fix**). Fixed cards stay pinned in place inside active filter tabs and can be undone independently in any order (**Undo** / **Undo All**) by declaratively re-projecting from the untouched original document. Preserves cover pages (`protectFirstPage`), hanging-indent bibliography entries, short date/signature lines, and superscripts/subscripts.
- **High-Performance WASM Live Preview & Split Comparison:** Powered by a shared single-worker MIT-licensed WASM viewer (`react-docxodus-viewer` + `docxodus`) with background WASM warmup, idle pre-pagination, zero `MutationObserver` reflow storms, post-pagination `content-visibility: auto`, smooth pinch-to-zoom, fullscreen View Transitions, and side-by-side original vs. fixed comparison.
- **Optional BYOK AI Writing Guide Importer:**
  - Extract rules directly from institutional writing guides (`.pdf`, `.docx`, `.txt`, `.md`, `.html`, or screenshots `.png`, `.jpg`, `.webp`) in your browser using your own **Google Gemini** or **OpenAI** API key.
  - Anti-hallucination evidence grounding (`evidenceQuote`), deterministic unit conversion (`mm` / `cm` / `in`), and a selective approval checklist ensure no rule is ever applied without your explicit confirmation.
  - Completely optional—Formatiq works 100% offline/manually without an API key.
- **Automatic Browser Language Detection (EN / TR) & Instant Switcher:**
  - Automatically opens in **Turkish** for Turkish browser locales (`tr`, `tr-TR`, `tr-*`) and in **English** globally for all other locales.
  - Includes a single-trigger language switcher (`Auto-detected Language`, `English (EN)`, `Türkçe (TR)`) in the header that translates the entire UI, live audit report, metrics, AI importer, legal notices (GDPR / KVKK), and downloaded filenames (`*_fixed.docx` / `*_duzeltilmis.docx`) instantaneously without re-uploading your document.

---

## Privacy & Security Architecture

- **Zero Server / Zero Upload:** Formatiq has no backend server or database. All `.docx` parsing, auditing, auto-fixing, and WASM rendering run locally in your browser.
- **Zero Embedded Secrets (GitHub-Safe BYOK):** There are no embedded API keys or `VITE_*` secret environment variables in the repository or production `dist/` bundles (see [`.env.example`](./.env.example)).
- **Client-Side Key Handling:** API keys entered into the optional BYOK AI importer are sent directly from your browser to your chosen provider (Gemini or OpenAI), stored in tab-scoped `sessionStorage` by default (with opt-in `localStorage` persistence), and can be cleared in one click.
- For full details and responsible vulnerability disclosure, see [SECURITY.md](./SECURITY.md).

---

## Tech Stack

- **UI & Styling:** React 19, TypeScript 5.8, Tailwind CSS v4, Motion (`motion/react`), Lucide React
- **State & Concurrency:** Zustand (`persist`), Comlink Web Workers
- **OpenXML & WASM Preview:** `fflate`, `@xmldom/xmldom`, `docxodus` (WASM), `react-docxodus-viewer`
- **Internationalization:** Zero-dependency, compile-time type-safe React Context (`src/i18n/`)
- **Build & Testing:** Vite 6, Node.js native test runner (`node --import tsx --test`)

---

## Getting Started

### Prerequisites

- Node.js `>= 20` and `npm`

### Local Development

```bash
# Clone the repository
git clone https://github.com/mkagankocaman/Formatiq.git
cd Formatiq

# Install dependencies
npm install

# Start the development server (automatically copies Docxodus WASM assets)
npm run dev
```

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Copies Docxodus WASM runtime assets and starts the Vite dev server. |
| `npm run build` | Builds the production bundle (`dist/`) with Docxodus WASM assets. |
| `npm run preview` | Serves the production build locally for verification. |
| `npm run lint` | Runs TypeScript strict type-checking (`tsc --noEmit`). |
| `npm test` | Runs all unit and regression tests (`src/test/*.spec.ts`). |
| `npm run clean` | Removes the `dist/` build directory. |

---

## Project Structure

```text
src/
├── core/
│   ├── auditor/        # 01–06 category checkers and distribution formatters
│   ├── autofixer/      # Lossless OpenXML auto-fixer and atomic issue fix mapper
│   ├── parser/         # OpenXML AST parser, style resolver, and fflate ZIP utilities
│   └── rules/          # Rule compiler (ManualRuleFormState -> DocumentRules)
├── features/
│   ├── audit/          # Audit report cards, metrics comparison, and document upload UI
│   ├── legal/          # Bilingual GDPR / KVKK, privacy, terms, and disclaimer modal
│   ├── rules/          # Collapsible 01–06 rule builder, academic presets, and BYOK AI importer
│   └── viewer/         # Shared WASM preview provider, viewer toolbar, and smooth pinch-zoom
├── i18n/               # Browser language detection, type-safe TR/EN schemas, and LanguageContext
├── services/
│   ├── ai/             # BYOK key storage, multi-format guide reader, strict schemas, and API clients
│   └── docxWorkerService.ts
├── store/              # Zustand persisted document & rule state
├── workers/            # Comlink Web Worker entry point
└── test/               # Unit and regression test suites
```

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) for architecture guidelines, i18n parity requirements, chunk-size budgets, and pull request checks.

---

## License

This project is licensed under the **MIT License** — see [LICENSE](./LICENSE) for details.
