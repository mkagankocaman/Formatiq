# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* Algoritmik ve Mantıksal Yeniden Yapılandırma (Faz 0 - Faz 5) eksiksiz tamamlandı ve tüm birim testleri doğrulanarak devreye alındı.
* Projenin kurumsal hafızası (`memory-bank/`), güncellenen tüm parser, auditor, autofixer, store, UI ve test mimarisiyle tam senkronize hale getirildi.
* `.agents/rules/` altında kıdemli web geliştirici personası ve Memory Bank protokolü devrededir; `AGENTS.md` kuralı uyarınca `.agent/` ve `.agents/` dizini dokunulmaz koruma altındadır.

## Son Geliştirmeler (Recent Changes)

### 1. Test Altyapısı (Faz 0)
- `package.json` dosyasındaki proje adı `react-example` yerine `formatiq` olarak güncellendi.
- Sıfır ağ bağımlılığıyla çalışan sıfır-I/O in-memory DOCX test üreteci (`src/test/docxTestUtils.ts`) geliştirildi.
- Node.js 20 yerleşik test koşucusu (`node --import tsx --test src/test/*.spec.ts`) entegre edilerek `npm test` komutu tanımlandı.

### 2. Kural Normalizasyon Katmanı (Faz 1)
- `src/core/auditor/ruleNormalizer.ts` oluşturuldu; farklı kılavuz JSON'larındaki harf durumları (`all_caps`, `title_case`), metin hizalamaları (`both`, `two_sided`, `justified`), başlık konumları (`above`, `below`) ve sayfa numaralandırma formatları tek tip kanonik tiplere bağlandı.
- `evaluateNumericRule` fonksiyonu ile denetim motoru ve kıyaslama tablosundaki tolerans hesaplamaları (sayısal aralık, min, max, exact) tam uyumlu hale getirildi.

### 3. OpenXML Parser ve Stil Doğruluğu (Faz 2)
- `styleResolver.ts` yeniden yazılarak `w:basedOn` stil mirası zinciri, `w:docDefaults` (`rPrDefault` ve `pPrDefault`) ve `word/theme/theme1.xml` (major/minor font) desteği sağlandı. Türkçe stil adları (`w:name w:val="..."`) desteklendi.
- `openXmlParser.ts` doğrudan çocuk taraması (`childNodes`) ile iç içe metin kutusu ve tablo sızıntılarından arındırıldı.
- `classifyHeadingCase` ile `4.8.1.` gibi numara önekleri temizlenerek gerçek harf durumu tespiti yapıldı.
- Tablo/şekil başlıklarında gerçek DOM komşuluğu (`above` / `below`) kontrolü sağlandı.
- `<w:pgNumType>` varsayılanı (`decimal` / `arabic`) tespiti ve şablon yer tutucu metinlerinin (`(en az 5 adet anahtar kelime)`) filtrelenmesi sağlandı.

### 4. Denetim Motoru & Seviye Politikası (Faz 3)
- Yanıltıcı 0–100 sayısal sağlık skoru tüm türlerden (`AuditReportResult`), hesaplayıcıdan ve arayüzden tamamen kaldırıldı.
- `summaryStats` (`critical`, `warning`, `info`, `success`, `total`) ile nesnel durum raporlaması getirildi.
- Ölçülemeyen kurallar (örneğin cilt payı dikiş kontrolü, kaynakça veri tabanı doğrulaması vb.) için sahte `success` yerine `severity: 'info'` ("Otomatik doğrulanamadı – manuel kontrol edin") üretimi sağlandı.
- Zorunlu tez derecesi (`master` | `doctorate`) seçimi entegre edilerek `contentChecker.ts`'te yüksek lisans ve doktora kelime sınırları ayrıştırıldı.

### 5. AutoFixer Güvenliği ve "Dokunma" Politikası (Faz 4)
- `xmlHelpers.ts` içinde doğrudan çocuk arama (`getDirectChild`), `<w:rPr>` düğümünün `<w:r>` içinde her zaman ilk çocuk olması (`ensureRPrFirst`) ve tema özniteliklerini temizleyen açık font ataması (`applyExplicitFont`) uygulandı.
- Kılavuzda belirtilmeyen özellikler için varsayılan değer uydurulması engellendi; belgenin mevcut biçimi korundu ("Dokunma" politikası).
- Yatay (landscape) sayfaların `w:sectPr` boyutu korunarak A4 portreye zorlanması engellendi.

