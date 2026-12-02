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
│  │  - 03 H1-H4 Başlık Formatları │  │  - MetricsComparison (01–06 Gruplu 29 Alan)    │  │
│  │  - 04 Sayfa Numaralandırma    │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker) │  │
│  │  - 05 Tablo, Şekil & Alıntı   │  │    └─ DocxDocumentViewer (PaginatedDocument)   │  │
│  │  - 06 Kelime Sınırları        │  │       * ViewerToolbar (Tek Satır Mobil ≤286px) │  │
│  │                               │  │       * useSmoothZoom (60fps Odak + Pinch)     │  │
│  │                               │  │       * Türkçe A4 İskelet & View Transitions   │  │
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
* **`headingClassifier.ts`**: Parser ve AutoFixer tarafından ortak kullanılan `classifyHeadingCase` (Türkçe Title Case bağlaç duyarlı kontrol), `detectHeadingLevel`, `collectVisibleParagraphRuns` (`w:del` / `w:moveFrom` hariç tutma), `isProtectedRun`, `hasPrecedingPageBreak` ve `getDirectChildElement` yardımcıları.
* **`styleResolver.ts`**: Stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) çözümler. `<w:docDefaults>`, `<w:style>`, `<w:pPr>` ve `<w:rPr>` düğümlerinde `getDirectChildElement` kullanarak tablo koşullu stilleri (`<w:tblStylePr>`) ve revizyon geçmişinin (`<w:pPrChange>`, `<w:rPrChange>`) temel paragraf/run stillerini ezmesini önler; `styleId` çakışmasında paragraf stillerine öncelik verir ve stil punto bilgisini kullanarak `exact`/`atLeast` satır aralığını çözer.
* **`openXmlParser.ts`**: Word (.docx) arşivindeki XML dosyalarını açar; `word/_rels/document.xml.rels` üzerinden üst/altbilgi `PAGE` alanlarını (`<w:jc>`, `<w:ptab>`, `<w:tab/>`) ve sayfa numarası stilini kesin olarak çözer.
  - `w:lineRule="exact"` / `"atLeast"` satır aralığı çarpanını sabit `240` yerine etkin paragraf/stil puntosu (`effectiveFontSizePt * 20` twips) üzerinden hesaplar (`auto` için `twipsToLineMultiplier` korunur).
  - Başlık italik tespitini (`isHeadingItalic`) son run yerine görünür korumasız run'lar üzerindeki ağırlıklandırılmış `italicCharWeight` / `nonItalicCharWeight` karşılaştırmasıyla belirler.
  - Tablo ve şekil başlık puntolarını ayrı sayaçlarda (`tableCaptionSizeCharCount`, `figureCaptionSizeCharCount`) toplar.
  - Blok alıntılarda ilk öğe yerine tüm tespit edilen blok alıntılar üzerinden baskın `fontSizePt`, `lineSpacing`, `leftIndentCm` ve `italic` değerlerini agregasyon ile üretir.
* **`units.ts` & `DocxZip.ts`**: OpenXML birim dönüşümleri ve `fflate` tabanlı hafif ZIP sarmalayıcısı.

### C. Auditor Katmanı (`src/core/auditor/`) & `01–06` Kategori Tutarlılığı
* **Eşitlenmiş `01–06` Kategorileri:** `RuleBuilderPanel`, `AuditIssueCard` (`CATEGORY_LABELS`) ve `MetricsComparison` aynı 6 kategoriyi kullanır: `01 · Sayfa Yapısı ve Boşluklar` (`margins`), `02 · Gövde Tipografisi ve Dipnot` (`typography`), `03 · Başlık Formatları (H1–H4)` (`headings`), `04 · Sayfa Numaralandırma` (`page_numbering`), `05 · Tablo, Şekil ve Blok Alıntı` (`visuals`), `06 · Kelime Sınırı` (`content`).
* **`marginChecker.ts`**: Kağıt boyutu, yönelim, 4 kenar boşluğu, cilt payı (`gutter`) ve üst/altbilgi mesafeleri.
* **`typographyChecker.ts`**: Baskın değerlerin yanı sıra `typographyConsistency` üzerinden kural dışı tekil paragraf ve run'ları (`karışık font`, `farklı punto`, `farklı satır aralığı`, `farklı girinti/hizalama`) örnek metinle raporlar; dipnot ve blok alıntı satır aralığı toleransı (`0.06`) gövdeyle hizalanmıştır. Blok alıntı denetim maddeleri (`blockquote_none_info`, `blockquote_format_diff`, `blockquote_format_ok`) RuleBuilder 05. bölümle eşleşecek şekilde `'visuals'` kategorisinde raporlanır.
* **`headingChecker.ts`**: H1–H4 başlık düzeyleri için boyut, kalınlık (true/false), italik (true/false), Türkçe Title Case / BÜYÜK HARF, hizalama, önce/sonra boşluk ve sayfa sonu denetimleri.
* **`numberingChecker.ts`**: Sayfa numarası konumu (`top/bottom` + `left/center/right`), biçim stili ve `hide_on_first_page` denetimi (`exact === true` için ilk sayfada gizleme; `exact === false` "İlk Sayfada Göster" kuralı için `hasNumberOnFirstPage === false` olduğunda `page_number_first_page_hidden_warn` uyarısı).
* **`visualsChecker.ts`**: Tablo dikey kenarlıkları, tablo yazı boyutu, birbirinden bağımsız tablo/şekil başlık puntosu (`table_caption_font_size_*`, `figure_caption_font_size_*`) ve başlık konumu denetimi.
* **`contentChecker.ts`**: Toplam kelime sınırları (min/max).

