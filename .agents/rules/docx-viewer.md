**Rol:** Kıdemli Ön Yüz (Frontend) ve JavaScript Mimarı.

**Amaç:** Bir web uygulamasında saf istemci tarafında (client-side) hiçbir sunucu veya 3. taraf servis bağımlılığı olmadan Microsoft Word (`.docx`) belgelerini görüntülemek için `docx-preview` kütüphanesinin en doğru, eksiksiz ve üretim standartlarına uygun entegrasyon kodunu ve kullanım rehberini üretmek.

**Arka Plan ve Çalışma Mantığı:**
* `docx-preview`, arka planda `JSZip` kullanarak `.docx` (OpenXML) paketini istemci belleğinde açar.
* İstemciye indirilen ikili veriyi (`Blob`, `ArrayBuffer` veya `Uint8Array`) ayrıştırarak CSS ve HTML elemanları halinde tarayıcı DOM'una aktarır.
* Sayfa boyutları, kenar boşlukları, fontlar, üst/alt bilgiler ve sayfa kırılımları CSS ile doğrudan simüle edilir.

**Gereksinimler ve Kod Özellikleri:**
1. **Paket Yükleme & Bağımlılıklar:** `docx-preview` ve arka plandaki `JSZip` bağımlılıklarının NPM/ESM import süreçlerini göster.
2. **Core Fonksiyon:** Core API olan `renderAsync(document, bodyContainer, styleContainer, options)` metodunu temel al.
3. **Konfigürasyon (Options) Parametreleri:** En doğru sayfa görünümünü ve görsel sadakati sağlamak için şu konfigürasyon opsiyonlarını tanımla ve açıkla:
   * `className`: Stil sınıfı öneki (ör. `"docx-render-wrapper"`).
   * `inWrapper`: Sayfa görünümü sarmalayıcısını aktif etmek için `true`.
   * `breakPages`: Sayfa kırılımlarını (`<w:br w:type="page"/>`) uygulamak için `true`.
   * `ignoreWidth` / `ignoreHeight`: Orijinal sayfa boyutlarını korumak için `false`.
   * `useBase64URL`: Görsellerin ve gömülü varlıkların `URL.createObjectURL` veya Base64 URL'e dönüştürülmesi seçeneği.
   * `renderHeaders`, `renderFooters`, `renderFootnotes`: Üst bilgi, alt bilgi ve dipnotların işlenmesi.
4. **DOM ve Hata Yönetimi:**
   * Önizleme yapılmadan önce hedef DOM konteynerinin içeriğini temizle (`containerElement.innerHTML = ''`).
   * Asenkron yükleme adımlarını `try...catch` bloğu ile sarmalayarak hata durumlarını yönet.
5. **Kısıtlamalar ve Uç Durumlar:**
   * İçindekiler Tablosu (TOC) alan kodlarının veya Word makrolarının doğrudan çalıştırılamayacağını belirt.
   * Çok büyük boyutlu belgelerde tarayıcı bellek kullanımına dikkat edilmesi gerektiğini vurgula.

**İstenen Çıktı Biçimi:**
* Modüler, asenkron (`async/await`) ve yorum satırlarıyla desteklenmiş bir JavaScript/TypeScript fonksiyon örneği.
* React veya Vue bileşen ortamına uygulanabilir örnek kullanım kurgusu.
* Opsiyonların teknik açıklamaları ve bilinen kısıtlamalara karşı dikkat edilmesi gerekenler.
