# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; paylaşımlı tekil Worker `DocxPreviewProvider` + dinamik tek sayfa yükseklikli ve dış scroll kilitli `DocxDocumentViewer` önizleyicisi, 6 yeni OpenXML algılama/denetim doğruluk iyileştirmesi (`24/24` test), `01–06` gruplu 27 alanlık ölçüm tablosu, düzeltme sonrası canlı `Orijinal` / `Düzeltilmiş` denetim geçişi, lacivert marka ikonu ve `.docx` doğrulama akışıyla derlenmiş ve doğrulanmıştır. *(Not: Headless tarayıcı UI kontrolü sandbox'ta Playwright/Chromium bulunmadığından çalıştırılmamıştır; kullanıcının `npm run dev` ile manuel doğrulaması beklenmektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Üretim Derlemesi
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`) ve doğruluk test paketi (`src/test/accuracyImprovements.spec.ts`).
- [x] `npm test`: **24/24 birim testi başarılı across 5 suites** (`0` hata, `0` atlanan, `530.51ms`).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: `copy:docxodus` (Docxodus 17.0.0, `public/docxodus/` içinde 45 doğrulanmış varlık) + Vite üretim derlemesi `4.77s` sürede **0 hata** ile tamamlandı:
  - `dist/assets/index-CoGWFIrB.js`: `471.22 kB` (`gzip: 134.45 kB`)
  - `dist/assets/DocxPreviewProvider-DKVDC2Gb.js`: `430.03 kB` (`gzip: 125.44 kB`)
  - `dist/assets/DocxDocumentViewer-BR2FoZVn.js`: `8.71 kB` (`gzip: 3.50 kB`)
  - `dist/assets/ooxml-BkdnJ5Rr.js`: `98.86 kB` (`gzip: 37.48 kB`)
  - `dist/assets/motion-D5iXEkfm.js`: `96.80 kB` (`gzip: 32.32 kB`)
  - `dist/assets/docx.worker-BCgEUNW4.js`: `161.66 kB` / `dist/assets/docxodus.worker-B2YKyXok.js`: `20.48 kB`
  - `dist/assets/index-D6-iOYM4.css`: `58.78 kB` (`gzip: 10.06 kB`) / `dist/assets/DocxDocumentViewer-DrdPkSIT.css`: `36.87 kB` (`gzip: 7.98 kB`)

### 2. Marka, Modal Kontrolü, Dosya Doğrulama & `01–06` Studio Arayüzü
- [x] `Navbar.tsx`: `public/favicon.svg` ile eşleşen lacivert gradyan logo (`from-[#1d4ed8] to-[#0f172a]`) geri getirildi ve `"Word (.docx) Biçim Denetimi"` alt başlığı kaldırıldı.
- [x] `LegalModal.tsx` & `App.tsx`: `activeDocId` + `onSelectDocId` ile senkron kontrollü sekme yönetimi (1 karelik `KVKK` sıçraması giderildi).
- [x] `useDocumentStore.ts`, `DocumentUploadArea.tsx` & `DocumentAuditView.tsx`: Yalnızca `.docx` kabulü, `.doc`/bozuk dosyalarda `errorMessage` + kapatılabilir Türkçe uygulama içi uyarı banner'ı (0 `alert()` çağrısı).
- [x] `AuditIssueCard.tsx`, `MetricsComparison.tsx` & `DocumentAuditView.tsx`: `01–06` kategori başlıkları ve `MetricsComparison` altında `01–06` gruplu 27 kural alanı + canlı `Orijinal` / `Düzeltilmiş` rapor ve ölçüm geçişi (`fixedFileDetails` / `fixedDocumentText`).
- [x] Mobil odaklı `44px`/`16px` kural formları, tekil `Kurallar` butonu, nötr `zinc` tasarım dili ve masaüstü akıcı panel animasyonu korundu.

### 3. Paylaşımlı `react-docxodus-viewer` Önizleyici (`DocxPreviewProvider` & `DocxDocumentViewer`)
- [x] `DocxPreviewProvider.tsx`: Tekil paylaşımlı WASM Worker (`HasSharedDocxodusProviderContext`) ve `warmDocxodusRuntime()` idle ön-ısıtması (`requestIdleCallback` / `setTimeout`).
- [x] `DocxDocumentViewer.tsx` & `src/index.css`: Sabit `72dvh` sınırı kaldırılarak (`--rdv-max-height: none`) `[data-page-number="1"]` gerçek yüksekliğine göre dinamik tek sayfa açılışı.
- [x] `.rdv-pages` iç `scrollIntoView` yaması (shadowRoot + light DOM) ile ileri/geri sayfa geçişlerinde dış `<main>` kayma kilidi.
- [x] `showSettingsButton={false}`, `Tam Ekran` (`ESC` + `100dvh`), Türkçe araç çubuğu yerelleştirmesi, keep-alive montaj ve beyaz A4 kâğıt semantiği (`color-scheme: light`).

### 4. Çekirdek OpenXML Algılama & Otomatik Düzeltme Motoru
- [x] `styleResolver.ts`: `getDirectChildElement` ile `<w:tblStylePr>`, `<w:pPrChange>` ve `<w:rPrChange>` izolasyonu + `styleId` çakışmasında paragraf stili önceliği.
- [x] `openXmlParser.ts`: Punto duyarlı `exact`/`atLeast` satır aralığı (`effectiveFontSizePt * 20`), ağırlıklandırılmış `isHeadingItalic`, ayrı `tableCaptionSizeCharCount`/`figureCaptionSizeCharCount`, tüm blok alıntılar üzerinden baskın değer agregasyonu.
- [x] `numberingChecker.ts` & `typographyChecker.ts`: `hide_on_first_page: false` ilk sayfa görünürlük kontrolü ve blok alıntıların `'visuals'` kategorisine hizalanması.
- [x] `docxAutoFixer.ts`: Kapak sayfası dokunulmazlığı (`protectFirstPage`) dahil tam kapsamlı OpenXML onarımı.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı/görsel doğrulaması (sandbox ortamında headless browser kurulu olmadığı için çalıştırılmadı).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
