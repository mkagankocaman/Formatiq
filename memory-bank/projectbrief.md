# Project Brief: Formatiq

## Proje Tanımı
**Formatiq**, Türkiye'deki üniversitelerin lisansüstü enstitülerinde (Sosyal Bilimler Enstitüsü, Fen Bilimleri Enstitüsü, Eğitim Bilimleri Enstitüsü vb.) hazırlanan yüksek lisans ve doktora tezlerinin yazım kurallarına uygunluğunu otomatik denetleyen, detaylı akademik rapor sunan ve tek tıkla OpenXML (.docx) formatında düzeltme rehberi ve onarılmış dosya üreten yeni nesil bir web platformudur.

## Temel Amaç ve Kapsam
Lisansüstü öğrencileri tez teslim aşamasında enstitülerin katı ve karmaşık biçimlendirme kurallarıyla (kenar boşlukları, yazı tipi/boyutları, paragraf aralıkları, başlık hiyerarşisi, sayfa numaralandırma düzeni, tablo/şekil formatları, kaynakça asılı girinti kuralları) haftalarca uğraşmakta ve format hataları nedeniyle tezleri defalarca geri çevrilmektedir.

Formatiq bu süreci saniyeler seviyesine indirerek:
1. **Otomatik Biçim Denetimi:** Word (.docx) belgelerini doğrudan istemci tarafında OpenXML AST ayrıştırması ile tarar, enstitü kurallarıyla kıyaslar ve puanlar.
2. **Kural Kütüphanesi:** Üniversite ve enstitü bazlı kural şablonlarını (İstanbul Üniversitesi SBE, Ankara Üniversitesi SBE, Marmara Üniversitesi SBE, Gazi Üniversitesi EBE, Selçuk Üniversitesi SBE vb.) JSON formatında barındırır.
3. **Akıllı Düzeltme (Auto-Fixer):** Word belgesinin XML yapısını (`word/document.xml`, `word/styles.xml`, `word/settings.xml`) doğrudan manipüle ederek hatalı stilleri kurallara uygun hale getirilmiş yeni bir `.docx` dosyası olarak üretir.
4. **Kapsamlı Raporlama:** Tespit edilen biçimsel ve anlamsal hataları kategorize edip PDF, DOCX ve Markdown formatlarında indirilebilir rapor haline getirir.
5. **Yapay Zeka Destekli Akademik Analiz:** Google Gemini API entegrasyonu (ve deterministik yedek analiz motoru) ile akademik dil, anlatım bütünlüğü ve kaynakça stil doğrulaması gerçekleştirir.
6. **Görsel Simülasyon ve Belge Önizleme:** Sayfa düzeni simülatörü (`PageLayoutSimulator`) ve `docx-preview` entegrasyonu ile orijinal ve düzeltilmiş tez sürümlerini tarayıcıda görsel olarak karşılaştırma imkanı sunar.
7. **Topluluk Katkısı (Community Contribution):** Kullanıcıların sisteme yeni üniversite/enstitü yazım kılavuzlarını önerebilmesi ve katkı sunabilmesi için form ve e-posta entegrasyonu barındırır.

## Proje Hedefleri
* **Sıfır Veri Kaybı ve Gizlilik:** Tez içeriği istemci tarafında (in-browser) işlenir; dosya içeriği gereksiz yere harici sunucularda saklanmaz.
* **Yüksek Performans (Web Worker):** Web Worker (`docx.worker.ts`) ve Comlink aracılığıyla ana iş parçacığı (UI thread) bloke edilmeden sıfır kopya `ArrayBuffer` transferiyle saniyeler içinde ayrıştırma ve onarım yapılır.
* **Yüksek Doğruluk:** Heuristik kural motoru ile tipografi, marj, başlık ve numaralandırma standartlarında %95+ tespit doğruluğu.
* **Kullanıcı Dostu Arayüz:** Modern, koyu/açık/sistem teması destekli (View Transitions API), adım adım yönlendiren, mobil ve masaüstü uyumlu akıcı bir kullanıcı deneyimi.
* **Esnek Dağıtım (Dual Deployment):** Vercel Serverless (`/api`) ve Express.js (`server/`) mimarisiyle hem bulut platformlarında hem de bağımsız sunucularda kesintisiz çalışabilirlik.
