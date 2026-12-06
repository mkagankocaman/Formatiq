# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, Web Worker destekli OpenXML ayrıştırma ve onarım motoruna sahip, Zustand durum yönetimiyle ve MIT lisanslı WASM tabanlı paylaşımlı tekil Worker mimarili `react-docxodus-viewer` (`useDocxodusRuntime` + `PaginatedDocument`) özel önizleyicisiyle desteklenen, mobil odaklı (mobile-first) bir Web Studio mimarisidir. Sunucu, backend API, yapay zekâ ve PDF/Markdown dışa aktarma bağımlılıkları bulunmamaktadır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              React 19 + Vite Live Studio                               │
│                  ("Mürekkep Laciverti & Sıcak Arduvaz" Tasarım Sistemi)                │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel            │  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Mobil: %100 Tam Ekran      │  │  - DocumentUploadArea (.docx, uploadPhase,      │  │
│  │    (44px / 16px Formlar)      │  │    aşamalı Türkçe durum & inline hata)          │  │
│  │  - Masaüstü: Akıcı Genişlik   │  │  - Mobil Odaklı Belge & Orijinal/Düzeltilmiş   │  │
│  │    Animasyonu (Zero-Reflow)   │  │    Canlı Rapor/Ölçüm Geçiş Çubuğu              │  │
│  │  - 01 Sayfa Yapısı & Marjlar  │  │  - AuditTabsNav (Eşit 3'lü Mobil Sekme Barı)  │  │
│  │  - 02 Gövde Tipografisi       │  │  - AuditIssueCard (01–06 + Madde İşaretli Liste)│ │
│  │  - 03 H1-H4 Başlık Formatları │  │  - MetricsComparison (01–06 Madde İşaretli)    │  │
│  │  - 04 Sayfa Numaralandırma    │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker) │  │
│  │  - 05 Tablo, Şekil & Alıntı   │  │    └─ DocxDocumentViewer (PaginatedDocument)   │  │
│  │  - 06 Kelime Sınırları        │  │       * React.memo(ViewerToolbar) (@container) │  │
│  │                               │  │       * WeakMap Ölçekleme & <=3 GPU Katmanı    │  │
│  │                               │  │       * useSmoothZoom (rAF) + Genişliğe Sığdır │  │
│  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼──────────────────────────────────────────▼────────────────────────┐  │
│  │              Zustand Store (useDocumentStore) + persist(localStorage)             │  │
│  │              - ruleForm (localStorage'a kaydedilir, migratePersistedRuleForm)     │  │
│  │              - uploadPhase ('idle' | 'reading' | 'analyzing'), errorMessage       │  │
│  │              - isDesktopRulePanelCollapsed, isRulePanelOpen                       │  │
│  │              - docxSource, fileDetails, fixedDocxBlob, fixedFileDetails (RAM)     │  │
│  └──────────────────────────────────────┬────────────────────────────────────────────┘  │
│                                         │                                               │
│  ┌──────────────────────────────────────▼────────────────────────────────────────────┐  │
│  │               Web Worker Katmanı (docxWorkerService / Comlink / Zero-Copy)        │  │
│  │  ┌─────────────────────────────────────────────────────────────────────────────┐  │  │
│  │  │ docx.worker.ts (Arka Plan İş Parçacığı - Zero-Copy ArrayBuffer IPC)         │  │  │
│  │  │  ┌─────────────────────────┐         ┌───────────────────────────────────┐  │  │  │
│  │  │  │   OpenXML Parser AST    │         │   docxAutoFixer (XML Rewriter)    │  │  │  │
│  │  │  └─────────────────────────┘         └───────────────────────────────────┘  │  │  │
│  │  └─────────────────────────────────────────────────────────────────────────────┘  │  │
│  │  *(Worker desteklenmediğinde dinamik Main-Thread Fallback otomatik devreye girer)*│  │
│  └──────────────────────────────────────┬────────────────────────────────────────────┘  │
│                                         │                                               │
│  ┌──────────────────────────────────────▼────────────────────────────────────────────┐  │
│  │               Saf Çekirdek Motor (Core Engine / Pure TypeScript)                  │  │
│  │  ┌────────────────────────┐ ┌────────────────────────┐ ┌────────────────────────┐  │
│  │  │ ruleCompiler.ts (<1ms) │ │ headingClassifier.ts   │ │ distributionFormatter  │  │
│  │  ├────────────────────────┼────────────────────────┼────────────────────────┤  │
│  │  │ marginChecker.ts       │ │ typographyChecker.ts   │ │ headingChecker.ts      │  │
│  │  ├────────────────────────┼────────────────────────┼────────────────────────┤  │
│  │  │ numberingChecker.ts    │ │ visualsChecker.ts      │ │ contentChecker.ts      │  │
│  │  └────────────────────────┴────────────────────────┴────────────────────────┘  │
│  └───────────────────────────────────────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Kural Derleyici (`src/core/rules/ruleCompiler.ts`)
* `compileManualRules(form: ManualRuleFormState): DocumentRules | null`: Kullanıcının reaktif form verilerini `DocumentRules` nesnesine derler. Boş alanlar `null` yapılarak "Dokunma / Denetleme" kuralı işletilir. Dipnot ayarları `visualsEnabled` bağımsız olarak doğrudan derlenir.
* `countActiveRules(form: ManualRuleFormState): number`: Aktif kural sayısını döner.

### B. Parser Katmanı (`src/core/parser/`)
* **`headingClassifier.ts`**: Parser ve AutoFixer tarafından ortak kullanılan `classifyHeadingCase` (Türkçe Title Case bağlaç duyarlı kontrol), `detectHeadingLevel`, `collectVisibleParagraphRuns` (`w:del` / `w:moveFrom` hariç tutma), `isProtectedRun`, `hasPrecedingPageBreak`, `getDirectChildElement` ile ortak `BlockQuoteDetectInput` ve `isBlockQuoteParagraph` (`hangingCm > 0.05` olan asılı girintili Kaynakça/liste girişlerini blok alıntı dışında tutar) yardımcıları.
* **`styleResolver.ts`**: Stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) çözümler. `<w:docDefaults>`, `<w:style>`, `<w:pPr>` ve `<w:rPr>` düğümlerinde `getDirectChildElement` kullanarak tablo koşullu stilleri (`<w:tblStylePr>`) ve revizyon geçmişinin (`<w:pPrChange>`, `<w:rPrChange>`) temel paragraf/run stillerini ezmesini önler; `styleId` çakışmasında paragraf stillerine öncelik verir ve stil punto bilgisini kullanarak `exact`/`atLeast` satır aralığını çözer.
* **`openXmlParser.ts`**: Word (.docx) arşivindeki XML dosyalarını açar; `word/_rels/document.xml.rels` üzerinden üst/altbilgi `PAGE` alanlarını (`<w:jc>`, `<w:ptab>`, `<w:tab/>`) ve sayfa numarası stilini kesin olarak çözer.
  - `ValueCountTracker<T>` ve `SectionSetupAccumulator` yardımcılarıyla tüm farklı değerlerin adetli dağılımlarını (`ValueCountItem<T>`) ve çok bölümlü sayfa yapısını (`fileInfo.sectionSetupConsistency`: `allSections` / `excludingFirstSection`) üretir.
  - `w:lineRule="exact"` / `"atLeast"` satır aralığı çarpanını etkin paragraf/stil puntosu (`effectiveFontSizePt * 20` twips) üzerinden hesaplar (`auto` için `twipsToLineMultiplier` korunur).
  - Başlık italik tespitini görünür korumasız run'lar üzerindeki ağırlıklandırılmış `italicCharWeight` / `nonItalicCharWeight` karşılaştırmasıyla belirler.
  - Tablo (`withVerticalBordersCount`, `withoutVerticalBordersCount`, `fontSizeDistribution`, `captionSizeDistribution`, `captionPositionCounts`), şekil (`captionSizeDistribution`, `captionPositionCounts`, satır içi şekil+başlık dahil), dipnot (`sizeDistribution`, `lineSpacingDistribution`, `fontDistribution`) ve blok alıntı (`sizeDistribution`, `lineSpacingDistribution`, `leftIndentDistribution`; ortak `isBlockQuoteParagraph` ile) tam dağılımlarını toplar.
