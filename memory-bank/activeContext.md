# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* Formatiq projesinin tez odaklı bir denetleyiciden, kullanıcının elle girdiği biçimlendirme kurallarına göre herhangi bir Microsoft Word (`.docx`) belgesini denetleyen ve düzelten evrensel bir **Live Studio** platformuna dönüşümü eksiksiz tamamlanmıştır.
* Uygulama %100 istemci tarafında (pure client-side) çalışır; sıfır sunucu, sıfır harici API ve sıfır yapay zekâ bağımlılığıyla tam veri gizliliği ve yüksek hız sağlar.
* Projenin kurumsal hafızası (`memory-bank/`), evrensel Word kuralları mimarisiyle tam senkronize duruma getirilmiştir.
* `.agents/rules/` altındaki kurallar (kıdemli web geliştirici personası, Memory Bank devamlılığı ve docx-viewer yönergeleri) titizlikle uygulanmaktadır.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Evrensel DOCX Dönüşümü ve Temizlik
- **Arka Uç ve Bağımlılık Temizliği:** Express sunucusu (`server.ts`, `server/`), Vercel Serverless (`api/`), Google Gemini API (`@google/genai`), `nodemailer`, `dotenv`, `mammoth` ve `esbuild` projeden tamamen kaldırıldı.
- **Tez Kalıntılarının Temizlenmesi:** Enstitü kılavuz kütüphaneleri (`src/data/rules/`, `src/data/instituteRules.ts`), tez örnekleri (`public/samples/`, `src/data/sampleTheses.ts`), tez derecesi seçiciler (`master` | `doctorate`), kaynakça denetleyicisi (`bibliographyChecker.ts`) ve tez galerisi kaldırıldı.
- **`package.json` Standardizasyonu:** Geliştirme (`vite`), derleme (`vite build`), önizleme (`vite preview`), tip kontrolü (`tsc --noEmit`) ve test (`node --import tsx --test src/test/*.spec.ts`) betikleri yapılandırıldı.

### 2. Evrensel Kural ve Çekirdek Motor Mimarisi (`src/core/`)
- **`src/types/document.ts`:** Evrensel `DocumentRules`, `ManualRuleFormState`, `EMPTY_MANUAL_RULE_FORM`, `DocumentAnalysisState`, `AuditIssue` ve `AuditReportResult` tipleri tanımlandı.
- **Kural Derleyici (`src/core/rules/ruleCompiler.ts`):** `compileManualRules` ile form girdileri derlenir; aktif kural sayısı 0 ise motor denetim yapmaz (`null`). Boş bırakılan alanlar `null` kabul edilerek "Dokunma / Denetleme" kuralı işletilir.
- **Ayrıştırıcı (`src/core/parser/`):** OpenXML AST, stil mirası (`w:basedOn`), varsayılanlar (`rPrDefault`, `pPrDefault`) ve tema fontları genel belgeler için optimize edildi.
- **Denetim Motoru (`src/core/auditor/`):** Kenar boşlukları (`marginChecker.ts`), tipografi (`typographyChecker.ts`), H1-H4 başlıklar (`headingChecker.ts`), sayfa numaralandırma (`numberingChecker.ts`), tablo/şekil (`visualsChecker.ts`) ve kelime sınırları (`contentChecker.ts`) genel `DocumentRules` ile çalışacak şekilde yeniden yazıldı.
- **Otomatik Düzeltme Motoru (`src/core/autofixer/docxAutoFixer.ts`):**
  - **Kapak Sayfası Dokunulmazlığı (`protectFirstPage`):** İlk bölümün kenar boşlukları ve kapak metinleri bozulmadan korunur.
  - **Akıllı Satır Koruması:** 80 karakterden kısa, cümle noktası içermeyen, ortalanmış veya sağa yaslanmış satırlar (tarih, imza vb.) gövde iki yana yaslamasından muaf tutulur.
  - **Tablo Onarımı:** Dikey kenarlıklar kaldırılır (`w:val="none"`), yatay kenarlıklar korunur.
- **Web Worker:** `src/workers/docx.worker.ts` ve `src/services/docxWorkerService.ts` genel kurallarla entegre edildi; sıfır kopya `ArrayBuffer` transferi sağlandı.

