# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq, Algoritmik ve Mantıksal Yeniden Yapılandırma süreci (Faz 0 - Faz 5) kapsamında tüm ayrıştırıcı (parser), denetim motoru (auditor), otomatik onarım (autofixer), kural normalizasyonu, kullanıcı arayüzü ve test altyapısı baştan sona modernize edilmiş, doğrulanmış ve stabil duruma getirilmiştir.

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Doğrulama
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`).
- [x] Node.js 20 yerleşik test koşucusu ile çalışan `npm test` test paketi (9 test, 4 suite, 0 hata).
- [x] TypeScript sıkı tip denetimi (`npm run lint` - `tsc --noEmit`) ile 0 hata.
- [x] Vite üretim derlemesi (`npm run build`) ile 0 hata.

### 2. Dosya Yükleme ve Ayrıştırma (Parser Katmanı)
- [x] `.docx` dosyalarını tarayıcıda JSZip ve fflate ile açma ve OpenXML AST oluşturma.
- [x] Stil mirası (`w:basedOn`) zinciri, `w:docDefaults` (`rPrDefault` ve `pPrDefault`) ve tema fontu (`word/theme/theme1.xml`) çözümü.
- [x] Doğrudan çocuk düğüm taraması ile metin kutusu ve tablo sızıntılarının önlenmesi.
- [x] Numara önekli başlıklarda (`4.8.1.`) doğru büyük/küçük harf tespiti (`classifyHeadingCase`).
- [x] Tablo ve şekil başlıklarında gerçek DOM komşuluğu (`above` / `below`) tespiti.
- [x] Gerçek `<w:pgNumType>` varsayılanı (`decimal` / `arabic`) tespiti ve şablon yer tutucu metinlerinin filtrelenmesi.
- [x] Web Worker (`docx.worker.ts`) ile arka plan işleme ve ana iş parçacığına otomatik fallback.

### 3. Kural Denetleyicileri ve Normalizasyon (Auditor Engine)
- [x] Kural normalizasyon katmanı (`ruleNormalizer.ts`) ile harf durumu, hizalama, konum ve sayfa no formatı eşitlemesi.
- [x] Tek tip tolerans ve aralık hesaplayıcı (`evaluateNumericRule`).
- [x] 0–100 yapay puanın tamamen kaldırılması; nesnel `summaryStats` (`critical`, `warning`, `info`, `success`) raporlaması.
- [x] Ölçülemeyen özellikler için sahte `success` yerine `severity: 'info'` ("Otomatik doğrulanamadı – manuel kontrol edin") üretimi.
- [x] Zorunlu tez derecesi (`master` | `doctorate`) seçimi ve dereceye duyarlı kelime limitleri denetimi (`contentChecker.ts`).
- [x] Cilt payı (gutter) ve tablo font boyutu aralık denetimleri.

### 4. Otomatik Düzeltme (Auto-Fixer)
- [x] Kılavuzda belirtilmeyen özellikler için varsayılan uydurmayan "Dokunma" (Non-destructive) politikası.
- [x] Belgenin mevcut onaylı yazı tipini (örn. Arial) koruyan, sadece yetkisiz fontları dönüştüren akıllı font seçimi.
- [x] Şartlı kılavuzlarda (örn. İstanbul SBE) fonta göre dinamik punto eşleşmesi (Arial 11 pt, Times New Roman 12 pt).
- [x] Üst simge (dipnot/üslü sayılar), alt simge, matematiksel formül ve sembolleri koruyan güvenli run onarımı (`isProtectedRun`).
- [x] Ön sayfalar, kısaltmalar listesi, anahtar kelimeler ve blok alıntıların iki yana yaslama ve ilk satır girintisinden korunması.
- [x] Manuel sayfa sonu içeren başlıklarda mükerrer `<w:pageBreakBefore/>` eklenmesinin engellenerek boş sayfa oluşumunun önlenmesi.
- [x] Yatay (landscape) sayfa düzenlerinin (`w:orient="landscape"`) korunması.
- [x] ECMA-376 şemasına uygun `<w:rPr>` düğümünün ilk çocuk olarak konumlandırılması (`ensureRPrFirst`).
- [x] Tema fontlarını temizleyerek açık font ailesi ataması (`applyExplicitFont`).
- [x] Web Worker üzerinde sıfır donma ile yeni `.docx` dosyasının üretilmesi ve tek tıkla indirilebilmesi.

### 5. Raporlama ve Dışa Aktarma
- [x] Skordan arındırılmış, uyum durum rozetli ve `info` seviyesi içeren jsPDF / AutoTable PDF raporu.
- [x] Skordan arındırılmış, detaylı Markdown denetim raporu çıktısı.
- [x] Enstitüye özel boş şablon DOCX üretimi (`docxSampleExporter.ts`).

### 6. Kullanıcı Arayüzü, Görselleştirme ve Deneyim
- [x] Hantal `AuditHeroBanner` kaldırılarak doğrudan bulgulara odaklanan kompakt durum ve eylem çubuğu.
- [x] `InstituteSelectorModal.tsx` üzerinde zorunlu Tez Derecesi (`Yüksek Lisans` / `Doktora`) seçimi.
- [x] Rapor sekmesinde `Manuel Kontrol (info)` filtresi ve yenilenmiş `AuditIssueCard`.
- [x] Kılavuz seçilmediğinde analizi kilitleyip doğrudan kılavuz seçme ekranına yönlendirme koruması.
- [x] Modern, koyu/açık/sistem tema desteği (Tailwind CSS v4 + Motion + View Transitions API).
- [x] Canlı sayfa simülatörü (`PageLayoutSimulator`) ve çift panelli Yan Yana Karşılaştırma (Split View) modu (`DocxDocumentViewer`).
- [x] Kullanıcının yüklediği tez belgesinin önizleme hatasının giderilmesi (`fileOrUrlOrBuffer` ve `autoStart={true}`).
- [x] `.agents/rules/docx-viewer.md` standardıyla %100 uyum: `renderHeaders: true`, `renderFooters: true`, `renderFootnotes: true`.
- [x] Otomatik onarım yapılmamışken "Yan Yana" ve "Düzeltilmiş Belge" butonlarının gizlenmesi.

### 7. Arka Uç ve AI Entegrasyonu
- [x] Google Gemini API güncel modelleri (`gemini-2.5-flash`, `gemini-2.0-flash`) entegrasyonu.
- [x] Deterministik yerel yedek analiz ve `isFallback` şeffaflığı.
- [x] Express sunucusu (`server/`) ve Vercel Serverless (`api/`) çift çalışma desteği.

---

## Yapılacaklar (What's Left to Build)
- [ ] Yeni enstitü kurallarının (İTÜ, ODTÜ, Boğaziçi, Hacettepe vb.) kural kütüphanesine eklenmesi.
- [ ] `useThesisStore.ts` Zustand deposunun alt dilimlere (slices) bölünmesi.
- [ ] URL tabanlı yönlendirme (routing / deep-linking) desteği.

---

## Tamamlanan Sorunlar & Çözümler (Resolved Issues)
- **`package.json` İsimlendirmesi:** Proje adı şablondan kalan `react-example` yerine resmi adı olan `formatiq` olarak güncellendi.
- **Yapay Skor Yanıltıcılığı:** 0–100 arası yanıltıcı skor tüm tiplerden ve arayüzden kaldırılarak yerine nesnel kategorik bulgular getirildi.
- **Stil Mirası ve Tema Fontları:** `w:basedOn`, `pPrDefault`, `rPrDefault` ve `theme1.xml` desteğiyle varsayılan font ve boyut tespitindeki sapmalar sıfırlandı.
- **AutoFixer Tahribatı:** Belirtilmeyen kurallar için varsayılan punto ve satır aralığı uydurma davranışı sonlandırılarak dokunma politikası devreye alındı.
- **Kapak Sayfası Bozulmaları:** Kapak sayfasındaki (T.C., Üniversite, Tez Başlığı, Yazar, Danışman) özel puntoların (18 pt/14 pt) ve hizalamaların gövde veya başlık kuralları tarafından ezilmesi, ilk bölüme/ön sayfalara kadar olan aralığın tam dokunulmazlık kapsamına alınmasıyla (%100 non-destructive) çözüldü.
- **Bölüm Başlıkları ve Boşluk Sorunları:** "BİRİNCİ BÖLÜM..." gibi metinlerin gövde paragrafı sanılarak satır aralığının açılması ve girinti alması engellendi; Level 1 başlık olarak tanındı. Başlık boşlukları için kılavuzdaki değerlere tam sadakat sağlandı.