* **`units.ts` & `DocxZip.ts`**: OpenXML birim dönüşümleri ve `fflate` tabanlı hafif ZIP sarmalayıcısı.

### C. Auditor Katmanı (`src/core/auditor/`) & Yapılandırılmış Çoklu Değer Modeli
* **Dağılım Biçimlendirme & Yapılandırılmış Liste (`distributionFormatter.ts` & `src/types/document.ts`):**
  - `DetectedValueListItem` (`{ text: string; matchState?: 'match' | 'mismatch' | 'neutral' }`) ve `AuditIssue.actualItems?: DetectedValueListItem[]` tüm denetleyiciler, `AuditIssueCard` ve `MetricsComparison` arasında ortak veri sözleşmesini oluşturur (`actualValue: string` geriye dönük olarak korunur).
  - `buildCountedValueItems` ve `buildHeadingProfileItems` öğeleri azalan adede göre sıralar ve aktif kural yüklemleri (`isMatch`) ile `'match' | 'mismatch' | 'neutral'` durumlarını hesaplar; `formatCountedValues` ve `summarizeHeadingProfiles` aynı `formatHeadingProfileLabel` / adetleme mantığını paylaşır.
  - `fromTypographyDistribution` ve `resolveProportionalSeverity`, baskın değerin tekil aykırılıkları maskelemesini önler.
