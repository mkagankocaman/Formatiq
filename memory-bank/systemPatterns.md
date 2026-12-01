# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, Web Worker destekli OpenXML ayrıştırma ve onarım motoruna sahip, Zustand durum yönetimiyle ve MIT lisanslı WASM tabanlı paylaşımlı tekil Worker mimarili `react-docxodus-viewer/viewer` önizleyicisiyle desteklenen, mobil odaklı (mobile-first) bir Web Studio mimarisidir. Sunucu, backend API, yapay zekâ ve PDF/Markdown dışa aktarma bağımlılıkları bulunmamaktadır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              React 19 + Vite Live Studio                               │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel            │  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Mobil: %100 Tam Ekran      │  │  - DocumentUploadArea (.docx + inline hata)    │  │
│  │    (44px / 16px Formlar)      │  │  - Mobil Odaklı Belge & Orijinal/Düzeltilmiş   │  │
│  │  - Masaüstü: Akıcı Genişlik   │  │    Canlı Rapor/Ölçüm Geçiş Çubuğu              │  │
│  │    Animasyonu (Zero-Reflow)   │  │  - AuditTabsNav (Eşit 3'lü Mobil Sekme Barı)  │  │
│  │  - 01 Sayfa Yapısı & Marjlar  │  │  - AuditIssuesList (01–06 Kategori Etiketleri)│  │
│  │  - 02 Gövde Tipografisi       │  │  - MetricsComparison (01–06 Gruplu 27 Alan)    │  │
│  │  - 03 H1-H4 Başlık Formatları │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker) │  │
│  │  - 04 Sayfa Numaralandırma    │  │    └─ DocxDocumentViewer (`react-docxodus`)    │  │
│  │  - 05 Tablo, Şekil & Alıntı   │  │       * Tek Sayfa Boyu + İç Scroll Kilidi     │  │
│  │  - 06 Kelime Sınırları        │  │       * Tam Ekran (ESC) + Türkçe Toolbar       │  │
│  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼──────────────────────────────────────────▼────────────────────────┐  │
│  │              Zustand Store (useDocumentStore) + persist(localStorage)             │  │
│  │              - ruleForm (localStorage'a kaydedilir, oturumlar arası kalıcı)       │  │
│  │              - isDesktopRulePanelCollapsed, isRulePanelOpen, errorMessage         │  │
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
│  │  *(Worker desteklenmediğinde Main-Thread Fallback otomatik devreye girer)*         │  │
│  └──────────────────────────────────────┬────────────────────────────────────────────┘  │
│                                         │                                               │
│  ┌──────────────────────────────────────▼────────────────────────────────────────────┐  │
│  │               Saf Çekirdek Motor (Core Engine / Pure TypeScript)                  │  │
│  │  ┌────────────────────────┐ ┌────────────────────────┐ ┌────────────────────────┐  │  │
│  │  │ ruleCompiler.ts (<1ms) │ │ headingClassifier.ts   │ │ marginChecker.ts       │  │  │
│  │  ├────────────────────────┼────────────────────────┼────────────────────────┤  │  │
│  │  │ typographyChecker.ts   │ │ headingChecker.ts      │ │ numberingChecker.ts    │  │  │
│  │  ├────────────────────────┼────────────────────────┼────────────────────────┤  │  │
│  │  │ visualsChecker.ts      │ │ contentChecker.ts      │ │ scoreCalculator.ts     │  │  │
│  │  └────────────────────────┴────────────────────────┴────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Kural Derleyici (`src/core/rules/ruleCompiler.ts`)
* `compileManualRules(form: ManualRuleFormState): DocumentRules | null`: Kullanıcının reaktif form verilerini `DocumentRules` nesnesine derler. Boş alanlar `null` yapılarak "Dokunma / Denetleme" kuralı işletilir. Dipnot ayarları `visualsEnabled` bağımsız olarak doğrudan derlenir.
* `countActiveRules(form: ManualRuleFormState): number`: Aktif kural sayısını döner.

### B. Parser Katmanı (`src/core/parser/`)
* **`headingClassifier.ts`**: Parser ve AutoFixer tarafından ortak kullanılan `classifyHeadingCase` (Türkçe Title Case bağlaç duyarlı kontrol), `detectHeadingLevel`, `collectVisibleParagraphRuns` (`w:del` / `w:moveFrom` hariç tutma), `isProtectedRun` ve `getDirectChildElement` yardımcıları.
* **`styleResolver.ts`**: Stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) çözümler. `<w:docDefaults>`, `<w:style>`, `<w:pPr>` ve `<w:rPr>` düğümlerinde `getDirectChildElement` kullanarak tablo koşullu stilleri (`<w:tblStylePr>`) ve revizyon geçmişinin (`<w:pPrChange>`, `<w:rPrChange>`) temel paragraf/run stillerini ezmesini önler; `styleId` çakışmasında paragraf stillerine öncelik verir ve stil punto bilgisini kullanarak `exact`/`atLeast` satır aralığını çözer.
* **`openXmlParser.ts`**: Word (.docx) arşivindeki XML dosyalarını açar; `word/_rels/document.xml.rels` üzerinden üst/altbilgi `PAGE` alanlarını (`<w:jc>`, `<w:ptab>`, `<w:tab/>`) ve sayfa numarası stilini kesin olarak çözer.
  - `w:lineRule="exact"` / `"atLeast"` satır aralığı çarpanını sabit `240` yerine etkin paragraf/stil puntosu (`effectiveFontSizePt * 20` twips) üzerinden hesaplar (`auto` için `twipsToLineMultiplier` korunur).
  - Başlık italik tespitini (`isHeadingItalic`) son run yerine görünür korumasız run'lar üzerindeki ağırlıklandırılmış `italicCharWeight` / `nonItalicCharWeight` karşılaştırmasıyla belirler.
  - Tablo ve şekil başlık puntolarını ayrı sayaçlarda (`tableCaptionSizeCharCount`, `figureCaptionSizeCharCount`) toplar.
  - Blok alıntılarda ilk öğe yerine tüm tespit edilen blok alıntılar üzerinden baskın `fontSizePt`, `lineSpacing`, `leftIndentCm` ve `italic` değerlerini agregasyon ile üretir.
