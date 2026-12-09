# Tech Context: Formatiq

## Teknolojik Altyapı ve Yığın (Tech Stack)

### Frontend, Çoklu Dil (i18n) & Durum Yönetimi
- **Framework:** React 19 (`react@^19.0.1`, `react-dom@^19.0.1`)
- **Derleyici ve Paketleyici:** Vite 6 (`vite@^6.2.3`, `@vitejs/plugin-react@^5.0.4`) — ES Worker formatı (`worker: { format: 'es' }`), `optimizeDeps.exclude: ['docxodus', 'react-docxodus-viewer']`, fonksiyon tabanlı `manualChunks` (`node_modules/(react|react-dom|scheduler)/` → `reactVendor`, `node_modules/(motion|motion-dom|motion-utils)/` → `motion`), dinamik main-thread fallback (`docxWorkerService.ts`) ve `predev`/`prebuild` aşamasında `rdv-copy-runtime public/docxodus` statik WASM kopyalaması.
- **Dil:** TypeScript (`typescript@~5.8.2`)
- **Uluslararasılaştırma (i18n):** Harici bağımlılıksız, derleme zamanı tip güvenli React Context (`src/i18n/`): `languageDetection.ts` (`'auto' | 'tr' | 'en'`, `formatiq_language_mode`, `/^tr(?:-|_|$)/i` tarayıcı algılaması, `formatLocalizedFixedFileName`), `uiTranslations.ts` (`satisfies UiTranslations` TR/EN şema eşliği), `LanguageContext.tsx` (`languagechange` dinleyicisi + `<html lang>` / `document.title` / `meta[name="description"]` senkronu) ve `index.html` FOUC-free satır içi dil başlangıç betiği.
- **Stil ve Tasarım:** Tailwind CSS v4 (`@tailwindcss/vite@^4.1.14`, `tailwindcss@^4.1.14`) — `@theme` `--color-ink-*` tasarım tokenları ("Mürekkep Laciverti & Sıcak Arduvaz" paleti), View Transitions API (`::view-transition-old/new(formatiq-viewer)`) ve `prefers-reduced-motion` desteği.
- **Animasyon:** Motion (`motion@^12.23.24`)
- **İkon Seti:** Lucide React (`lucide-react@^0.546.0`)
- **Durum Yönetimi:** Zustand (`zustand@^5.0.15`) — `persist` middleware ile `localStorage` oturum devamlılığı (`migratePersistedRuleForm`), RAM-only tekil düzeltme izleme (`appliedFixKeys`) ve aşamalı `uploadPhase` (`'idle' | 'reading' | 'analyzing'`) durum takibi.
- **Web Worker & Eşzamanlılık:** Comlink (`comlink@^4.4.2`) — Web Worker (`docx.worker.ts`) ile sıfır kopya `ArrayBuffer` transferi, tip güvenli RPC, `locale` aktarımlı tek turlu düzeltme+ayrıştırma (`reparsed`).

### Açık Kaynak, CI/CD & Paket Bütçesi
- **Lisans & Küresel GitHub Standartları:** MIT (`LICENSE` — `Copyright (c) 2026 mkagankocaman`), İngilizce `README.md` + Türkçe `README.tr.md`, `CONTRIBUTING.md`, `SECURITY.md`, `.env.example`, `metadata.json`, zenginleştirilmiş `package.json` meta alanları, küresel `index.html` SEO/OG (`en_US` / `tr_TR` alternate, JSON-LD `["en", "tr"]`, `USD`) ve `.github/workflows/ci.yml` (Node 20 üzerinde `npm ci`, `npm run lint`, `npm test`, `npm run build`).
- **Tembel Yükleme & `< 500 kB` Chunk Bütçesi:** `DocxPreviewProvider`, `DocxDocumentViewer`, `AiGuideRuleImporter`, `AcademicPresetsPanel` ve `LegalModal` `React.lazy()` ile ayrılır; fonksiyon tabanlı `manualChunks` ile tüm JS chunk'ları `< 500 kB` ve 0 Vite uyarısıyla üretilir:
  - `index`: **`304.91 kB`** (gzip `74.26 kB`)
  - `reactVendor`: `193.83 kB` (gzip `61.23 kB`)
  - `motion`: `128.98 kB` (gzip `42.85 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.72 kB`)
  - `docx.worker`: `184.29 kB` / `docxodus.worker`: `20.48 kB`
  - `xmlParserShim`: `86.27 kB` (gzip `31.34 kB`) / `AiGuideRuleImporter`: `65.01 kB` (gzip `21.07 kB`)
  - `docxAutoFixer`: `43.44 kB` (gzip `14.37 kB`) / `DocxDocumentViewer`: `39.58 kB` (gzip `13.25 kB`)
  - `openXmlParser`: `24.06 kB` (gzip `8.73 kB`) / `LegalModal`: `17.22 kB` (gzip `6.52 kB`)
  - `DocxZip`: `13.39 kB` / `styleResolver`: `6.04 kB` / `headingClassifier`: `5.07 kB` / `AcademicPresetsPanel`: `4.86 kB`
  - CSS/HTML: `index.css` `72.19 kB` (gzip `12.26 kB`), `DocxDocumentViewer.css` `36.87 kB` (gzip `7.98 kB`), `dist/index.html` `4.03 kB` (gzip `1.46 kB`).