### 6. Kullanıcı Arayüzü, Store ve Entegrasyon (Faz 5)
- Hantal `AuditHeroBanner` arayüzden kaldırılarak doğrudan denetim bulgularına ve kompakt aksiyon çubuğuna (`Otomatik Düzelt`, `Yapay Zekâ Analizi`, `PDF İndir`, `Markdown`, `Dosyayı Kaldır`) odaklanıldı.
- `InstituteSelectorModal.tsx` içerisine zorunlu Tez Derecesi (`Yüksek Lisans` / `Doktora`) seçici eklendi.
- `AuditIssuesList.tsx` ve `AuditIssueCard.tsx` `info` seviyesiyle zenginleştirildi; Rapor/Değerler sekmeleri arasındaki tolerans çelişkileri giderildi.
- PDF ve Markdown dışa aktarıcılarından skor kaldırıldı, uyum durum rozetleri ve `info` seviyesi eklendi.
- `server/services/geminiService.ts` üzerinde güncel modeller (`gemini-2.5-flash`, `gemini-2.0-flash`) devrede tutuldu ve yerel deterministik analiz durumunda `isFallback` şeffaflığı sağlandı.

### 7. Canlı Belge Önizleme Onarımı ve docx-viewer.md Uyumu
- Kullanıcının yüklediği tezin "Canlı Word (.docx)" sekmesinde prop uyumsuzluğundan (`docxSource` yerine `fileOrUrlOrBuffer`) ötürü önizlenememe hatası giderildi.
- `autoStart={true}` ile sekme açıldığında belgenin anında otomatik render edilmesi sağlandı.
- `.agents/rules/docx-viewer.md` kuralı uyarınca `docx.renderAsync` çağrısına `renderHeaders: true`, `renderFooters: true`, `renderFootnotes: true` opsiyonları eklendi.
- Kullanıcı tercihi doğrultusunda, henüz otomatik onarım çalıştırılmamışken (`store.fixedDocxBlob === null`) kafa karışıklığını önlemek için "Yan Yana" ve "Düzeltilmiş Belge" butonları gizlendi; yalnızca düzeltme tamamlandıktan sonra bu karşılaştırma kontrolleri devreye alındı.

### 8. AutoFixer, Denetim Motoru ve Kılavuz Kuralları Kapsamlı Yeniden Yapılandırması
- **Akıllı Font Seçimi (Intelligent Font Selection):** Belgenin mevcut yazı tipi kılavuzun izin verdiği fontlar arasındaysa (örn. İstanbul SBE için Arial) dokunulmaz ve korunur; yalnızca kılavuz dışı bir fontsa kılavuzun ilk fontuna dönüştürülür.
- **Dinamik Font-Punto Çözümlemesi:** İstanbul SBE gibi şartlı kılavuzlarda font Arial ise 11 pt, Times New Roman ise 12 pt olarak denetlenir ve AutoFix tarafından doğru ikili olarak üretilir.
- **Stil Öncelikli (Style-First) Onarım & Run Koruması:** `word/styles.xml` ve `w:docDefaults` güncellenir; gövdede üst simgeler (dipnot referansları, üslü sayılar), alt simgeler (kimyasal formüller), matematiksel semboller ve kod blokları (`isProtectedRun`) doğrudan punto ve font ezmesinden muaf tutulur.
- **Ön Sayfa, Kısaltmalar ve Anahtar Kelime Koruması:** Ön sayfalar (kapak, onay, ithaf vb.), anahtar kelimeler ve kısaltmalar listesi iki yana yaslama (`jc="both"`) ve ilk satır girintisinden muaf tutulur.
- **Blok Alıntı Koruması:** Uzun alıntılar gövde satır aralığına ve girintisine zorlanmaz; kılavuzun blok alıntı kuralına (tek satır aralığı, sol girinti) göre biçimlendirilir.
- **Boş Sayfa Oluşumunun Önlenmesi (Page Break Deduplication):** Başlık 1 öncesinde zaten manuel sayfa sonu veya bölüm sonu varsa fazladan `<w:pageBreakBefore/>` eklenmesi engellenerek Word içinde boş sayfa oluşması sıfırlandı.
- **Kılavuz Düzeltmeleri:** `istanbul_sbe.json` içinde Level 1-4 başlıkların tamamı kılavuza uygun olarak 14 pt standardına eşitlendi.

