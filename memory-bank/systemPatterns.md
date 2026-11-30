# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, Web Worker destekli OpenXML ayrıştırma ve onarım motoruna sahip, Zustand durum yönetimiyle ve Rust/WASM tabanlı `@extend-ai/react-docx` önizleyiciyle desteklenen bir Live Studio mimarisidir. Sunucu, backend API, yapay zekâ ve PDF/Markdown dışa aktarma bağımlılıkları bulunmamaktadır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              React 19 + Vite Live Studio                               │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel            │  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Masaüstü: Akıcı Genişlik   │  │  - DocumentUploadArea (Minimal Dropzone)       │  │
│  │    Animasyonu (Zero-Reflow)   │  │  - Kompakt Üst Doküman Araç Çubuğu (Fix+İndir)│  │
│  │  - Mobil: %100 Tam Ekran      │  │  - AuditTabsNav (Alt Çizgi Sekme Çubuğu)       │  │
│  │  - Sayfa Yapısı & Marjlar     │  │  - AuditIssuesList (İnce Çizgili Satırlar)     │  │
│  │  - Gövde Tipografisi & Dipnot │  │  - MetricsComparison (Tabular Karşılaştırma)   │  │
│  │  - H1-H4 Başlık Formatları    │  │  - DocxViewer (@extend/docx-viewer UI Kabuğu)  │  │
│  │  - Sayfa Numaralandırma       │  │    * Keep-Alive Montaj & Kaydırma Koruma     │  │
│  │  - Tablo, Şekil & Alıntılar   │  │    * Her Zaman Beyaz A4 Kağıt (`light` tema)   │  │
│  │  - Kelime Sınırları           │  │  - Footer (Sağ panel aşağı kaydırınca görünür) │  │
│  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼──────────────────────────────────────────▼────────────────────────┐  │
│  │              Zustand Store (useDocumentStore) + persist(localStorage)             │  │
│  │              - ruleForm (localStorage'a kaydedilir, oturumlar arası kalıcı)       │  │
│  │              - isDesktopRulePanelCollapsed, isRulePanelOpen                       │  │
│  │              - docxSource, fileDetails, fixedDocxBlob (yalnızca RAM'de tutulur)   │  │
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
* **`headingClassifier.ts`**: Parser ve AutoFixer tarafından ortak kullanılan `classifyHeadingCase` (Türkçe Title Case bağlaç duyarlı kontrol), `detectHeadingLevel`, `collectVisibleParagraphRuns` (`w:del` / `w:moveFrom` hariç tutma) ve `isProtectedRun` yardımcıları.
* **`openXmlParser.ts`**: Word (.docx) arşivindeki XML dosyalarını açar; `word/_rels/document.xml.rels` üzerinden üst/altbilgi `PAGE` alanlarını (`<w:jc>`, `<w:ptab>`, `<w:tab/>`) ve sayfa numarası stilini kesin olarak çözer. Gövde paragrafları ve run'lar için `typographyConsistency` (`allBody` ve kapak hariç `excludingFirstPage`) dağılımlarını çıkarır. Tablolarda hem `w:tblBorders` hem `w:tcBorders` dikey kenarlıklarını tarar.
* **`styleResolver.ts`**: Stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) çözümler.
* **`units.ts` & `DocxZip.ts`**: OpenXML birim dönüşümleri ve JSZip sarmalayıcısı.

### C. Auditor Katmanı (`src/core/auditor/`)
* **`marginChecker.ts`**: Kağıt boyutu, yönelim, 4 kenar boşluğu, cilt payı (`gutter`) ve üst/altbilgi mesafeleri.
* **`typographyChecker.ts`**: Baskın değerlerin yanı sıra `typographyConsistency` üzerinden kural dışı tekil paragraf ve run'ları (`karışık font`, `farklı punto`, `farklı satır aralığı`, `farklı girinti/hizalama`) örnek metinle raporlar. Dipnot ve blok alıntılar tekil parametre girildiğinde de denetlenir.
* **`headingChecker.ts`**: H1–H4 başlık düzeyleri için boyut, kalınlık (true/false), italik (true/false), Türkçe Title Case / BÜYÜK HARF, hizalama, önce/sonra boşluk ve sayfa sonu denetimleri.
* **`numberingChecker.ts`**: Sayfa numarası konumu (`top/bottom` + `left/center/right`), biçim stili ve ilk sayfada gizleme denetimi.
* **`visualsChecker.ts`**: Tablo dikey kenarlıkları, tablo yazı boyutu, tablo/şekil başlık puntosu ve başlık konumu denetimi.
* **`contentChecker.ts`**: Toplam kelime sınırları (min/max).

### D. Auto-Fixer Katmanı (`src/core/autofixer/`)
* **`docxAutoFixer.ts`**: Orijinal `.docx` içindeki XML düğümlerini ECMA-376 çocuk sıralamasına (`SECTPR_SEQUENCE`, `PPR_SEQUENCE`) sadık kalarak günceller:
  - **Karışık Font Onarımı:** İzin verilen font listesi dışında kalan tüm run'ları `allowedFonts[0]` fontuna çevirirken izinli fontları korur.
  - **Başlık Dönüşümleri:** `uppercase` (`toTurkishUpper`) ve `title_case` (`toTurkishTitleCase`), `bold`/`italic`, önce/sonra boşluk ve `page_break_before` tüm düzeylerde uygulanır.
  - **Cilt Payı & Girinti:** `<w:pgMar w:gutter="..."/>` ve `Normal` stili `w:firstLine` güncellenir.
  - **Tablolar:** Dikey çizgi yasağında hem `w:tblBorders` hem `w:tcBorders` temizlenir; tam kenarlık istendiğinde eksik kenarlıklar tamamlanır.
  - **Sayfa Numaralandırma:** `<w:pgNumType w:fmt="..."/>`, `<w:titlePg/>`, `word/_rels/document.xml.rels`, `[Content_Types].xml` ve `header_formatiq.xml` / `footer_formatiq.xml` (`PAGE` alanı) ile sayfa numarası konumu, stili ve ilk sayfada gizleme uçtan uca onarılır.

---

## 2. UI ve Önizleme Mimarisi
* **Extend UI `@extend/docx-viewer` Kabuğu (`src/components/extend/docx-viewer.tsx` & `DocxDocumentViewer.tsx`):** `@extend-ai/react-docx` çekirdeği üzerinde `useDocxEditor`, `useDocxPageThumbnails`, `useDocxPagination` ve `DocxEditorViewer` ile açık kaynaklı tam önizleme kabuğu sunar (sayfa küçük önizleme çekmecesi, sayfalama, zoom, tam ekran, indirme).
* **Her Zaman Beyaz A4 Kağıt Semantiği:** Ana arayüz koyu modda (`dark`) olsa dahi önizleme `initialDocumentTheme: 'light'` ve `pageBackgroundColor="#ffffff"` ile kilitlenir; böylece Word paragraf gölgelendirmeleri (`w:shd`) koyu gri kutulara dönüşmez.
* **Keep-Alive Sekme Kalıcılığı (`DocumentAuditView.tsx`):** `Belge Önizleme` sekmesi bir kez açıldığında (`hasOpenedPreview`) belge RAM/WASM belleğinden düşürülmez (`block`/`hidden` katmanı + `isActive` ile kaydırma konumu koruma); sekmeler arası geçişte yeniden yükleme yapılmaz.
* **Akıcı Panel Animasyonu & Sade Masaüstü Tasarımı:** Masaüstü kural paneli (`App.tsx`) `w-80 lg:w-[21.5rem] ↔ w-0` genişlik geçişi (`cubic-bezier(0.22, 1, 0.36, 1)`) ve sabit genişlikli iç konteyner (`translateX` + `opacity`) ile sağ çalışma alanını iç metni kırmadan senkronize büyütüp küçültür. Tüm arayüz nötr `zinc` paleti, kompakt `h-7`/`h-8` kontroller ve ince ayırıcı çizgili satırlarla tasarlanmıştır.
* **Tekil Scroll ve Footer:** Sağ çalışma alanı `min-h` yüksekliğini doldurduğundan Footer barı yalnızca aşağı kaydırıldığında görünür.