* **Eşitlenmiş `01–06` Kategorileri:** `RuleBuilderPanel`, `AuditIssueCard` (`CATEGORY_LABELS`) ve `MetricsComparison` aynı 6 kategoriyi kullanır: `01 · Sayfa Yapısı ve Boşluklar` (`margins`), `02 · Gövde Tipografisi ve Dipnot` (`typography`), `03 · Başlık Formatları (H1–H4)` (`headings`), `04 · Sayfa Numaralandırma` (`page_numbering`), `05 · Tablo, Şekil ve Blok Alıntı` (`visuals`), `06 · Kelime Sınırı` (`content`).
* **`marginChecker.ts`**: `fileInfo.sectionSetupConsistency` üzerinden (`protect_first_page` aktifse `excludingFirstSection`, değilse `allSections`) kağıt boyutu, yönelim ve tüm 7 kenar boşluğunu (`bölüm` birimi) çok bölümlü olarak denetler; `actualItems` ve `formatCountedValues` ile tek bölümlük aykırılıkları dahi bildirir.
* **`typographyChecker.ts`**: Gövde tipografisinde (`paragraf`), dipnotta (`dipnot`) ve blok alıntıda (`alıntı`; çoklu alt kural aktifken `Yazı Boyutu:`, `Satır Aralığı:`, `Sol Girinti:` ön ekleriyle) `actualItems` üretir; tek aykırı öğede dahi kesin adetli uyarı verir. Dipnot ve blok alıntı satır aralığı toleransı (`0.06`) gövdeyle hizalıdır; blok alıntı maddeleri `'visuals'` kategorisinde raporlanır.
* **`headingChecker.ts`**: H1–H4 düzeylerindeki tüm 8 kuralda `.filter()`, `resolveProportionalSeverity`, `buildHeadingProfileItems` / `buildCountedValueItems` (`adet`) ile `actualItems` doldurur; `page_break_before?.exact === false` yasaklı sayfa sonu denetimini işletir.
* **`numberingChecker.ts`**: Sayfa numarası konumu (`top/bottom` + `left/center/right`), biçim stili ve `hide_on_first_page` denetimi.
* **`visualsChecker.ts`**: Tablo dikey kenarlıkları / yazı boyutu (`tablo`) ile tablo ve şekil başlık boyutu / konumu (`adet`) için `actualItems` doldurur; başlık kuralı aktifken başlık yoksa `table_caption_missing_warn` / `figure_caption_missing_warn` üretir.
* **`contentChecker.ts`**: Toplam kelime sınırları (min/max).

