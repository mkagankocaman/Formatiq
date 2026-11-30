# Tech Context: Formatiq

## Teknolojik Altyapı ve Yığın (Tech Stack)

### Frontend & Durum Yönetimi
- **Framework:** React 19 (`react@^19.0.1`, `react-dom@^19.0.1`)
- **Derleyici ve Paketleyici:** Vite 6 (`vite@^6.2.3`, `@vitejs/plugin-react@^5.0.4`) — ES Worker formatı (`worker: { format: 'es' }`), `optimizeDeps.exclude: ['docxodus', 'react-docxodus-viewer']`, `manualChunks` (`motion`, `ooxml`) ve `predev`/`prebuild` aşamasında `rdv-copy-runtime public/docxodus` statik WASM kopyalaması.
- **Dil:** TypeScript (`typescript@~5.8.2`)
- **Stil ve Tasarım:** Tailwind CSS v4 (`@tailwindcss/vite@^4.1.14`, `tailwindcss@^4.1.14`)
- **Animasyon:** Motion (`motion@^12.23.24`)
- **İkon Seti:** Lucide React (`lucide-react@^0.546.0`)
- **Durum Yönetimi:** Zustand (`zustand@^5.0.15`) — `persist` middleware ile `localStorage` oturum devamlılığı.
- **Web Worker & Eşzamanlılık:** Comlink (`comlink@^4.4.2`) — Web Worker (`docx.worker.ts`) ile sıfır kopya `ArrayBuffer` transferi ve tip güvenli RPC.

### Doküman İşleme ve Önizleme (Document Processing & Viewer)
- **react-docxodus-viewer (`^0.8.0`) & docxodus (`^17.0.0`):** MIT lisanslı, .NET WASM + Web Worker tabanlı hazır React DOCX görüntüleyici (`react-docxodus-viewer/viewer` içinden `<DocumentViewer />` ve `<DocxodusProvider />`). İlk açılış JS paketini hafif tutmak için `React.lazy()` ile yalnızca "Önizleme" sekmesi açıldığında yüklenir; `public/docxodus/` çalışma zamanı dosyaları `copy:docxodus` ile hazırlanır.
- **JSZip (`jszip@^3.10.1`):** `.docx` OpenXML arşivlerinin açılması, XML manipülasyonu ve yeniden sıkıştırılması.
- **fflate (`fflate@^0.8.3`):** Yüksek performanslı hafif sıkıştırma ve arşiv çözümleme (in-memory test fixtures & parser).
- **@xmldom/xmldom (`@xmldom/xmldom@^0.9.12`):** Web Worker ortamında DOM uyumluluk sağlayıcısı.

### Mimari Özellik: %100 Sunucusuz ve Yalın İstemci (Pure Client-Side)
- Sunucu, AI ve PDF/Markdown dışa aktarma (`jspdf`, `jspdf-autotable`, `docx-preview`) bağımlılıkları tamamen kaldırılmıştır.
- Tüm OpenXML ayrıştırma, canlı kural denetimi, otomatik onarım ve Word önizleme kullanıcının tarayıcısında yerel olarak tamamlanır.

---

## Geliştirme ve Çalıştırma Komutları

* **Geliştirme Sunucusunu Başlatma:**
  ```bash
  npm run dev
  ```

* **Üretim (Production) Derlemesi:**
  ```bash
  npm run build
  ```

* **Önizleme Sunucusu:**
  ```bash
  npm run preview
  ```

* **Tip ve Kod Denetimi (Linting):**
  ```bash
  npm run lint
  ```

* **Birim Testleri (Unit Tests):**
  ```bash
  npm test
  ```
  *(Node yerleşik test koşucusu: `node --import tsx --test src/test/*.spec.ts`).*