### D. Auto-Fixer Katmanı (`src/core/autofixer/`) & Canlı Düzeltilmiş Denetim
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`**: Orijinal `.docx` içindeki XML düğümlerini ECMA-376 çocuk sıralamasına (`SECTPR_SEQUENCE`, `PPR_SEQUENCE`, `RPR_SEQUENCE`, `TBLPR_SEQUENCE`) sadık kalarak günceller (marj/cilt payı, karışık font onarımı, Türkçe Title Case/BÜYÜK HARF, açık `w:val="0"` ile kalıtsal bold/italic kapatma, tablo `tblBorders`/`tcBorders`, güvenli bitişik tablo/şekil başlığı taşıma, dipnot `w:id > 0` korumalı onarım, blok alıntı, mevcut üst/altbilgi metinlerini ve kapak logosunu koruyan kayıpsız sayfa numaralandırma).
* **Tek Turlu Düzeltme + Yeniden Ayrıştırma (`docx.worker.ts` + `useDocumentStore.ts` + `DocumentAuditView.tsx`):** `docx.worker.ts` içinde `autoFixDocx` tamamlanır tamamlanmaz üretilen `fixedArrayBuffer` aynı Worker turunda `parseDocxFile` ile yeniden ayrıştırılıp `reparsed` alanında döner. `useDocumentStore` bunu doğrudan `fixedFileDetails` ve `fixedDocumentText` içine kaydeder (`migratePersistedRuleForm` ile eski `captionFontSizePt` kayıtları otomatik taşınır); `DocumentAuditView.tsx` üzerindeki `Orijinal` / `Düzeltilmiş` geçiş çubuğu Rapor ve **29 alanlık** gruplu ölçüm tablosunu canlı hesaplar.

---

## 2. Tasarım Sistemi, Yükleme Yaşam Döngüsü ve Önizleme Mimarisi
* **Mürekkep Laciverti & Sıcak Arduvaz Paleti (`public/favicon.svg`, `index.html`, `src/index.css`, `Navbar.tsx` ve tüm arayüz bileşenleri):**
  - Logo ikonu eski parlak mavi gradyan yerine mat mürekkep laciverti (`#1E3A5F`, koyu temada `#264A78` + `ring-1 ring-inset ring-white/15`) kullanır.
  - `src/index.css` içinde Tailwind v4 `@theme` `--color-ink-*` tokenları, `#F7F8FA`/`#141A23` (açık) ve `#0C1017`/`#E6ECF5` (koyu) sayfa yüzeyleri, `--rdv-background` (`#eceff4` / `#151b26`) önizleme tuvali ve `prefers-reduced-motion` korumalı `.formatiq-viewer-transition` View Transitions kuralları tanımlıdır.
  - Tüm bileşenlerde (Navbar, App, Footer, ThemeToggle, Button, LegalTabsNav, RuleBuilderPanel + 6 kural formu, SwitchToggle, Audit bileşenleri) `zinc-*`, `#1d4ed8`, `#fafafa`/`#09090b` ve eski `.rdv-toolbar-*` override'ları tamamen temizlenmiştir.
* **Senkron Kontrollü `LegalModal` (`App.tsx` + `LegalModal.tsx`):** `activeDocId` ve `onSelectDocId` doğrudan `App.tsx` üzerinden kontrollü bağlanır (geri uyumlu uncontrolled fallback korunur); böylece modal açılışında 1 karelik `KVKK` sıçraması yaşanmaz.
* **Aşamalı Türkçe Yükleme Yaşam Döngüsü & `.docx` Doğrulama (`useDocumentStore.ts`, `DocumentUploadArea.tsx`, `DocumentAuditView.tsx`):**
  - `uploadPhase: 'idle' | 'reading' | 'analyzing'` durumu ile dosya seçildiğinde önce `'reading'` (`"Belge yükleniyor..."`) aşamasında `file.arrayBuffer()` okunur, UI'ın boyanması için bir `requestAnimationFrame` beklenir, ardından `'analyzing'` (`"Belge işleniyor..."`) aşamasında `AuditService.parseDocx(buffer)` çalışır (`file.name` korunur; `finally` ve `resetDocument` içinde `'idle'` olarak sıfırlanır).
  - `isUploading` süresince tıklama, sürükle-bırak ve dosya seçici kilitlenir; otomatik düzeltme sırasında da `"Belge işleniyor..."` etiketi gösterilir.
  - Dosya seçici yalnızca `.docx` kabul eder; `.doc` veya bozuk/şifreli dosyalarda `docxSource` sıfırlanıp store `errorMessage` üzerinden kapatılabilir Türkçe uyarı kutusu gösterilir (`0` `alert()`).
