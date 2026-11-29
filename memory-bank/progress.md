# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq, tez odaklı bir denetleyiciden çıkarak; herhangi bir Microsoft Word (`.docx`) belgesini kullanıcının belirlediği serbest kurallara göre denetleyen, raporlayan ve tek tıkla OpenXML yapısını onaran %100 istemci taraflı (pure client-side) profesyonel bir **Canlı Biçimlendirme Stüdyosuna (Live Studio)** başarıyla dönüştürülmüştür. 

Tüm birim testleri (12/12), TypeScript tip denetimi ve Vite üretim derlemesi sıfır hata ile doğrulanmış ve üretime hazır durumdadır.

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Doğrulama
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`).
- [x] Node.js 20 yerleşik test koşucusu ile çalışan `npm test` test paketi (12 birim testi, %100 başarılı).
- [x] TypeScript sıkı tip denetimi (`npm run lint` - `tsc --noEmit`) ile 0 hata.
- [x] Vite üretim derlemesi (`npm run build`) ile 0 hata (üretim paketi saniyeler içinde hatasız derlenmektedir).

### 2. Kural Yönetimi ve Derleyici (Rule Management)
- [x] **`RuleBuilderPanel`:**
  - Sayfa Yapısı & Kenar Boşlukları (A4, Letter vb., Sol, Sağ, Üst, Alt, Cilt Payı, Üst/Alt Bilgi mesafeleri).
  - Gövde Tipografisi (Font ailesi, alternatif fontlar, punto, satır aralığı, paragraf öncesi/sonrası boşluklar, ilk satır girintisi, hizalama).
  - Başlık Hiyerarşisi (H1 - H4 düzeyleri için punto, kalınlık, harf durumu, hizalama, sayfa sonu).
  - Sayfa Numaralandırma (Konum, biçim, ilk sayfada gizleme).
  - Tablo & Görseller (APA formatında dikey kenarlık yasağı, tablo font boyutu, başlık konumu).
  - Kelime Sınırları (Minimum ve maksimum kelime sayısı).
  - Kapak Sayfası Dokunulmazlığı seçeneği (`protectFirstPage`).
- [x] **Tek Oturumlu Hafıza Devamlılığı (Auto-Recall):** Zustand `persist` middleware'i ile `localStorage`'da saklanan ve sayfa yenilense de korunan kural formu (`formatiq_manual_rules_v1`).
- [x] **"Dokunma / Denetleme" İlkesi:** Boş bırakılan alanların `null` olarak derlenmesi (`compileManualRules`) ve denetim dışı tutulması.

### 3. Dosya Ayrıştırma ve Denetim Motoru (Core Engine)
- [x] `.docx` dosyalarını tarayıcıda JSZip ile açma ve OpenXML AST oluşturma (`openXmlParser.ts`).
- [x] Stil mirası (`w:basedOn`), varsayılanlar (`rPrDefault`, `pPrDefault`) ve tema fontu çözümleme (`styleResolver.ts`).
- [x] Web Worker (`docx.worker.ts`) ile arka plan işleme ve sıfır kopya `ArrayBuffer` transferi; ana iş parçacığına şeffaf fallback (`docxWorkerService.ts`).
- [x] Reaktif denetim: Yüklenen belge üzerinde kural değişikliklerinde <1ms içinde anında yeniden değerlendirme (`auditService.ts`).
- [x] Kural denetleyicileri:
  - `marginChecker.ts`: Kağıt boyutu ve kenar boşlukları kontrolü.
  - `typographyChecker.ts`: Yazı tipi, punto, satır aralığı, hizalama, paragraf boşlukları ve girinti kontrolü.
  - `headingChecker.ts`: H1-H4 başlık hiyerarşisi, büyük/küçük harf, hizalama ve sayfa sonu kontrolü.
  - `numberingChecker.ts`: Sayfa numarası varlığı, konumu ve stili kontrolü.
  - `visualsChecker.ts`: Tablo kenarlıkları ve yazı tipi boyutu kontrolü.
  - `contentChecker.ts`: Kelime sınırları kontrolü.

### 4. Otomatik Düzeltme (Auto-Fixer)
- [x] Non-destructive XML manipülasyonu (`docxAutoFixer.ts`): Yalnızca aktif kurallara göre XML düğümlerini dönüştürür; tanımlanmamış alanlara dokunmaz.
- [x] **Kapak Sayfası Dokunulmazlığı (`protectFirstPage`):** Kapak bölümünün kenar boşlukları ve özel başlık/metin düzenleri korunur.
- [x] **Akıllı Kısa Satır Koruması:** Kısa (<80 karakter), nokta içermeyen, ortalanmış veya sağa yaslanmış satırlar (tarih, imza, onay vb.) zorla iki yana yaslanmaz.
- [x] **Tablo Dikey Çizgi Onarımı:** İstenmeyen dikey kenarlıklar temizlenir (`w:val="none"`), yatay çizgiler korunur.
- [x] Düzeltilmiş belgenin anında tek tıkla `.docx` formatında indirilmesi.

### 5. Kullanıcı Arayüzü, Görselleştirme ve Canlı Önizleme
- [x] **İki Sütunlu Canlı Düzen (`App.tsx`):** Masaüstünde sol panelde kurallar, sağ panelde çalışma alanı; mobilde kayar çekmece menüsü.
- [x] **Çalışma Alanı Sekmeleri (`DocumentAuditView`):**
  - **Rapor Sekmesi (`AuditIssuesList`, `AuditIssueCard`):** Kritik, Uyarı ve Bilgi seviyelerinde filtreleme, önerilen çözüm adımları.
  - **Ölçüm Sekmesi (`MetricsComparison`):** Mevcut belge değerleri ile hedef kuralların yan yana karşılaştırması.
  - **Canlı Word Önizlemesi (`DocxDocumentViewer`):** `docx-preview` kütüphanesiyle tek tıkla tam sayfa veya yan yana (split-screen) orijinal ve düzeltilmiş belge karşılaştırması (`renderHeaders: true`, `renderFooters: true`, `renderFootnotes: true`).
  - **Sayfa Simülatörü (`PageLayoutSimulator`):** A4 kağıt üzerinde marjları ve sayfa sınırlarını görselleştiren interaktif simülatör.
- [x] **Erişilebilirlik ve Tema:** W3C WAI-ARIA uyumlu switch kontrolleri (`SwitchToggle`), Tailwind CSS v4 ile açık/koyu/sistem tema desteği.

### 6. Raporlama ve Dışa Aktarma
- [x] jsPDF ve AutoTable ile vektörel, yazdırılabilir PDF Denetim Raporu (`pdfReportExporter.ts`).
- [x] Markdown formatında detaylı denetim raporu çıktısı (`markdownReportExporter.ts`).

---

## Yapılacaklar (What's Left to Build)
- [ ] **Kural Profili İçe/Dışa Aktarma:** Kullanıcıların oluşturduğu kural setlerini JSON olarak kaydetmesi ve yeniden yükleyebilmesi.
- [ ] **Ön Tanımlı Şablonlar:** APA 7, MLA, Chicago, IEEE gibi yaygın standartlar için tek tıkla yüklenebilen hazır kural setleri.
- [ ] **Toplu Dosya İşleme:** Birden çok Word belgesinin aynı anda taranması.

---

## Çözülen Sorunlar & Dönüşüm Notları (Resolved Issues)
- **Tez Bağımlılığından Arındırma:** Kılavuz JSON'ları, tez galerisi, yüksek lisans/doktora seçimi ve tez örnekleri sistemden tamamen temizlendi.
- **Sıfır Sunucu & API Bağımlılığı:** Express backend, Vercel Serverless ve Gemini API kaldırıldı; %100 yerel istemci çalışması sağlandı.
- **Form Bellek Tutarlılığı:** `localStorage` persistence ile kullanıcı kurallarının sayfa yenilemelerinde kaybolması engellendi; bellek şişmesini önlemek amacıyla büyük ikili dosyalar RAM'de tutuldu.
- **Test ve Tip Uyuşmazlıkları:** `DetectedPageNumberingInfo` eksik özelliği (`distanceFromBottomMm`) ve testlerdeki `ManualRuleFormState` camelCase alan adları düzeltildi, 12/12 birim testi yeşile döndürüldü.
