# Project Brief: Formatiq

## Proje Tanımı
**Formatiq**, Türkiye'deki üniversitelerin lisansüstü enstitülerinde (Sosyal Bilimler Enstitüsü, Fen Bilimleri Enstitüsü, Eğitim Bilimleri Enstitüsü vb.) hazırlanan yüksek lisans ve doktora tezlerinin yazım kurallarına uygunluğunu otomatik denetleyen, detaylı akademik rapor sunan ve tek tıkla OpenXML (.docx) formatında düzeltme rehberi üreten yeni nesil bir web platformudur.

## Temel Amaç ve Kapsam
Lisansüstü öğrencileri tez teslim aşamasında enstitülerin katı ve karmaşık biçimlendirme kurallarıyla (kenar boşlukları, yazı tipi/boyutları, paragraf aralıkları, başlık hiyerarşisi, sayfa numaralandırma düzeni, tablo/şekil formatları, kaynakça asılı girinti kuralları) haftalarca uğraşmakta ve format hataları nedeniyle tezleri defalarca geri çevrilmektedir.

Formatiq bu süreci saniyeler seviyesine indirerek:
1. **Otomatik Biçim Denetimi:** Word (.docx) belgelerini doğrudan istemci tarafında OpenXML AST ayrıştırması ile tarar, enstitü kurallarıyla kıyaslar ve puanlar.
2. **Kural Kütüphanesi:** Üniversite ve enstitü bazlı kural şablonlarını (İstanbul Üniversitesi SBE, Ankara Üniversitesi SBE, Marmara Üniversitesi SBE, Gazi Üniversitesi EBE, Selçuk Üniversitesi SBE vb.) JSON formatında barındırır.
3. **Akıllı Düzeltme (Auto-Fixer):** Word belgesinin XML yapısını (`word/document.xml`, `word/styles.xml`, `word/settings.xml`) doğrudan manipüle ederek hatalı stilleri kurallara uygun hale getirilmiş yeni bir `.docx` dosyası olarak üretir.
4. **Kapsamlı Raporlama:** Tespit edilen biçimsel ve anlamsal hataları kategorize edip PDF, DOCX ve Markdown formatlarında indirilebilir rapor haline getirir.
5. **Yapay Zeka Destekli Akademik Analiz:** Google Gemini API entegrasyonu ile akademik dil, anlatım bütünlüğü ve kaynakça stil doğrulaması gerçekleştirir.

## Proje Hedefleri
* **Sıfır Veri Kaybı ve Gizlilik:** Tez içeriği istemci tarafında (in-browser) işlenir; dosya içeriği gereksiz yere harici sunucularda saklanmaz.
* **Yüksek Doğruluk:** Heuristik kural motoru ile tipografi, marj, başlık ve numaralandırma standartlarında %95+ tespit doğruluğu.
* **Kullanıcı Dostu Arayüz:** Modern, koyu/açık tema destekli, adım adım yönlendiren, mobil ve masaüstü uyumlu akıcı bir kullanıcı deneyimi.