### 3. Kullanıcı Arayüzü ve Canlı Studio Mimarisi
- **İki Sütunlu Canlı Düzen (`src/App.tsx`):**
  - **Sol Sütun (`RuleBuilderPanel`):** Sayfa Yapısı, Gövde Tipografisi, H1-H4 Başlık Formatları, Sayfa Numaralandırma, Görseller & Tablolar ve Kelime Sınırları modüler akordeon bileşenleri. W3C WAI-ARIA uyumlu erişilebilir switch butonları (`SwitchToggle`).
  - **Sağ Sütun (`DocumentAuditView`):** Sürükle-bırak yükleme alanı (`DocumentUploadArea`), otomatik düzeltme ve indirme çubuğu (`AutoFixBanner`), sekme navigasyonu (`AuditTabsNav`), hata listesi (`AuditIssuesList`), metrik karşılaştırma tablosu (`MetricsComparison`), canlı Word önizleme (`DocxDocumentViewer`) ve sayfa simülatörü (`PageLayoutSimulator`).
  - **Mobil Deneyim:** Mobil cihazlarda kuralları açıp kapatabilen kayar çekmece (slide-over drawer) desteği.
- **Durum Yönetimi (`src/store/useDocumentStore.ts`):**
  - `ruleForm`: Zustand `persist` middleware'i ile `localStorage` üzerinde `formatiq_manual_rules_v1` anahtarıyla saklanır (tek oturumlu hafıza devamlılığı / auto-recall).
  - Büyük ikili veriler (`docxSource`, `fileDetails`, `fixedDocxBlob`, `analysisState`) tarayıcı depolama kotasını tüketmemek adına yalnızca RAM'de tutulur.
- **Canlı Önizleme Uyumu (`docx-viewer.md`):** `renderHeaders: true`, `renderFooters: true`, `renderFootnotes: true` opsiyonlarıyla %100 uyumlu `docx-preview` render desteği.
- **Dışa Aktarma:** PDF denetim raporu (`pdfReportExporter.ts`) ve Markdown raporu (`markdownReportExporter.ts`) genel kurallara göre güncellendi.

### 4. Test ve Doğrulama
- `src/test/core.spec.ts`: In-memory DOCX test üreteci ile 12 birim testi (kağıt boyutu, marjlar, tipografi, başlıklar, sayfa numarası, tablo dikey çizgisi, kapak dokunulmazlığı, otomatik düzeltme).
- `npm test`: 12/12 test başarıyla geçti.
- `npm run lint`: TypeScript sıkı tip denetiminde 0 hata.
- `npm run build`: Vite üretim derlemesi 0 hata ile tamamlandı.

---

## Aktif Kararlar ve Mimari İlkeler
1. **%100 Yerel İstemci Çalışması:** Kullanıcının belgeleri hiçbir uzak sunucuya aktarılmaz; gizlilik ve güvenlik tamdır.
2. **"Dokunma / Denetleme" Politikası:** Kullanıcının kural formunda boş bıraktığı alanlar `null` kabul edilir; belgedeki mevcut biçimlendirme korunur ve herhangi bir ihlal üretilmez.
3. **Milisaniye Seviyesinde Tepkisellik (<1ms):** Belge bir defa yüklendiğinde, kural formundaki herhangi bir değişiklik bellek içi AST üzerinde anında yeniden değerlendirilir; dosya tekrar parse edilmez.
4. **Akıllı Koruma:** Kapak sayfası, blok alıntılar ve kısa satırlar otomatik onarım sırasında ezilmeye karşı korunur.

---

## Sıradaki Adımlar (Next Steps)
1. **Kural Profili İçe/Dışa Aktarma (Preset Import/Export):** Kullanıcıların tanımladıkları kuralları JSON formatında dışa aktarıp daha sonra tek tıkla yükleyebilmeleri.
2. **Ek Tipografi Seçenekleri:** Dipnot ve üstbilgi/altbilgi için özel yazı tipi ve punto kuralları ekleme imkânı.
3. **Toplu Belge Desteği:** İlerleyen sürümlerde birden fazla Word belgesini aynı kural setiyle toplu denetleme ve düzeltme opsiyonu.
