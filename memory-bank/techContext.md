# Tech Context: Formatiq

## Teknolojik Altyapı ve Yığın (Tech Stack)

### Frontend & Durum Yönetimi
- **Framework:** React 19 (`react@^19.0.1`, `react-dom@^19.0.1`)
- **Derleyici ve Paketleyici:** Vite 6 (`vite@^6.2.3`, `@vitejs/plugin-react@^5.0.4`)
- **Dil:** TypeScript (`typescript@~5.8.2`)
- **Stil ve Tasarım:** Tailwind CSS v4 (`@tailwindcss/vite@^4.1.14`, `tailwindcss@^4.1.14`)
- **Animasyon:** Motion (`motion@^12.23.24`)
- **İkon Seti:** Lucide React (`lucide-react@^0.546.0`)
- **Durum Yönetimi:** Zustand (`zustand@^5.0.15`) — `persist` middleware ile `localStorage` oturum devamlılığı.
- **Web Worker & Eşzamanlılık:** Comlink (`comlink@^4.4.2`) — Web Worker (`docx.worker.ts`) ile sıfır kopya `ArrayBuffer` transferi ve tip güvenli RPC.

### Doküman ve Dosya İşleme (Document & File Processing)
- **JSZip (`jszip@^3.10.1`):** `.docx` OpenXML arşivlerinin açılması, XML manipülasyonu ve yeniden sıkıştırılması.
- **fflate (`fflate@^0.8.3`):** Yüksek performanslı hafif sıkıştırma ve arşiv çözümleme (test fixtures & parser).
- **@xmldom/xmldom (`@xmldom/xmldom@^0.9.12`):** Web Worker ortamında yerleşik DOMParser olmadığı durumlarda DOM uyumluluk sağlayıcısı.
- **DOCX Preview (`docx-preview@^0.4.0`):** Word belgelerinin tarayıcıda doğrudan HTML/Canvas olarak önizlenmesi (`renderHeaders: true`, `renderFooters: true`, `renderFootnotes: true`).
- **jsPDF & jsPDF-AutoTable (`jspdf@^4.2.1`, `jspdf-autotable@^5.0.8`):** Vektörel ve tablolara dayalı PDF denetim raporu çıktısı.

### Mimari Özellik: %100 Sunucusuz (Pure Client-Side)
- Express, Vercel Serverless `/api`, `@google/genai`, `nodemailer`, `dotenv`, `esbuild` ve `mammoth` bağımlılıkları tamamen kaldırılmıştır.
- Tüm OpenXML ayrıştırma, canlı kural denetimi, otomatik onarım ve PDF/Markdown rapor üretimi kullanıcının tarayıcısında yerel olarak tamamlanır.

---

## Geliştirme ve Çalıştırma Komutları

* **Geliştirme Sunucusunu Başlatma:**
  ```bash
  npm run dev
  ```
  *(Vite geliştirme sunucusunu HMR desteğiyle başlatır).*

* **Üretim (Production) Derlemesi:**
  ```bash
  npm run build
  ```
  *(`vite build` ile tüm uygulamayı `dist/` klasörüne derler).*

* **Önizleme Sunucusu:**
  ```bash
  npm run preview
  ```

* **Tip ve Kod Denetimi (Linting):**
  ```bash
  npm run lint
  ```
  *(`tsc --noEmit` ile sıfır hata doğrulaması).*

* **Birim Testleri (Unit Tests):**
  ```bash
  npm test
  ```
  *(Node yerleşik test koşucusu: `node --import tsx --test src/test/*.spec.ts`).*

---

## Teknik Kısıtlamalar ve Standartlar
1. **Sıfır Sunucu & İstemci Güvenliği:** Belgeler hiçbir uzak sunucuya gönderilmez; Web Worker bellek alanında izole işlenir.
2. **Reaktif Kural Hesaplaması (<1ms):** Belge bir kez parse edildikten sonra kural formundaki değişiklikler bellek içi AST üzerinde derhal yeniden değerlendirilir; dosya tekrar parse edilmez.
3. **OpenXML Standartları:** `w:` (WordprocessingML) isim uzayları ve XML hiyerarşisi bozulmadan korunur; kapak sayfaları ve kısa satırlar akıllıca korunur.
4. **Tarayıcı Uyumluluğu:** Web Worker desteklemeyen eski tarayıcılarda main-thread motoru şeffaf olarak fallback yapar.
