# Tech Context: Formatiq

## Teknolojik Altyapı ve Yığın (Tech Stack)

### Frontend & Durum Yönetimi
- **Framework:** React 19 (`react@^19.0.1`, `react-dom@^19.0.1`)
- **Derleyici ve Paketleyici:** Vite 6 (`vite@^6.2.3`, `@vitejs/plugin-react@^5.0.4`) — ES Worker formatı (`worker: { format: 'es' }`), `optimizeDeps.exclude: ['docxodus', 'react-docxodus-viewer']`, `manualChunks` (`motion`), dinamik main-thread fallback (`docxWorkerService.ts`) ve `predev`/`prebuild` aşamasında `rdv-copy-runtime public/docxodus` statik WASM kopyalaması.
- **Dil:** TypeScript (`typescript@~5.8.2`)
- **Stil ve Tasarım:** Tailwind CSS v4 (`@tailwindcss/vite@^4.1.14`, `tailwindcss@^4.1.14`) — `@theme` `--color-ink-*` tasarım tokenları ("Mürekkep Laciverti & Sıcak Arduvaz" paleti), View Transitions API (`::view-transition-old/new(formatiq-viewer)`) ve `prefers-reduced-motion` desteği.
- **Animasyon:** Motion (`motion@^12.23.24`)
- **İkon Seti:** Lucide React (`lucide-react@^0.546.0`)
- **Durum Yönetimi:** Zustand (`zustand@^5.0.15`) — `persist` middleware ile `localStorage` oturum devamlılığı (`migratePersistedRuleForm`) ve aşamalı `uploadPhase` (`'idle' | 'reading' | 'analyzing'`) durum takibi.
- **Web Worker & Eşzamanlılık:** Comlink (`comlink@^4.4.2`) — Web Worker (`docx.worker.ts`) ile sıfır kopya `ArrayBuffer` transferi, tip güvenli RPC ve tek turlu düzeltme+ayrıştırma (`reparsed`).

### Doküman İşleme ve Önizleme (Document Processing & Viewer)
- **react-docxodus-viewer (`^0.8.0`) & docxodus (`^17.0.0`):** MIT lisanslı, .NET WASM + Web Worker tabanlı React DOCX motoru (`useDocxodusRuntime`, `PaginatedDocument`, `DocxodusProvider`, `PaginationMode.Paginated`).
  - **Paylaşımlı Tekil WASM Worker (`src/features/viewer/DocxPreviewProvider.tsx`):** `DocxPreviewProvider` bileşeni `warmup = true` varsayılanıyla tek bir `<DocxodusProvider wasmBasePath={resolveDocxodusWasmBasePath()} useWorker warmup={warmup}>` ve `HasSharedDocxodusProviderContext` bağlamı sağlar; böylece hem `Orijinal` hem `Düzeltilmiş` önizleyiciler arka planda ön-ısıtılan tek WASM Worker örneğini paylaşır.
  - **Tembel Yükleme, Idle Arka Plan Ön-Sayfalama & `< 500 kB` Paket Bütçesi (`DocumentAuditView.tsx`, `RuleBuilderPanel.tsx`):** `DocxPreviewProvider`, `DocxDocumentViewer`, `AiGuideRuleImporter` ve `AcademicPresetsPanel` `React.lazy()` ile ayrılır (`index`: **`497.12 kB`** / gzip `137.07 kB`, `index.css`: `72.09 kB` / gzip `12.25 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `38.72 kB` / gzip `12.96 kB`, `AcademicPresetsPanel`: `4.39 kB` / gzip `1.56 kB`); belge yüklendiğinde `requestAnimationFrame` ile `warmDocxodusRuntime()`, ardından `requestIdleCallback` (`timeout: 1200`) / `350 ms` yedeği ile sıfır-yükseklikli saydam kapta (`h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none`, asla `display: none`/`visibility: hidden` değil) arka plan ön-sayfalama ve pasif sekmede `1500 ms` `debouncedFixedBlob` çalıştırılır.
  - **Özel Formatiq Önizleyici Mimarisi (`DocxDocumentViewer.tsx`, `ViewerToolbar.tsx`, `useSmoothZoom.ts`, `viewerDomUtils.ts`):**
    - `DocxDocumentViewer.tsx` doğrudan `useDocxodusRuntime` + `PaginatedDocument` + `PaginationMode.Paginated` (`scale={1}`, `fragmentParagraphs={true}`) ile çalışır; mükerrer `getDocumentMetadata` çağrısı yerine `documentHint` (`resolveHintPageDimensionsPt`, `estimatePageCountFromWords`) kullanır, sıfır `{ subtree: true }` `MutationObserver` içerir, `onRootChange` ile `O(1)` `patchHashTargetOnClick` bağlar ve `onPaginationComplete` içinde `markPaginatedDocumentReady` ile `[data-formatiq-ready="true"]` damgalar.
    - `ViewerToolbar.tsx`: Tek satır (`flex-nowrap`, `h-11`), 480px altında `≤ 286px` genişlikli mobil araç çubuğu, serbest düzenlenebilir sayfa girişi (`16px` mobil font), `#1E3A5F` indir butonu ve arka plan kaplarında `disabled={!isPaginatedReady || !isActive}` koruması.
    - `useSmoothZoom.ts`: `%50`–`%250` göreceli zoom, 160ms rAF `easeOutCubic`, senkron `useLayoutEffect` odak noktalı kaydırma kilidi, `Ctrl/Cmd + Wheel` ve iki parmak pinch-to-zoom.
    - `viewerDomUtils.ts`: Sıfır React/CSS bağımlılıklı saf DOM/ShadowRoot yardımcıları (`findPageElement`, `parseAndClampPageInput`, `scrollToPageNumber`, `patchHashTargetOnClick`, `ensureShadowZoomLayoutStyle` — `[inert]` `will-change: auto !important` + `[data-formatiq-ready="true"]` `content-visibility: auto; contain: layout style paint;`, `markPaginatedDocumentReady`, `resolveHintPageDimensionsPt`, `estimatePageCountFromWords`).
    - `public/docxodus/` altında `copy:docxodus` (`rdv-copy-runtime public/docxodus`) ile hazırlanan 45 doğrulanmış Docxodus 17.0.0 runtime varlığı bulunur.
- **fflate (`fflate@^0.8.3`):** Yüksek performanslı hafif ZIP arşiv çözümleme ve sıkıştırma (`DocxZip.ts` ve test fixture'ları; kullanılmayan `jszip` kaldırılmıştır).
- **@xmldom/xmldom (`@xmldom/xmldom@^0.9.12`):** Web Worker ortamında DOM uyumluluk sağlayıcısı.

### Mimari Özellik: %100 Sunucusuz ve Yalın İstemci (Pure Client-Side)
- Sunucu, AI ve PDF/Markdown dışa aktarma (`jspdf`, `jspdf-autotable`, `docx-preview`) bağımlılıkları tamamen kaldırılmıştır.
- Tüm OpenXML ayrıştırma, canlı kural denetimi, otomatik onarım ve Word önizleme kullanıcının tarayıcısında yerel olarak tamamlanır.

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
  *(Node yerleşik test koşucusu: `node --import tsx --test src/test/*.spec.ts`).*