* **`units.ts` & `DocxZip.ts`**: OpenXML birim dönüşümleri ve JSZip sarmalayıcısı.

### C. Auditor Katmanı (`src/core/auditor/`) & `01–06` Kategori Tutarlılığı
* **Eşitlenmiş `01–06` Kategorileri:** `RuleBuilderPanel`, `AuditIssueCard` (`CATEGORY_LABELS`) ve `MetricsComparison` aynı 6 kategoriyi kullanır: `01 · Sayfa Yapısı ve Boşluklar` (`margins`), `02 · Gövde Tipografisi ve Dipnot` (`typography`), `03 · Başlık Formatları (H1–H4)` (`headings`), `04 · Sayfa Numaralandırma` (`page_numbering`), `05 · Tablo, Şekil ve Blok Alıntı` (`visuals`), `06 · Kelime Sınırı` (`content`).
* **`marginChecker.ts`**: Kağıt boyutu, yönelim, 4 kenar boşluğu, cilt payı (`gutter`) ve üst/altbilgi mesafeleri.
* **`typographyChecker.ts`**: Baskın değerlerin yanı sıra `typographyConsistency` üzerinden kural dışı tekil paragraf ve run'ları (`karışık font`, `farklı punto`, `farklı satır aralığı`, `farklı girinti/hizalama`) örnek metinle raporlar; dipnot satır aralığı toleransı (`0.06`) gövdeyle hizalanmıştır. Blok alıntı denetim maddeleri (`blockquote_none_info`, `blockquote_format_diff`, `blockquote_format_ok`) RuleBuilder 05. bölümle eşleşecek şekilde `'visuals'` kategorisinde raporlanır.
* **`headingChecker.ts`**: H1–H4 başlık düzeyleri için boyut, kalınlık (true/false), italik (true/false), Türkçe Title Case / BÜYÜK HARF, hizalama, önce/sonra boşluk ve sayfa sonu denetimleri.
* **`numberingChecker.ts`**: Sayfa numarası konumu (`top/bottom` + `left/center/right`), biçim stili ve `hide_on_first_page` denetimi (`exact === true` için ilk sayfada gizleme; `exact === false` "İlk Sayfada Göster" kuralı için `hasNumberOnFirstPage === false` olduğunda `page_number_first_page_hidden_warn` uyarısı).
* **`visualsChecker.ts`**: Tablo dikey kenarlıkları, tablo yazı boyutu, tablo/şekil başlık puntosu ve başlık konumu denetimi.
* **`contentChecker.ts`**: Toplam kelime sınırları (min/max).

