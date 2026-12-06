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
│  │  - 02 Gövde Tipografisi       │  │  - AuditIssuesList (01–06 Kategori Etiketleri)│  │
│  │  - 03 H1-H4 Başlık Formatları │  │  - MetricsComparison (01–06 Adetli Dağılımlar) │  │
│  │  - 04 Sayfa Numaralandırma    │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker) │  │
│  │  - 05 Tablo, Şekil & Alıntı   │  │    └─ DocxDocumentViewer (PaginatedDocument)   │  │
│  │  - 06 Kelime Sınırları        │  │       * ViewerToolbar (@container h-12)        │  │
│  │                               │  │       * applyGeometricPageScale (Sıfır Reflow) │  │
│  │                               │  │       * useSmoothZoom + Sol Üst Genişliğe Sığdır│ │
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

### C. Auditor Katmanı (`src/core/auditor/`) & `01–06` Kategori Tutarlılığı
* **Dağılım Biçimlendirme & Orantılı Ciddiyet (`distributionFormatter.ts`):** `fromTypographyDistribution`, `formatCountedValues`, `resolveProportionalSeverity` ve `summarizeHeadingProfiles` tüm denetleyiciler ile Değerler Tablosu arasında tek kaynak (single source of truth) oluşturur; baskın değerin tekil aykırılıkları maskelemesini önler.
* **Eşitlenmiş `01–06` Kategorileri:** `RuleBuilderPanel`, `AuditIssueCard` (`CATEGORY_LABELS`) ve `MetricsComparison` aynı 6 kategoriyi kullanır: `01 · Sayfa Yapısı ve Boşluklar` (`margins`), `02 · Gövde Tipografisi ve Dipnot` (`typography`), `03 · Başlık Formatları (H1–H4)` (`headings`), `04 · Sayfa Numaralandırma` (`page_numbering`), `05 · Tablo, Şekil ve Blok Alıntı` (`visuals`), `06 · Kelime Sınırı` (`content`).
* **`marginChecker.ts`**: `fileInfo.sectionSetupConsistency` üzerinden (`protect_first_page` aktifse `excludingFirstSection`, değilse `allSections`) kağıt boyutu, yönelim ve tüm 7 kenar boşluğunu (`left`, `right`, `top`, `bottom`, `header`, `footer`, `gutter`) çok bölümlü olarak denetler; tek bölümlük aykırılıkları `resolveProportionalSeverity` ve `formatCountedValues(..., 'bölüm')` ile bildirir.
* **`typographyChecker.ts`**: Gövde tipografisinde `formatCountedValues(fromTypographyDistribution(...), ..., 'paragraf')` ile tüm farklı değerleri adetleriyle raporlar (aralık kuralı aykırılıkları dahil); dipnot (`sizeDistribution`, `lineSpacingDistribution`) ve blok alıntı (`sizeDistribution`, `lineSpacingDistribution`, `leftIndentDistribution`) dağılımlarında tek aykırı öğede dahi kesin adetli `'warning'` üretir. Dipnot ve blok alıntı satır aralığı toleransı (`0.06`) gövdeyle hizalıdır; blok alıntı maddeleri `'visuals'` kategorisinde raporlanır.
* **`headingChecker.ts`**: H1–H4 düzeylerindeki tüm 8 kuralda `.filter()` ile tüm ihlalleri toplar; `resolveProportionalSeverity`, kesin ihlal adetleri ve `formatCountedValues` kullanır; `page_break_before?.exact === false` kuralı için yasaklı sayfa sonu denetimini (`heading_l${level}_page_break_forbidden_error` / `heading_l${level}_page_break_ok`) işletir.
* **`numberingChecker.ts`**: Sayfa numarası konumu (`top/bottom` + `left/center/right`), biçim stili ve `hide_on_first_page` denetimi (`exact === true` için ilk sayfada gizleme; `exact === false` için ilk sayfada görünürlük kontrolü).
* **`visualsChecker.ts`**: Tablo dikey kenarlık adetleri (`withVerticalBordersCount`/`withoutVerticalBordersCount`), `fontSizeDistribution`, tablo/şekil `captionSizeDistribution` ve `captionPositionCounts` (`above`/`below`/`missing`) denetimlerini yürütür; başlık kuralı aktifken belge içinde başlık bulunmazsa `table_caption_missing_warn` / `figure_caption_missing_warn` üretir.
* **`contentChecker.ts`**: Toplam kelime sınırları (min/max).