### Doküman İşleme ve Önizleme (Document Processing & Viewer)
- **react-docxodus-viewer (`^0.8.0`) & docxodus (`^17.0.0`):** MIT lisanslı, .NET WASM + Web Worker tabanlı React DOCX motoru (`useDocxodusRuntime`, `PaginatedDocument`, `DocxodusProvider`, `PaginationMode.Paginated`).
  - **Paylaşımlı Tekil WASM Worker (`DocxPreviewProvider.tsx`):** `warmup = true` varsayılanıyla tek paylaşımlı WASM Worker; `DocumentAuditView.tsx` içinde `requestIdleCallback` (`timeout: 1200`) / `350 ms` idle arka plan ön-sayfalama, `1500 ms` `debouncedFixedBlob` ve sıfır-yükseklikli saydam kaplar (`h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none`).
  - **Özel Formatiq Önizleyici Mimarisi (`DocxDocumentViewer.tsx`, `ViewerToolbar.tsx`, `useSmoothZoom.ts`, `viewerDomUtils.ts`):** `documentHint` (`resolveHintPageDimensionsPt`, `estimatePageCountFromWords`), sıfır `{ subtree: true }` `MutationObserver`, `O(1)` `patchHashTargetOnClick`, `[inert]` `will-change: auto !important`, `[data-formatiq-ready="true"]` `content-visibility: auto; contain: layout style paint;`, `%50`–`%250` `useSmoothZoom` ve `public/docxodus/` altında 45 doğrulanmış Docxodus 17.0.0 runtime varlığı.
- **fflate (`fflate@^0.8.3`):** Hafif ZIP arşiv çözümleme ve sıkıştırma (`DocxZip.ts` ve test fixture'ları).
- **@xmldom/xmldom (`@xmldom/xmldom@^0.9.12`):** Web Worker ve Node test ortamında DOM uyumluluk sağlayıcısı.

### Mimari Özellik: %100 Sunucusuz ve Yalın İstemci (Pure Client-Side)
- Arka uç sunucusu veya gömülü API anahtarı bulunmaz; tüm OpenXML ayrıştırma, canlı kural denetimi, otomatik onarım ve Word önizleme kullanıcının tarayıcısında yerel olarak tamamlanır. İsteğe bağlı BYOK AI çağrıları doğrudan tarayıcıdan kullanıcının kendi Gemini/OpenAI anahtarıyla yapılır.

---

## Geliştirme ve Çalıştırma Komutları

* **Geliştirme Sunucusunu Başlatma:**
  ```bash
  npm run dev
  ```

* **Üretim (Production) Derlemesi:**
  ```bash
  npm run build
  ```

* **Önizleme Sunucusu:**
  ```bash
  npm run preview
  ```

* **Tip ve Kod Denetimi (Linting):**
  ```bash
  npm run lint
  ```

* **Birim Testleri (Unit Tests):**
  ```bash
  npm test
  ```
  *(Node yerleşik test koşucusu: `node --import tsx --test src/test/*.spec.ts` — 27 paket, 111 birim testi).*
