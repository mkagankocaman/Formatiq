# Product Context: Formatiq

## Neden Formatiq Var? (Problem Tanımı)
Akademik tez yazımında en büyük stres ve zaman kaybı kaynaklarından biri enstitü tez yazım yönergeleridir:
- **Katı ve Çelişkili Kurallar:** Her üniversitenin ve enstitünün kendine özgü sayfa marjları (örn. cilt payı soldan 3.5cm ya da 4cm), başlık punto/büyük-küçük harf formatları ve kaynakça kuralları vardır.
- **Biçim Nedeniyle Geciken Mezuniyetler:** Öğrencilerin tezleri çoğunlukla içerikten ziyade 2-3 milimetrelik kenar boşluğu veya hatalı başlık girintisi yüzünden enstitü sekreterliklerince reddedilir.
- **Manuel Düzeltmenin Zorluğu:** Yüzlerce sayfalık tezlerde stil bozulmaları, sayfa numaralarının önsözde Romen rakamı (`i, ii, iii`), ana gövdede Arap rakamı (`1, 2, 3`) olması gerekliliği gibi MS Word tuzakları manuel olarak saatler/günler alır.

## Formatiq Bu Problemleri Nasıl Çözer?
Formatiq, tezin incelenmesi ve düzeltilmesi süreçlerini kapsamlı adımlarla otomatikleştirir:
1. **Belge Yükleme ve Enstitü Seçimi:**
   - Kullanıcı `.docx` tez dosyasını sürükleyip bırakır.
   - Bağlı olduğu üniversite ve enstitüyü seçer (veya simülasyon/örnek tez galerisi üzerinden doğrudan test eder).
2. **Derinlemesine OpenXML AST Ayrıştırması & Denetim:**
   - Dosya Web Worker üzerinde taranarak paragraflar, stiller, başlıklar, dipnotlar, tablolar, marjlar ve kelime/özet sayıları (`contentChecker.ts`) ayrıştırılır.
   - Kural motoru (Auditor Engine) her bir öğeyi enstitü kural setiyle karşılaştırarak puan üretir (0-100 ölçeğinde Formatiq Skoru).
   - Gemini AI servisi (veya deterministik yerel fallback) aracılığıyla akademik dil ve kaynakça kontrolleriyle zenginleştirilir.
3. **İnteraktif İnceleme & Metrik Karşılaştırma:**
   - Kullanıcı denetim sonuçlarını filtreler (kritik, uyarı, başarılı, AI).
   - Hatalar kategorilere ayrılır: Kenar Boşlukları, Tipografi, Başlıklar, Sayfa Numaraları, Tablo/Şekiller, İçerik Sınırları, Kaynakça.
   - Her hatanın yanında kuralın beklediği değer, belgedeki mevcut değer ve somut düzeltme adımı gösterilir.
4. **Tek Tıkla Otomatik Onarım (One-Click Auto-Fix):**
   - Word dosyasının iç XML ağacı doğrudan cerrahi müdahaleyle güncellenerek enstitü kurallarıyla birebir uyumlu yeni `.docx` belgesi üretilir.
   - Denetim sonuçları profesyonel PDF raporu veya Markdown formatında dışa aktarılabilir.
5. **Görsel Sayfa Düzeni Simülatörü & Önizleme:**
   - Sayfa düzeni simülatörü (`PageLayoutSimulator`) ile kenar boşlukları ve sayfa hiyerarşisi canlı kağıt modeli üzerinde görselleştirilir.
   - `DocxDocumentViewer` ile orijinal ve düzeltilmiş belge sürümleri tarayıcıda sayfa sayfa incelenebilir.
6. **Topluluk Katkı Ekosistemi:**
   - Kütüphanede yer almayan üniversitelerin tez yazım kılavuzları kullanıcılar tarafından sisteme önerilebilir (`CommunityContributionModal`).

## Kullanıcı Deneyimi (UX) Prensipleri
- **Şeffaflık ve Güven:** Kullanıcıya neden bir hata verildiği ve nasıl çözüleceği açıkça belirtilir.
- **Kesintisiz Performans (Non-blocking):** Web Worker ile ağır XML işlemleri arka plana alınır, arayüz asla donmaz.
- **Göz Yormayan Modern Görsel Deneyim:** Koyu/Açık/Sistem tema desteği, View Transitions API ile akıcı geçişler.
- **Kişiselleştirme ve Esneklik:** Önceden tanımlı kurallara ek olarak kullanıcı özel marj/punto değerlerini manuel geçersiz kılabilir (parameter overrides).
- **Hukuki Güvence:** KVKK, gizlilik ve kullanım şartları modelleriyle kullanıcı verilerinin yerel kalması garanti altına alınır.