### D. Auto-Fixer Katmanı (`src/core/autofixer/`) & Canlı Düzeltilmiş Denetim
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`**: Orijinal `.docx` içindeki XML düğümlerini ECMA-376 çocuk sıralamasına (`SECTPR_SEQUENCE`, `PPR_SEQUENCE`, `RPR_SEQUENCE`, `TBLPR_SEQUENCE`) sadık kalarak günceller (marj/cilt payı, karışık font onarımı, Türkçe Title Case/BÜYÜK HARF, açık `w:val="0"` ile kalıtsal bold/italic kapatma, tablo `tblBorders`/`tcBorders`, güvenli bitişik tablo/şekil başlığı taşıma, dipnot `w:id > 0` korumalı onarım, blok alıntı, mevcut üst/altbilgi metinlerini ve kapak logosunu koruyan kayıpsız sayfa numaralandırma).
* **Tek Turlu Düzeltme + Yeniden Ayrıştırma (`docx.worker.ts` + `useDocumentStore.ts` + `DocumentAuditView.tsx`):** `docx.worker.ts` içinde `autoFixDocx` tamamlanır tamamlanmaz üretilen `fixedArrayBuffer` aynı Worker turunda `parseDocxFile` ile yeniden ayrıştırılıp `reparsed` alanında döner. `useDocumentStore` bunu doğrudan `fixedFileDetails` ve `fixedDocumentText` içine kaydeder (`migratePersistedRuleForm` ile eski `captionFontSizePt` kayıtları otomatik taşınır); `DocumentAuditView.tsx` üzerindeki `Orijinal` / `Düzeltilmiş` geçiş çubuğu Rapor ve **29 alanlık** gruplu ölçüm tablosunu canlı hesaplar.

---

## 2. UI, Doğrulama ve Önizleme Mimarisi
* **Marka & Üst Bar (`Navbar.tsx`):** Logo ikonu `public/favicon.svg` ile eşleşen lacivert gradyan (`from-[#1d4ed8] to-[#0f172a]`) kullanır; `"Word (.docx) Biçim Denetimi"` alt başlığı kaldırılmıştır.
* **Senkron Kontrollü `LegalModal` (`App.tsx` + `LegalModal.tsx`):** `LegalModal` içindeki `useEffect` tab senkronizasyonu kaldırılmış, `activeDocId` ve `onSelectDocId` doğrudan `App.tsx` üzerinden kontrollü bağlanmıştır (geri uyumlu uncontrolled fallback korunur); böylece modal hangi bağlantıyla açılırsa açılsın ilk karede `KVKK` sıçraması yaşanmaz.
* **`.docx` Doğrulama & Uygulama İçi Hata Uyarısı (`useDocumentStore.ts`, `DocumentUploadArea.tsx`, `DocumentAuditView.tsx`):** Dosya seçici yalnızca `.docx` kabul eder; `.doc` veya bozuk/şifreli dosyalarda `docxSource` sıfırlanıp store `errorMessage` üzerinden kapatılabilir Türkçe uyarı kutusu gösterilir (`window.alert()` sıfırlanmıştır).
* **Gruplu Ölçümler (`MetricsComparison.tsx` + `DocumentAuditView.tsx`):** Yatay kaydırılabilir tablo içinde `01`–`06` grup alt başlıkları altında RuleBuilder'daki tüm 27 kural alanı karşılaştırılır.
* **Paylaşımlı Tekil WASM Worker & Boşta Ön-Isıtma (`DocxPreviewProvider.tsx`, `DocumentAuditView.tsx`):** `DocumentAuditView.tsx` içinde tek bir tembel `<DocxPreviewProvider>` `<Suspense>` içinde hem `Orijinal` hem `Düzeltilmiş` önizleyici slotlarını sararak tek WASM Worker paylaşımı sağlar (`HasSharedDocxodusProviderContext`). Belge yüklendiğinde `requestIdleCallback` / `setTimeout` ile `DocxPreviewProvider`, `warmDocxodusRuntime()` ve `DocxDocumentViewer` arka planda ön-ısıtılır.
* **Dinamik Tek Sayfa Yüksekliği & İç Scroll Kilidi (`DocxDocumentViewer.tsx`, `src/index.css`):**
  - `.rdv-viewer` üzerinde `--rdv-max-height: none` ayarlıdır; yükleme sırasında A4 oranından tahmin edilen yükseklik, `onPaginationComplete` ve `ResizeObserver` ile `[data-page-number="1"]` (shadowRoot veya light DOM) gerçek render yüksekliği + `.rdv-toolbar` yüksekliği + `.rdv-pages` dikey dolgusu ölçülerek dinamik olarak güncellenir.
  - `MutationObserver` ile hem light DOM hem `PaginatedDocument` `shadowRoot` içindeki `[data-page-number]` ve iç bağlantı hedeflerinin `scrollIntoView` metodu yamalanarak yalnızca `.rdv-pages.scrollTo(...)` çalıştırılır; böylece ileri/geri sayfa geçişlerinde dış `<main>` veya `window` kaymaz.
  - `showSettingsButton={false}`, `showUploadButton={false}`, `showRevisionsTab={false}`, `fitMode="page-width"` ayarlıdır; yerleşik araç çubuğuna `Tam Ekran` (`ESC` + `100dvh`) eklenmiştir ve araç çubuğu etiketleri Türkçe'ye yerelleştirilmiştir.
* **Keep-Alive & Her Zaman Beyaz A4 Kağıt:** `hasOpenedPreview` ile önizleme DOM'da tutulur (`.rdv-pages` kaydırma konumu korunur); `.formatiq-docxodus-host .rdv-paginated-document` `color-scheme: light` ile daima beyaz kâğıt kalır.
