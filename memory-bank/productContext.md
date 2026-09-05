# Product Context: Formatiq

## Neden Formatiq Var? (Problem Tanımı)
Akademik tez yazımında en büyük stres ve zaman kaybı kaynaklarından biri enstitü tez yazım yönergeleridir:
- **Katı ve Çelişkili Kurallar:** Her üniversitenin ve enstitünün kendine özgü sayfa marjları (örn. cilt payı soldan 3.5cm ya da 4cm), başlık punto/büyük-küçük harf formatları ve kaynakça kuralları vardır.
- **Biçim Nedeniyle Geciken Mezuniyetler:** Öğrencilerin tezleri çoğunlukla içerikten ziyade 2-3 milimetrelik kenar boşluğu veya hatalı başlık girintisi yüzünden enstitü sekreterliklerince reddedilir.
- **Manuel Düzeltmenin Zorluğu:** Yüzlerce sayfalık tezlerde stil bozulmaları, sayfa numaralarının önsözde Romen rakamı (`i, ii, iii`), ana gövdede Arap rakamı (`1, 2, 3`) olması gerekliliği gibi MS Word tuzakları manuel olarak saatler/günler alır.

## Formatiq Bu Problemleri Nasıl Çözer?
Formatiq, tezin incelenmesi ve düzeltilmesi süreçlerini 4 temel adımda otomatikleştirir:
1. **Belge Yükleme ve Enstitü Seçimi:**
   - Kullanıcı `.docx` tez dosyasını sürükleyip bırakır.
   - Bağlı olduğu üniversite ve enstitüyü seçer (veya simülasyon tezleri üzerinden dener).
2. **Derinlemesine OpenXML AST Ayrıştırması & Denetim:**
   - Dosya taranarak paragraflar, stiller, başlıklar, dipnotlar, tablolar ve marjlar taranır.
   - Kural motoru (Auditor Engine) her bir öğeyi enstitü kural setiyle karşılaştırarak puan üretir (0-100 ölçeğinde Formatiq Skoru).
   - Gemini AI servisi aracılığıyla akademik dil ve kaynakça kontrolleriyle zenginleştirilir.
3. **İnteraktif İnceleme & Görsel Önizleme:**
   - Kullanıcı belgeyi sayfa sayfa veya bölüm bölüm inceler.
   - Hatalar kategorilere ayrılır: Kenar Boşlukları, Tipografi, Başlıklar, Sayfa Numaraları, Tablo/Şekiller, Kaynakça.
   - Her hatanın yanında kuralın beklediği değer, belgedeki mevcut değer ve somut düzeltme adımı gösterilir.
4. **Tek Tıkla Otomatik Onarım (One-Click Auto-Fix):**
   - Word dosyasının iç XML ağacı düzeltilerek enstitü kurallarıyla birebir uyumlu, biçimlendirmesi onarılmış yeni `.docx` belgesi üretilir.
   - Ayrıca denetim sonuçları PDF veya Markdown formatında rapor olarak dışa aktarılabilir.

## Kullanıcı Deneyimi (UX) Prensipleri
- **Şeffaflık ve Güven:** Kullanıcıya neden bir hata verildiği ve nasıl çözüleceği açıkça belirtilir.
- **Hız ve Akıcılık:** Tarayıcı tarafında JSZip & DOMParser ile yüksek performanslı istemci taraflı analiz.
- **Kişiselleştirme ve Esneklik:** Önceden tanımlı kurallara ek olarak kullanıcı özel ayarları geçersiz kılabilir (custom overrides).
- **Hukuki Güvence:** KVKK, gizlilik ve kullanım şartları modelleriyle kullanıcı verilerinin korunması garanti altına alınır.
