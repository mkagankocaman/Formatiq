# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, Web Worker destekli OpenXML ayrıştırma ve onarım motoruna sahip, Zustand durum yönetimiyle desteklenen çift sütunlu bir Live Studio mimarisidir. Sunucu, backend API ve yapay zeka bağımlılıkları tamamen kaldırılmıştır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              React 19 + Vite Live Studio                               │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel (Sol)      │  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Sayfa Yapısı & Marjlar     │  │  - DocumentUploadArea (Sürükle-Bırak)          │  │
│  │  - Gövde Tipografisi          │  │  - AutoFixBanner (Canlı Düzeltme & İndirme)    │  │
│  │  - H1-H4 Başlık Formatları    │  │  - AuditTabsNav ('report' | 'metrics' | ...)   │  │
│  │  - Sayfa Numaralandırma       │  │  - AuditIssuesList (Detaylı Hata Listesi)       │  │
│  │  - Tablo & Şekil Kuralları    │  │  - MetricsComparison (Ölçüm Karşılaştırması)   │  │
│  │  - Kelime Sınırları           │  │  - DocxDocumentViewer (Split-Screen Önizleme)   │  │
│  │                               │  │  - PageLayoutSimulator (A4 Sayfa Simülatörü)   │  │
│  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼──────────────────────────────────────────▼────────────────────────┐  │
│  │              Zustand Store (useDocumentStore) + persist(localStorage)             │  │
│  │              - ruleForm (localStorage'a kaydedilir, oturumlar arası kalıcı)       │  │
│  │              - docxSource, fileDetails, fixedDocxBlob (bellek içi yönetim)        │  │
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
│  │  │ ruleCompiler.ts (<1ms) │ │ marginChecker.ts       │ │ typographyChecker.ts   │  │  │
│  │  ├────────────────────────┼────────────────────────┼────────────────────────┤  │  │
│  │  │ headingChecker.ts      │ │ numberingChecker.ts    │ │ visualsChecker.ts      │  │  │
│  │  ├────────────────────────┼────────────────────────┼────────────────────────┤  │  │
│  │  │ contentChecker.ts      │ │ scoreCalculator.ts     │ │ pdfReportExporter.ts   │  │  │
│  │  └────────────────────────┴────────────────────────┴────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Kural Derleyici (`src/core/rules/ruleCompiler.ts`)
* `compileManualRules(form: ManualRuleFormState): DocumentRules | null`: Kullanıcının reaktif form verilerini `DocumentRules` nesnesine derler. Boş alanlar `null` yapılarak "Dokunma / Denetleme" kuralı işletilir.
* `countActiveRules(form: ManualRuleFormState): number`: Gerçekten girilmiş ve aktif olan kural sayısını döner.

### B. Parser Katmanı (`src/core/parser/`)
* **`openXmlParser.ts`**: Word (.docx) dosyasını açar; `word/document.xml`, `word/styles.xml`, `word/theme/theme1.xml` ve `word/settings.xml` dosyalarını AST ağacına dönüştürür.
* **`DocxZip.ts`**: JSZip ve fflate sarmalayıcısı; dosya sıkıştırma ve arşiv okuma işlemlerini yönetir.
* **`styleResolver.ts`**: Word belgelerindeki stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) çözümler.
* **`units.ts`**: OpenXML birimleri (twips, dxa, pt, eighths of pt, mm, cm) arasında çift yönlü kesin dönüşüm sağlar.

### C. Auditor Katmanı (`src/core/auditor/`)
Saf (pure) fonksiyonlar olarak çalışır; girdi olarak `state` ve derlenmiş `rules` alır:
* **`marginChecker.ts`**: Kağıt boyutu, yönelimi ve kenar boşlukları (sol, sağ, üst, alt, cilt payı, üst/alt bilgi).
* **`typographyChecker.ts`**: Yazı tipi ailesi, izin verilen alternatifler, punto, satır aralığı, paragraf boşlukları ve girinti.
* **`headingChecker.ts`**: Tanımlanmış H1-H4 başlık düzeyleri için boyut, kalınlık, harf durumu, hizalama ve sayfa sonu denetimleri.
* **`numberingChecker.ts`**: Sayfa numarası konumu, biçim stili ve ilk sayfada gizleme denetimi.
* **`visualsChecker.ts`**: Tablolarda dikey kenarlık yasağı (APA), tablo punto boyutu ve başlık konumları.
* **`contentChecker.ts`**: Toplam kelime sınırları (min/max).

### D. Auto-Fixer Katmanı (`src/core/autofixer/`)
* **`docxAutoFixer.ts`**: Belgeyi sıfırdan oluşturmak yerine orijinal `.docx` zip arşivindeki XML düğümlerini (`w:pPr`, `w:rPr`, `w:sectPr`, `w:pgMar` vb.) güvenli bir şekilde günceller.
  - **Kapak Sayfası Koruması (`protectFirstPage`):** İlk bölümün veya kapak sayfasının marj ve özel başlık düzenlerine dokunulmaz.
  - **Akıllı Satır Koruması:** Kısa (<80 karakter), cümle noktalaması içermeyen, ortalanmış veya sağa yaslanmış satırlar (tarih, imza, ara başlık) gövde metni gibi iki yana yaslamaya zorlanmaz.
  - **Tablo Onarımı:** Dikey kenarlıklar kaldırılır (`w:val="none"`), yatay çizgiler korunur.

---

## 2. Web Worker ve Eşzamanlı Olmayan İşleme Mimarisi
* **`src/workers/docx.worker.ts`**: Comlink aracılığıyla `parseDocx` ve `autoFixDocx` metotlarını dışa aktarır.
* **`src/services/docxWorkerService.ts`**: Singleton servis deseni. `Comlink.transfer()` ile sıfır kopya `ArrayBuffer` transferi yapar. Destek yoksa main-thread motoruna şeffaf geri düşüş sağlar.

---

## 3. Durum Yönetimi (State Management)
* **`src/store/useDocumentStore.ts`**:
  - `ruleForm: ManualRuleFormState`: Zustand `persist` middleware'i ile `localStorage`'da `formatiq_manual_rules_v1` anahtarıyla saklanır.
  - `docxSource`, `fileDetails`, `fixedDocxBlob`: Büyük ikili veriler ve ayrıştırılmış AST, bellek şişmesini ve quota hatalarını önlemek için yalnızca RAM'de tutulur.
  - `isFixStale: boolean`: Kural formu düzeltme yapıldıktan sonra değişirse kullanıcıya uyarı gösterir.