### D. Auto-Fixer Katmanı (`src/core/autofixer/`) & Canlı Düzeltilmiş Denetim
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`**: Orijinal `.docx` içindeki XML düğümlerini ECMA-376 çocuk sıralamasına (`SECTPR_SEQUENCE`, `PPR_SEQUENCE`, `RPR_SEQUENCE`, `TBLPR_SEQUENCE`) sadık kalarak günceller:
  - Ortak `isBlockQuoteParagraph` ile asılı girintili Kaynakça/liste girişlerinin blok alıntı olarak ezilmesini önler.
  - Tek sayfalık belgelerde kapak sayfası koruması (`coverEndIdx >= directBodyParagraphs.length`) ile belge gövdesinin yanlışlıkla tamamen kapak sayılmasını engeller.
  - `firstLineIndentCm: 0` kuralında hem `styles.xml` hem gövde paragraflarına açık `w:firstLine="0"` yazarak kalıtsal girintileri kesin sıfırlar.
  - Başlık `page_break_before: false` kuralında hem `styles.xml` hem paragraf `pPr` içine `<w:pageBreakBefore w:val="0"/>` uygular ve öncesindeki manuel `<w:br w:type="page"/>` kırılmalarını temizler.
  - Tablo biçimlendirmesinde hücre bazında kalıtsal stil font çözümlemesi yaparak özel hücre stillerinin gövde/tablo font kuralını bozmasını önler.
  - Marj/cilt payı, karışık font onarımı, Türkçe Title Case/BÜYÜK HARF, açık `w:val="0"` ile kalıtsal bold/italic kapatma, tablo `tblBorders`/`tcBorders`, güvenli bitişik tablo/şekil başlığı taşıma, dipnot `w:id > 0` korumalı onarım ve mevcut üst/altbilgi metinlerini/kapak logosunu koruyan kayıpsız sayfa numaralandırma sağlar.
* **Tek Turlu Düzeltme + Yeniden Ayrıştırma (`docx.worker.ts` + `useDocumentStore.ts` + `DocumentAuditView.tsx`):** `docx.worker.ts` içinde `autoFixDocx` tamamlanır tamamlanmaz üretilen `fixedArrayBuffer` aynı Worker turunda `parseDocxFile` ile yeniden ayrıştırılıp `reparsed` alanında döner. `DocumentAuditView.tsx` üzerindeki `Orijinal` / `Düzeltilmiş` geçiş çubuğu Rapor ve adetli tam dağılımlı Değerler Tablosunu canlı hesaplar.

---

## 2. Tasarım Sistemi, Yükleme Yaşam Döngüsü ve Önizleme Mimarisi
* **Mürekkep Laciverti & Sıcak Arduvaz Paleti (`public/favicon.svg`, `index.html`, `src/index.css`, `Navbar.tsx` ve tüm arayüz bileşenleri):** Mat mürekkep laciverti (`#1E3A5F`, koyu temada `#264A78`), Tailwind v4 `@theme` `--color-ink-*` tokenları, `#F7F8FA`/`#0C1017` yüzeyler, sadeleştirilmiş mobil üst bar (`40×40px` köşe rozetli ikon `Kurallar` butonu), senkron kontrollü `LegalModal` ve `prefers-reduced-motion` korumalı `.formatiq-viewer-transition` View Transitions kuralları.
* **Aşamalı Türkçe Yükleme Yaşam Döngüsü & `.docx` Doğrulama (`useDocumentStore.ts`, `DocumentUploadArea.tsx`, `DocumentAuditView.tsx`):** `uploadPhase: 'idle' | 'reading' | 'analyzing'` akışı, yalnızca `.docx` kabulü, kapatılabilir inline Türkçe hata banner'ı (`0` `alert()`) ve üst konumlu tema uyumlu yükleme kartları (`PreviewLoadingFallback`).
* **Adetli Değerler Tablosu (`MetricsComparison.tsx` + `DocumentAuditView.tsx`):** `01`–`06` grup alt başlıkları altında RuleBuilder'daki tüm **29 kural alanı** karşılaştırılır; `buildNumericMetricRow` (`ValueCountItem<number>[]` + `unitNoun`) ve `buildHeadingLevelRow` (`summarizeHeadingProfiles` + `page_break_before: false`) ile orantılı durum ve tüm farklı değerler adetleriyle sunulur; dipnot satır aralığı toleransı `0.06` olarak hizalıdır.
* **Paylaşımlı Tekil WASM Worker & Anında rAF Ön-Isıtma (`DocxPreviewProvider.tsx`, `DocumentAuditView.tsx`):** Tek `<DocxPreviewProvider>` hem `Orijinal` hem `Düzeltilmiş` slotları için tek WASM Worker paylaşır (`HasSharedDocxodusProviderContext`); belge yüklendiğinde anında `requestAnimationFrame` ile `warmDocxodusRuntime()` tetiklenir.
* **Özel `PaginatedDocument` Önizleyici, Geometrik 2D Ölçekleme & Sol Üst "Genişliğe Sığdır" (`DocxDocumentViewer.tsx`, `ViewerToolbar.tsx`, `useSmoothZoom.ts`, `viewerDomUtils.ts`):**
  - **Doğrudan Çekirdek Entegrasyonu & Sıfır Reflow:** `<MemoizedPaginatedDocument scale={1} />` sabitlenerek sayfa içi kelime/satır düzeni asla yeniden akıtılmaz. `applyGeometricPageScale` (`viewerDomUtils.ts`) CSS `zoom` değerini temizler, 2D `transform: scale(...)` ve telafi edici `margin-right`/`margin-bottom` `!important` uygular (`[inert]` atlanır, shadow/light DOM çift dolaşımı önlenir). `ensureShadowZoomLayoutStyle` `margin-top/left: 0 !important`, `transform-origin: top left` ve `will-change: auto !important` uygular.
  - **`@container` Tabanlı `ViewerToolbar` & Sol Üst "Genişliğe Sığdır":** Tek satır `h-12` araç çubuğu (`@container` kırılımları, gruplanmış `−` | `+` zoom, serbest düzenlenebilir `16px` mobil sayfa girişi, `#1E3A5F` indir butonu). `%100` dışındaki yakınlaştırmalarda yüzen `"Genişliğe Sığdır"` butonu `.rdv-content` içinde `<ViewerToolbar />` hemen altında sol üst (`top-3 left-3`) köşede gösterilir.
  - **60fps Odak Noktalı `useSmoothZoom` & Sabit Boşluk:** `%50`–`%250` göreceli zoom, 160ms rAF `easeOutCubic`, GPU önizleme sırasında ters ölçekli `14px` boşluk ve `16px` dolgu, `useLayoutEffect` içinde `clearPreviewTransform()` → `applyGeometricPageScale` (`anchor` null iken dahil) → `getBoundingClientRect()` → odak noktalı kaydırma kilidi, `Ctrl/Cmd + Wheel` ve iki parmak pinch-to-zoom.
  - **Sayfa Kilidi, Tema Uyumlu Yükleme & View Transitions Tam Ekran:** 700ms `ProgrammaticPageLock` (`shouldAcceptVisiblePage`), üst konumlu tema uyumlu yükleme yüzeyi, `%100` zoom yeniden boyutlandırma ölçümü, View Transitions tam ekran (CSS fallback + ESC + orantılı scroll geri yükleme), `#` çapa scroll kilidi, keep-alive scroll geri yükleme ve her zaman beyaz `.rdv-paginated-document` (`color-scheme: light`).
