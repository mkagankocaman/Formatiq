# Project Brief: Formatiq

## Proje Tanımı
**Formatiq**, kullanıcı tarafından manuel olarak tanımlanan veya özelleştirilen biçimlendirme kurallarına göre herhangi bir Microsoft Word (`.docx`) belgesini tarayıcı üzerinde %100 yerel olarak denetleyen, detaylı görsel ve metrik rapor sunan ve tek tıkla OpenXML yapısını kayıpsız onararak düzeltilmiş belge üreten profesyonel bir Web Studio platformudur.

## Temel Amaç ve Kapsam
Akademik tezler, kurumsal raporlar, makaleler, sözleşmeler ve teknik belgeler; kurumların veya yayıncıların katı biçimlendirme kurallarına (kağıt boyutu, kenar boşlukları, yazı tipi ailesi, punto, satır aralığı, paragraf boşlukları, başlık düzeyleri, sayfa numaralandırma düzeni, tablo dikey çizgileri, kelime sınırları) uymak zorundadır.

Formatiq, herhangi bir sunucu veya yapay zeka bağımlılığı olmadan bu süreci saniyeler seviyesine indirerek:
1. **Evrensel Biçim Denetimi:** Word (.docx) belgelerini doğrudan istemci tarafında Web Worker ve OpenXML AST ayrıştırması ile tarar, kullanıcının belirlediği kurallarla anında (<1ms) kıyaslar.
2. **Kural Tanımlayıcı (RuleBuilderPanel):** Kullanıcının sayfa yapısı, gövde tipografisi, H1-H4 başlık hiyerarşisi, sayfa numaralandırma, tablo/şekil kuralları ve kelime sınırlarını modüler olarak belirlediği akordeon form paneli. Boş bırakılan alanlar "Dokunma / Denetleme" kuralına tabidir.
3. **Akıllı Düzeltme (Auto-Fixer):** Word belgesinin XML yapısını (`word/document.xml`, `word/styles.xml`, `word/footnotes.xml`) doğrudan manipüle ederek hatalı stilleri kurallara uygun hale getirir. Kapak sayfası dokunulmazlığını (`protectFirstPage`) ve kısa/ortalanmış satırları korur.
4. **Hafıza Devamlılığı (Single-Session Auto-Recall):** Kullanıcının girdiği kural formu Zustand `persist` middleware'i ile `localStorage`'da saklanır ve sayfa yenilendiğinde otomatik geri yüklenir.
5. **Kapsamlı Raporlama:** Tespit edilen biçimsel uyumsuzlukları kategorize edip PDF ve Markdown formatlarında indirilebilir rapor haline getirir.
6. **Canlı Önizleme ve Sayfa Simülatörü:** Sayfa düzeni simülatörü (`PageLayoutSimulator`) ve `docx-preview` entegrasyonu ile orijinal ve düzeltilmiş sürümleri tek ekranda veya yan yana (split-screen) görsel olarak inceleme imkanı sunar.

## Proje Hedefleri
* **%100 İstemci Taraflı ve Sıfır Sunucu:** Belge hiçbir sunucuya yüklenmez; tüm analiz ve düzeltme yerel Web Worker hafızasında tamamlanır.
* **Yüksek Performans:** Web Worker (`docx.worker.ts`) ve Comlink aracılığıyla ana iş parçacığı (UI thread) bloke edilmeden sıfır kopya `ArrayBuffer` transferi.
* **Akıllı Koruma:** Kapak sayfası, dipnotlar, tablolar ve kısa tarih/imza satırları akıllıca korunur.
* **Modern Kullanıcı Deneyimi:** Canlı Studio çift sütunlu arayüzü, açık/koyu tema desteği, erişilebilir W3C WAI-ARIA kontrolleri.