* **Gruplu Ölçümler (`MetricsComparison.tsx` + `DocumentAuditView.tsx`):** Yatay kaydırılabilir tablo içinde `01`–`06` grup alt başlıkları altında RuleBuilder'daki tüm **29 kural alanı** karşılaştırılır.
* **Paylaşımlı Tekil WASM Worker & Anında rAF Ön-Isıtma (`DocxPreviewProvider.tsx`, `DocumentAuditView.tsx`):** `DocumentAuditView.tsx` içinde tek bir tembel `<DocxPreviewProvider>` `<Suspense>` içinde hem `Orijinal` hem `Düzeltilmiş` önizleyici slotlarını sararak tek WASM Worker paylaşımı sağlar (`HasSharedDocxodusProviderContext`). Belge yüklendiğinde anında `requestAnimationFrame` ile `DocxPreviewProvider`, `warmDocxodusRuntime()` ve `DocxDocumentViewer` ön-ısıtılır.
* **Özel `PaginatedDocument` Önizleyici, 60fps Odak Noktalı Zoom & Tam Ekran (`DocxDocumentViewer.tsx`, `ViewerToolbar.tsx`, `useSmoothZoom.ts`, `viewerDomUtils.ts`):**
  - **Doğrudan Çekirdek Entegrasyonu:** `DocxDocumentViewer.tsx` hazır `<DocumentViewer />` yerine doğrudan `useDocxodusRuntime` + `PaginatedDocument` + `DocxodusProvider` + `PaginationMode.Paginated` kullanır (`layoutToken` kullanılmaz, paylaşımlı provider korunur, `File`/`Blob`/`ArrayBuffer` senkron başlatılır, eski istekler iptal edilir).
  - **Tek Satır Mobil `ViewerToolbar`:** `flex-nowrap` + `h-11` yerleşiminde 480px altında `≤ 286px` toplam genişlikle (İndir butonu ve 3 basamaklı sayfa sayısı dahil) 320px–360px ekranlara taşmadan sığar. Sayfa numarası kutusu odaklanınca seçilir, `""` olarak silinebilir, `Enter`/`blur` ile onaylanır, `Escape` ile iptal edilir (`16px` mobil font); zoom `−`/`%` (`Genişliğe Sığdır`)/`+`, tam ekran ve opsiyonel `#1E3A5F` indir butonu içerir.
  - **60fps Odak Noktalı `useSmoothZoom`:** `%50`–`%250` göreceli zoom (`%100` = Sayfa Genişliğine Sığdır), 160ms rAF `easeOutCubic` interpolasyonu (`prefers-reduced-motion`'da anında), `PaginatedDocument`'ın `useLayoutEffect`'i ile hizalı senkron `useLayoutEffect` odak noktalı kaydırma kilidi, `Ctrl/Cmd + Wheel` imleç odak zoom ve iki parmak mobil pinch-to-zoom.
  - **Saf DOM Yardımcıları (`viewerDomUtils.ts`):** Sıfır React/CSS bağımlılığı; `[inert]` düğümlerini atlayan iç içe `ShadowRoot` sayfa araması (`findPageElement`), `parseAndClampPageInput` ve yerel `scrollIntoView` kullanmadan yalnızca `.rdv-pages` içinde kaydıran `scrollToPageNumber` (sayfa 1 için `top: 0`, sayfa ≥ 2 için inset ofseti).
  - **Türkçe A4 İskelet, Sabit Dış Yükseklik & View Transitions Tam Ekran:** 180ms fade-out Türkçe A4 yükleme katmanı (`"Önizleme motoru yükleniyor..."` → `"Belge işleniyor..."` + `~N sayfa` → `"Sayfa düzeni hazırlanıyor..."`, 0 İngilizce metin), zoom sırasında kilitlenen `%100` tek sayfa dış yüksekliği, örnek başına `formatiq-viewer-transition` View Transitions tam ekran (CSS fallback + ESC + orantılı scroll geri yükleme), `#` çapa scroll kilidi, keep-alive scroll geri yükleme ve her zaman beyaz `.rdv-paginated-document` (`color-scheme: light`).
