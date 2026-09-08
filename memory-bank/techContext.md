# Tech Context: Formatiq

## Teknolojik Altyapı ve Yığın (Tech Stack)

### Frontend
- **Framework:** React 19 (`react@^19.0.1`, `react-dom@^19.0.1`)
- **Derleyici ve Paketleyici:** Vite 6 (`vite@^6.2.3`, `@vitejs/plugin-react@^5.0.4`)
- **Dil:** TypeScript (`typescript@~5.8.2`)
- **Stil ve Tasarım:** Tailwind CSS v4 (`@tailwindcss/vite@^4.1.14`, `tailwindcss@^4.1.14`)
- **Animasyon:** Motion (`motion@^12.23.24`)
- **İkon Seti:** Lucide React (`lucide-react@^0.546.0`)
- **Durum Yönetimi:** Zustand (`zustand@^5.0.15`)
- **Web Worker & Eşzamanlılık:** Comlink (`comlink@^4.4.2`) — Web Worker ile sıfır kopya `ArrayBuffer` transferi ve tip güvenli RPC.

### Doküman ve Dosya İşleme (Document & File Processing)
- **JSZip (`jszip@^3.10.1`):** `.docx` OpenXML arşivlerinin açılması, XML manipülasyonu ve yeniden sıkıştırılması.
- **fflate (`fflate@^0.8.3`):** Yüksek performanslı hafif sıkıştırma ve arşiv çözümleme.
- **@xmldom/xmldom (`@xmldom/xmldom@^0.9.12`):** Web Worker ortamında yerleşik DOMParser olmadığı durumlarda DOM uyumluluk sağlayıcısı.
- **DOCX Preview (`docx-preview@^0.4.0`):** Word belgelerinin tarayıcıda doğrudan HTML/Canvas olarak önizlenmesi.
- **DOCX Generator (`docx@^9.7.1`):** Şablon ve örnek akademik belgelerin sıfırdan oluşturulması.
- **Mammoth (`mammoth@^1.12.1`):** Word dosyalarından ham HTML ve metin çıkarma.
- **jsPDF & jsPDF-AutoTable (`jspdf@^4.2.1`, `jspdf-autotable@^5.0.8`):** Vektörel ve tablolara dayalı PDF denetim raporu çıktısı.

### Backend, Servisler ve Dağıtım
- **Express Sunucusu:** Express (`express@^4.21.2`, `@types/express@^4.17.21`)
- **Vercel Serverless:** Vercel edge/node runtime (`@vercel/node@^12.0.1`, `api/` dizini)
- **Yapay Zeka:** `@google/genai@^2.4.0` (Google Gemini 2.0 / 1.5 Flash modelleri)
- **E-Posta Servisi:** Nodemailer (`nodemailer@^9.0.5`, `@types/nodemailer@^8.0.1`)
- **Çalışma Zamanı / Araçlar:** `tsx@^4.21.0` (TypeScript doğrudan yürütme), `esbuild@^0.25.0` (Sunucu paketleme), `dotenv@^17.2.3`

---

## Geliştirme ve Çalıştırma Komutları

* **Geliştirme Sunucusunu Başlatma:**
  ```bash
  npm run dev
  ```
  *(Arka planda `tsx server.ts` çalışır; Express sunucusu Vite'ı middleware modunda ayağa kaldırarak tek port üzerinden hem API hem HMR frontend sunar).*

* **Üretim (Production) Derlemesi:**
  ```bash
  npm run build
  npm run build:server
  ```
  *(Önce `vite build` ile frontend `dist/` klasörüne derlenir; ardından `build:server` esbuild ile `server.ts` dosyasını `dist/server.cjs` içine paketler).*

* **Üretim Sunucusunu Başlatma:**
  ```bash
  npm run start
  ```

* **Tip ve Kod Denetimi (Linting):**
  ```bash
  npm run lint
  ```
  *(`tsc --noEmit` ile tüm TypeScript tür uyumluluğunu doğrular).*

---

## Teknik Kısıtlamalar ve Standartlar
1. **İstemci Taraflı İşleme Önceliği:** Tez içeriğinin gizliliği gereği tüm OpenXML ayrıştırma ve denetim tarayıcıda çalışır.
2. **Web Worker Yalıtımı:** Büyük `.docx` dosyalarının ayrıştırılması ve onarımı `docx.worker.ts` üzerinden yürütülür; UI kilitlenmesi önlenir.
3. **50 MB Gövde Sınırı:** Sunucuya gönderilen isteklere Express üzerinde 50MB JSON gövde sınırı tanımlanmıştır (`express.json({ limit: '50mb' })`).
4. **OpenXML Standartları:** `w:` (WordprocessingML) isim uzayları ve XML hiyerarşisi bozulmadan korunmalı, stil miras zinciri (`w:basedOn`) gözetilmelidir.
5. **Paket İsmi Notu:** `package.json` dosyasındaki proje adı geçici olarak `react-example` görünmektedir; ilk fırsatta `formatiq` olarak standardize edilmelidir.
