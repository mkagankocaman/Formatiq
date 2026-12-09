# Formatiq

[![CI](https://github.com/mkagankocaman/Formatiq/actions/workflows/ci.yml/badge.svg)](https://github.com/mkagankocaman/Formatiq/actions/workflows/ci.yml)
[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-1E3A5F.svg)](./LICENSE)
[![Diller: English | Türkçe](https://img.shields.io/badge/Diller-English%20%7C%20T%C3%BCrk%C3%A7e-2563EB.svg)](./README.md)
[![%100 İstemci Taraflı](https://img.shields.io/badge/Mimari-%25100%20%C4%B0stemci%20Tarafl%C4%B1%20%7C%20S%C4%B1f%C4%B1r%20Sunucu-059669.svg)](#gizlilik-ve-güvenlik-mimarisi)
[![Yığın: Vite + React 19 + TypeScript](https://img.shields.io/badge/Y%C4%B1%C4%9F%C4%B1n-Vite%206%20%2B%20React%2019%20%2B%20TypeScript-646CFF.svg)](#teknoloji-yığını)

**[Canlı Önizleme -> formatiq.vercel.app](https://formatiq.vercel.app)** · **[🇬🇧 English Documentation (README.md)](./README.md)**

**Formatiq**, Microsoft Word (`.docx`) belgelerini tarayıcınız üzerinde **%100 yerel olarak** biçim kurallarına göre denetleyen, tespit edilen tüm uyumsuzlukları kategorize edip metriklerle karşılaştıran ve tek tıkla OpenXML yapısını kayıpsız onaran modern bir Web Studio uygulamasıdır.

Tezler, akademik makaleler, kurumsal raporlar ve teknik dokümanlar için sayfa düzeninden başlık hiyerarşisine, dipnotlardan kelime sınırlarına kadar tüm kuralları saniyeler içinde kontrol etmenizi ve düzeltmenizi sağlar.

---

## Temel Özellikler

- **%100 Yerel Web Worker Denetimi:** Denetlenen `.docx` belgeleri hiçbir sunucuya yüklenmez. OpenXML (`word/document.xml`, `word/styles.xml`, `word/footnotes.xml`, üstbilgi/altbilgi) ayrıştırma ve onarım işlemleri Comlink tabanlı Web Worker içinde, ana arayüzü kilitlemeden sıfır kopya (`Transferable`) aktarımıyla çalışır ve reaktif kural denetimlerini `< 1 ms` içinde hesaplar.
- **Hazır Akademik Şablonlar (`APA 7`, `IEEE`, `MLA 9`):**
  - Kurallar panelinin en üstündeki **Hazır Akademik Şablonlar** bölümünden `A4` veya `US Letter` kağıt standardını seçip tek tıkla resmi **APA 7** (6 eşleşik yazı tipi–punto çifti), **IEEE** (resmi A4 `19/43/14.3/14.3 mm` ve US Letter `19.05/25.4/15.9/15.9 mm` kenar boşlukları) veya **MLA 9** kural setlerini uygulayabilirsiniz.
- **6 Modüllü Esnek Kural Paneli (01–06) ve Font–Punto Eşleştirme Motoru:**
  1. **Sayfa Yapısı ve Boşluklar:** Kağıt boyutu (`A4`, `Letter`, `A5`), yönlendirme, üst/alt/sol/sağ/üstbilgi/altbilgi/cilt payı boşlukları ve kapak sayfası koruması.
  2. **Gövde Tipografisi ve Dipnot:** Eşleşik **Font–Punto çiftleri** (ör. APA 7'de `Times New Roman 12 pt`, `Calibri 11 pt`, `Arial 11 pt` ve belge genelinde tek geçerli çift tutarlılık denetimi), satır aralığı, paragraf öncesi/sonrası boşluk, ilk satır girintisi, hizalama ve dipnot biçimi.
  3. **Başlık Formatları (H1–H4):** Düzey bazlı punto, kalın/italik, büyük-küçük harf kuralı, hizalama, boşluklar ve sayfa sonu kontrolü.
  4. **Sayfa Numaralandırma:** Konum, biçim (`1, 2, 3` / Romen rakamları), ilk sayfada gizleme ve başlangıç numarası.
  5. **Tablo, Şekil ve Blok Alıntı:** Tablo dikey çizgi/yazı boyutu, başlık konumu ve blok alıntı girinti/satır aralığı kuralları.
  6. **Kelime Sınırı:** Minimum ve maksimum kelime sayısı denetimi.
  - Boş bırakılan alanlar *"Belgede ne varsa dokunma ve denetleme"* ilkesiyle çalışır.
- **Kayıpsız Otomatik Düzeltme, Tekil Sorun Onarımı ve Sıra Bağımsız Geri Alma (Auto-Fixer):** OpenXML şema sıralamasına sadık kalarak hatalı stilleri tek tıkla (**`Kurallara Göre Düzelt`**) veya Denetim Raporu'ndaki her bir maddenin kendi kartından (**`Düzelt`**) tekil olarak onarır; düzeltilen maddeler aktif filtrede yerinde sabit kalır ve el değmemiş orijinal belge üzerinden sıra bağımsız (**`Geri Al`** / **`Tümünü Geri Al`**) kayıpsız geri alınabilir. Kapak sayfasını (`protectFirstPage`), asılı girintili kaynakça paragraflarını, kısa tarih/imza satırlarını ve özel üst/alt simgeleri korur.
- **Yüksek Performanslı WASM Canlı Önizleme ve Yan Yana Karşılaştırma:** MIT lisanslı WASM tabanlı paylaşımlı tekil Worker önizleyicisi (`react-docxodus-viewer` + `docxodus`) ile yüksek sayfalı belgelerde dahi akıcı çalışır. Arka planda WASM ön-ısıtma, idle ön-sayfalama, sıfır `MutationObserver` reflow fırtınası, sayfalama sonrası `content-visibility: auto`, akıcı pinch-zoom ve tam ekran (View Transitions) desteği sunar.
- **İsteğe Bağlı BYOK AI Yazım Kılavuzu Okuyucu:**
  - `.pdf`, `.docx`, `.txt`, `.md`, `.html` veya ekran görüntüsü (`.png`, `.jpg`, `.webp`) formatlarındaki yazım kılavuzlarını kendi **Google Gemini** veya **OpenAI** API anahtarınızla tarayıcıdan doğrudan okuyup kuralları otomatik doldurabilirsiniz.
  - Anti-halüsinasyon alıntı doğrulaması (`evidenceQuote`), deterministik birim dönüşümü (`mm` / `cm` / `in`) ve seçmeli onay listesi sayesinde hiçbir kural onayınız olmadan forma yazılmaz.
  - İsteyen kullanıcılar AI modülünü hiç kullanmadan tüm kuralları tamamen elle yönetebilir.
- **Otomatik Tarayıcı Dili Algılama (TR / EN) ve Anlık Dil Değiştirici:**
  - Tarayıcı dili Türkçe (`tr`, `tr-TR`, `tr-*`) ise otomatik **Türkçe**, diğer tüm dillerde otomatik **İngilizce** olarak açılır.
  - Üst bardaki dil seçici (`Algılanan Dil`, `Türkçe (TR)`, `English (EN)`) ile tüm arayüzü, canlı denetim raporunu, metrikleri, AI kılavuz çıkarıcıyı, yasal metinleri (KVKK / GDPR) ve indirilen dosya adlarını (`*_duzeltilmis.docx` / `*_fixed.docx`) belgeyi yeniden yüklemeden anında değiştirebilirsiniz.

---

## Gizlilik ve Güvenlik Mimarisi

- **Sunucusuz Mimari:** Formatiq'in arka uç sunucusu veya veritabanı yoktur; denetlediğiniz `.docx` belgeleri tarayıcınızdan dışarı çıkmaz.
- **Sıfır Gömülü API Anahtarı (GitHub-Safe BYOK):** Depoda veya derleme (`dist/`) çıktısında herhangi bir API anahtarı ya da `VITE_*` gizli ortam değişkeni bulunmaz (bkz. [`.env.example`](./.env.example)).
- **İstemci Taraflı Anahtar Saklama:** AI kılavuz çıkarıcıya girilen API anahtarı varsayılan olarak yalnızca geçici tarayıcı sekmesi belleğinde (`sessionStorage`) tutulur; yalnızca kullanıcı açıkça onay verirse `localStorage` üzerine kaydedilir ve tek tıkla temizlenebilir.
- Ayrıntılı güvenlik politikası ve sorumlu bildirim süreci için [SECURITY.md](./SECURITY.md) dosyasını inceleyebilirsiniz.

---

## Teknoloji Yığını

- **Arayüz:** React 19, TypeScript 5.8, Tailwind CSS v4, Motion (`motion/react`), Lucide React
- **Durum Yönetimi & Eşzamanlılık:** Zustand (`persist`), Comlink Web Workers
- **OpenXML & Önizleme:** `fflate`, `@xmldom/xmldom`, `docxodus` (WASM), `react-docxodus-viewer`
- **Çoklu Dil Altyapısı:** Harici bağımlılıksız, derleme zamanı tip güvenli React Context (`src/i18n/`)
- **Derleme & Test:** Vite 6, Node.js yerleşik test koşucusu (`node --import tsx --test`)

---

## Kurulum ve Çalıştırma

### Gereksinimler
- Node.js `>= 20` ve npm

### Geliştirme Ortamı

```bash
# Depoyu klonlayın
git clone https://github.com/mkagankocaman/Formatiq.git
cd Formatiq

# Bağımlılıkları yükleyin
npm install

# Geliştirme sunucusunu başlatın (Docxodus WASM varlıklarını otomatik kopyalar)
npm run dev
```

### Kullanılabilir Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Docxodus WASM runtime varlıklarını kopyalar ve Vite geliştirme sunucusunu başlatır. |
| `npm run build` | Üretim derlemesini (`dist/`) oluşturur. |
| `npm run preview` | Oluşturulan üretim derlemesini yerel sunucuda önizler. |
| `npm run lint` | TypeScript tip denetimini (`tsc --noEmit`) çalıştırır. |
| `npm test` | Tüm birim ve regresyon testlerini (`src/test/*.spec.ts`) çalıştırır. |
| `npm run clean` | `dist/` derleme klasörünü temizler. |

---

## Proje Dizin Yapısı

```text
src/
├── core/
│   ├── auditor/        # 01–06 kategori denetleyicileri ve dağılım biçimlendirici
│   ├── autofixer/      # OpenXML kayıpsız otomatik onarım motoru ve tekil düzeltme eşleyici
│   ├── parser/         # OpenXML AST ayrıştırıcı, stil çözümleyici ve ZIP yardımcıları
│   └── rules/          # Kural formu derleyici (ManualRuleFormState -> DocumentRules)
├── features/
│   ├── audit/          # Denetim raporu, metrik karşılaştırma ve belge yükleme alanı
│   ├── legal/          # Çift dilli KVKK / GDPR, gizlilik ve kullanım koşulları modalı
│   ├── rules/          # Varsayılan kapalı akordeon kural paneli, hazır şablonlar ve BYOK AI çıkarıcı
│   └── viewer/         # Paylaşımlı WASM önizleyici, araç çubuğu ve akıcı pinch-zoom
├── i18n/               # Tarayıcı dili algılama, tip güvenli TR/EN sözlükleri ve LanguageContext
├── services/
│   ├── ai/             # BYOK anahtar saklama, çoklu format okuyucu, şema ve API istemcisi
│   └── docxWorkerService.ts
├── store/              # Zustand belge ve kural durumu
├── workers/            # Comlink Web Worker giriş noktası
└── test/               # Birim ve regresyon test paketleri
```

---

## Katkıda Bulunma

Katkılarınız memnuniyetle karşılanır! Mimari kurallar, çift dil eşliği ve pull request kontrol listesi için [CONTRIBUTING.md](./CONTRIBUTING.md) rehberine göz atın.

---

## Lisans

Bu proje **MIT Lisansı** altında lisanslanmıştır — ayrıntılar için [LICENSE](./LICENSE) dosyasına bakın.