### D. Auto-Fixer Katmanı (`src/core/autofixer/`) & Canlı Düzeltilmiş Denetim
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`**: Orijinal `.docx` içindeki XML düğümlerini ECMA-376 çocuk sıralamasına (`SECTPR_SEQUENCE`, `PPR_SEQUENCE`, `RPR_SEQUENCE`, `TBLPR_SEQUENCE`) sadık kalarak günceller:
  - Ortak `isBlockQuoteParagraph` ile asılı girintili Kaynakça koruması, tek sayfalık kapak koruması (`coverEndIdx >= directBodyParagraphs.length`), `firstLineIndentCm: 0` için açık `w:firstLine="0"`, başlık `page_break_before: false` için `<w:pageBreakBefore w:val="0"/>` + `<w:br w:type="page"/>` temizliği ve tablo hücre bazında kalıtsal stil font çözümlemesi.
  - Marj/cilt payı, karışık font onarımı, Türkçe Title Case/BÜYÜK HARF, açık `w:val="0"` ile kalıtsal bold/italic kapatma, tablo `tblBorders`/`tcBorders`, güvenli bitişik başlık taşıma, dipnot `w:id > 0` korumalı onarım ve kayıpsız sayfa numaralandırma.
* **Tek Turlu Düzeltme + Yeniden Ayrıştırma (`docx.worker.ts` + `useDocumentStore.ts` + `DocumentAuditView.tsx`):** `docx.worker.ts` içinde `autoFixDocx` tamamlanır tamamlanmaz üretilen `fixedArrayBuffer` aynı Worker turunda `parseDocxFile` ile yeniden ayrıştırılıp `reparsed` alanında döner.

---

## 2. Tasarım Sistemi, Denetim Görünümü ve Pinch-Zoom Önizleme Mimarisi
* **Mürekkep Laciverti & Sıcak Arduvaz Paleti (`public/favicon.svg`, `index.html`, `src/index.css`, `Navbar.tsx`):** Mat mürekkep laciverti (`#1E3A5F`, koyu temada `#264A78`), Tailwind v4 `@theme` `--color-ink-*` tokenları, `#F7F8FA`/`#0C1017` yüzeyler, `40×40px` köşe rozetli mobil `Kurallar` butonu, senkron `LegalModal` ve `.formatiq-viewer-transition` View Transitions kuralları.
* **Aşamalı Türkçe Yükleme & `.docx` Doğrulama (`useDocumentStore.ts`, `DocumentUploadArea.tsx`, `DocumentAuditView.tsx`):** `uploadPhase: 'idle' | 'reading' | 'analyzing'` akışı, yalnızca `.docx` kabulü, kapatılabilir inline Türkçe hata banner'ı (`0` `alert()`) ve üst konumlu tema uyumlu yükleme kartları (`PreviewLoadingFallback`).
* **Madde İşaretli Değerler Tablosu & Sorun Kartları (`DocumentAuditView.tsx`, `MetricsComparison.tsx`, `AuditIssueCard.tsx`):**
  - `DocumentAuditView.tsx`: `01`–`06` grup alt başlıkları altında **29 kural alanı** karşılaştırılır; `buildNumericMetricRow`, `buildHeadingLevelRow` (ilk olmayan `page_break_before` indeks muafiyetiyle) ve ortak `buildCaptionPositionRow` yardımcısıyla `01`–`05` kategorilerinde `detectedItems` doldurulur.
  - `MetricsComparison.tsx` & `AuditIssueCard.tsx`: Ortak `resolveDetectedItemStyle` yardımcısıyla `'match'` (`emerald`), `'mismatch'` (`fail`/`critical` için `rose`, `warning` için `amber`) ve `'neutral'` (`zinc`) göstergeleri üretir. `<= 1` değerde tek satır (`break-words`) görünüm korunur; `>= 2` değerde `MetricsComparison` hücresi (`align-top`) ve `AuditIssueCard` açıklaması altında (`Hedef: {issue.ruleExpected}` üst rozetiyle) düzenli madde işaretli `<ul>` liste gösterilir.