### 9. Kapak Sayfası Dokunulmazlığı ve Başlık Boşlukları Hassas Onarımı (Cover Immunity & Heading Spacing Isolation)
- **Kapak Sayfası Dokunulmazlığı (Cover Page Complete Exemption):** Belgenin ilk bölüm/ön sayfa başlığına (`ÖZ`, `ABSTRACT`, `ÖNSÖZ`, `İÇİNDEKİLER`, `GİRİŞ`) veya ilk bölüm sonuna (`<w:sectPr>`) kadar olan tüm kapak paragrafları `coverEndIdx` ile tam koruma altına alındı. Kapaktaki 18 pt tez başlıkları, 14 pt üniversite/yazar/danışman bilgileri ve özel hizalamalar %100 orijinal haliyle korunması sağlandı; gövde veya başlık kurallarının kapak metinlerini ezmesi engellendi.
- **Bölüm Başlıklarının Eksiksiz Ayrıştırılması:** `(?:BİRİNCİ|İKİNCİ|ÜÇÜNCÜ...)\s*BÖLÜM.*`, `BÖLÜM\s+[\dIVXLCDM]+.*` ve `[\dIVXLCDM]+\.?\s*BÖLÜM.*` kalıpları `isSpecialSectionHeading` içine dahil edildi. Böylece bölüm başlıklarının gövde metni sanılarak 11 pt'ye küçültülmesi, 1.5 satır aralığı ve ilk satır girintisi alması engellendi.
- **Başlık Boşluklarının İzolasyonu (Strict Heading Spacing Isolation):** Kılavuzda açıkça belirtilmeyen başlık boşluklarına dokunulmaması (`null` koruması) güvenceye alındı. `styles.xml` içinde kılavuzda tanımlı olan `space_before_pt` ve `space_after_pt` değerleri doğrudan heading stillerine yansıtıldı.
- **Kapak Koruma Bildirimi:** AutoFix raporuna `Kapak Sayfası: Kapak metinlerinin puntoları, hizalamaları ve yerleşimi orijinal haliyle %100 korundu.` maddesi eklendi.
- **Kapsamlı Test Koruması:** `src/test/core.spec.ts` içerisine kapak dokunulmazlığını ve bölüm başlığı ayrıştırmasını doğrulayan 2 yeni birim testi eklendi; toplam test sayısı 12'ye çıkarıldı ve tümü başarıyla geçti.

## Aktif Kararlar ve Değerlendirmeler
* **Skorsuz Nesnel Denetim:** Akademik tez formatı için yapay bir 100 üzerinden puan yerine açık, denetlenebilir durum kategorileri (`Kritik`, `Uyarı`, `Manuel Kontrol`, `Uyumlu`) esastır.
* **Non-Destructive Auto-Fix:** Kılavuzda yer almayan kurallar için keyfi değer ataması yapılmaz; belgenin orijinal tasarımı bozulmaz.
* **AGENTS Kural Sadakati:** `AGENTS.md` gereğince `.agents/` klasöründeki dosyalar kesinlikle değiştirilmez; tüm proje hafızası `memory-bank/` üzerinden sürdürülür.

## Sıradaki Adımlar (Next Steps)
1. **Kural Kütüphanesinin Genişletilmesi:** İTÜ, ODTÜ, Boğaziçi ve Hacettepe kılavuzlarının JSON kurallarının sisteme dahil edilmesi.
2. **Durum Yönetimi Optimizasyonu:** `useThesisStore.ts` Zustand deposunun alt dilimlere (slices: documentSlice, overrideSlice, autofixSlice, aiSlice) bölünmesi.
3. **URL Tabanlı Navigasyon:** Sekme tabanlı durum yönetiminin yanı sıra derin bağlantı (deep-linking) için URL routing entegrasyonu.