* **Paylaşımlı Tekil WASM Worker & Anında rAF Ön-Isıtma (`DocxPreviewProvider.tsx`, `DocumentAuditView.tsx`):** Tek `<DocxPreviewProvider>` hem `Orijinal` hem `Düzeltilmiş` slotları için tek WASM Worker paylaşır; belge yüklendiğinde anında `requestAnimationFrame` ile `warmDocxodusRuntime()` tetiklenir.
* **Geometrik 2D Ölçekleme ve Bütçeli GPU Pinch-Zoom Mimarisi (`DocxDocumentViewer.tsx`, `ViewerToolbar.tsx`, `useSmoothZoom.ts`, `viewerDomUtils.ts`, `src/index.css`):**
  - **Sıfır Reflow & Üst Düzey `.page-box` Hedefleme:** `<MemoizedPaginatedDocument scale={1} />` sabitlenerek kelime/satır düzeni korunur. `queryActivePageBoxes` yalnızca üst düzey `.page-box` elemanlarını hedefler (`[inert]` atlanır, shadow/light DOM çift dolaşımı önlenir).
  - **`WeakMap` Boyut Önbelleği & `<= 3` GPU Katman Bütçesi:** `resolvePageBaseDimensions` ölçeksiz sayfa boyutlarını `WeakMap<HTMLElement, PageBaseDimensions>` içinde önbelleğe alır. `ensureShadowZoomLayoutStyle` opak `#ffffff !important` sayfa arka planı, `:not([data-formatiq-zoom-active="true"])` üzerinde `will-change: auto !important` ve yalnızca `[data-formatiq-zoom-active="true"]` üzerinde `will-change: transform !important; backface-visibility: hidden;` uygular. Jest süresince `setZoomActivePages(..., 1)` görünür `<= 3` sayfayı GPU'ya terfi ettirir; bitişte `clearZoomActivePages` ile temizler.
  - **60fps rAF Birleştirilmiş Doğrudan Ölçekleme (`useSmoothZoom.ts`):** `.rdv-pages` üzerinde `touch-action: pan-x pan-y` ve `overscroll-behavior: contain` tanımlıdır. `ZoomGestureSession` (`beginZoomSession` / `applyZoomFrame`) jest başında tek ölçüm yapıp kare içinde sıfır DOM okuması ve sıfır `gap`/`padding` mutasyonu ile `scalePageBoxes` + O(1) `computeDirectZoomScrollTarget` uygular. `handleTouchMove` tek rAF ile birleştirilir; `setZoomPercent` `100ms` throttle edilir ve `React.memo(ViewerToolbar)` ile araç çubuğu izole edilir.
  - **Araç Çubuğu, Sayfa Kilidi & Tam Ekran:** `@container` tabanlı `h-12` `ViewerToolbar`, `.rdv-content` sol üstünde (`top-3 left-3`) `"Genişliğe Sığdır"` butonu, 700ms `ProgrammaticPageLock`, `%100` zoom yeniden boyutlandırma ölçümü, View Transitions tam ekran geçişi ve her zaman beyaz `.rdv-paginated-document` (`color-scheme: light`).
