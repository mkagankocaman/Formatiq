# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* `react-docxodus-viewer` içindeki `PaginatedDocument` bileşeninin `.rdv-paginated-document` altındaki iç çocuk `<div>` üzerinde asenkron oluşturduğu `ShadowRoot` nedeniyle çalışmayan sayfa içi `scrollIntoView` izolasyonu (`src/features/viewer/viewerDomUtils.ts`, `DocxDocumentViewer.tsx`) düzeltildi ve yakalama aşaması (capture-phase) dinleyicileriyle yarış durumu giderildi.
* `npm run lint` (`tsc --noEmit`: 0 hata), `npm test` (`27/27` test, `6` paket, `0` hata, `0` atlanan, `367.81ms`) ve `npm run build` (`vite build`: `3.40s`, `DocxDocumentViewer` `9.55 kB` / gzip `3.69 kB`) doğrulandı.
* Canlı tarayıcı (headless/görsel) UI doğrulaması sandbox ortamında Playwright/Chromium kurulu olmadığı için çalıştırılmadı; kullanıcının `npm run dev` ile manuel görsel kontrolünü bekliyor.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Marka İkonu, Sade Üst Bar & Senkron Yasal Modal
- **Lacivert Logo & Sade Başlık (`src/components/layout/Navbar.tsx`):** Sol üst logo kutusu `public/favicon.svg` ile uyumlu `bg-gradient-to-tr from-[#1d4ed8] to-[#0f172a] text-white shadow-xs` görünümüne döndürüldü; `"Formatiq"` yanındaki `"Word (.docx) Biçim Denetimi"` alt başlığı kaldırıldı.
- **Sıfır Kare Yasal Sekme Geçişi (`src/features/legal/LegalModal.tsx`, `src/App.tsx`):** `LegalModal` içindeki `useEffect` sekme senkronizasyonu kaldırılarak `activeDocId` ve `onSelectDocId` doğrudan `App.tsx` tarafından senkron kontrol edildi; Gizlilik / Kullanım Koşulları / Yasal Uyarı açılışındaki 1 karelik `KVKK` sıçraması giderildi.

### 2. Paylaşımlı `DocxPreviewProvider`, Tam Tek Sayfa Yüksekliği & İç Scroll Kilidi
- **Paylaşımlı Tekil Worker & Ön-Isıtma (`src/features/viewer/DocxPreviewProvider.tsx`, `src/features/viewer/index.ts`, `src/features/audit/DocumentAuditView.tsx`):** `DocxPreviewProvider` (`HasSharedDocxodusProviderContext` + `resolveDocxodusWasmBasePath()` + `warmDocxodusRuntime()`) eklendi; `DocumentAuditView.tsx` içinde `React.lazy()` + `<Suspense>` ile `Orijinal` ve `Düzeltilmiş` önizleyicileri tek WASM Worker altında birleştirildi ve belge yüklendiğinde `requestIdleCallback` / `setTimeout` ile arka planda ön-ısıtma eklendi.
- **Dinamik Tek Sayfa Yüksekliği & Dış Scroll Kilidi (`src/features/viewer/DocxDocumentViewer.tsx`, `src/features/viewer/viewerDomUtils.ts`, `src/index.css`):** `getPaginatedShadowRoot()` `.rdv-paginated-document` altındaki tüm düğümlerde gerçek açık `shadowRoot`'u bulacak şekilde güncellendi; `findFirstPageElement()` `[inert]` sahneleme kopyalarını atlayacak şekilde sertleştirildi ve `wrapperRef` ile `shadowRoot` üzerinde `pointerdown`/`click`/`change`/`keydown` capture dinleyicileri eklenerek ileri/geri ok tuşları ve `#` bağlantılarının yalnızca `.rdv-pages` içinde kaydırma yapması garanti altına alındı.
- **Tam Ekran, Sade Bar & Türkçe Yerelleştirme:** `showSettingsButton={false}`, `showUploadButton={false}`, `showRevisionsTab={false}`, `fitMode="page-width"` ayarlandı; `Tam Ekran` (`Maximize2`/`Minimize2`, `ESC`, `100dvh`) eklendi ve araç çubuğu ipuçları Türkçeleştirildi.

### 3. OpenXML Algılama Doğruluğu, `01–06` Tutarlılık & Canlı Düzeltilmiş Denetim
- **Parser & Auditor İyileştirmeleri (`src/core/parser/styleResolver.ts`, `openXmlParser.ts`, `src/core/auditor/numberingChecker.ts`, `typographyChecker.ts`, `src/test/accuracyImprovements.spec.ts`):**
  - `styleResolver.ts`: `getDirectChildElement` ile `<w:tblStylePr>`, `<w:pPrChange>` ve `<w:rPrChange>` sızıntıları izole edildi; `styleId` çakışmasında paragraf stiline öncelik verildi.
  - `openXmlParser.ts`: `exact`/`atLeast` satır aralığı `effectiveFontSizePt * 20` ile hesaplandı; başlık italik tespiti `italicCharWeight`/`nonItalicCharWeight` ağırlıklandırmasına geçirildi; tablo/şekil başlık puntoları (`tableCaptionSizeCharCount` vs `figureCaptionSizeCharCount`) ayrıldı; blok alıntılarda ilk öğe yerine tüm blok alıntıların baskın değerleri hesaplandı.
  - `numberingChecker.ts` & `typographyChecker.ts`: `hide_on_first_page.exact === false` için ilk sayfa görünürlük denetimi (`page_number_first_page_hidden_warn` / `page_number_first_page_shown_ok`) eklendi; blok alıntı maddeleri `'visuals'` kategorisine alındı ve dipnot `lineSpacing` toleransı (`0.06`) hizalandı.
  - `accuracyImprovements.spec.ts` ile 8 yeni doğruluk testi eklendi (toplam `24/24` test, `5` paket).
- **`.docx` Doğrulama, Uygulama İçi Uyarı & Canlı Sonuçlar (`src/store/useDocumentStore.ts`, `DocumentUploadArea.tsx`, `AuditIssueCard.tsx`, `MetricsComparison.tsx`, `DocumentAuditView.tsx`):**
  - Yalnızca `.docx` kabul edildi; `.doc` veya bozuk dosyalarda store `errorMessage` üzerinden kapatılabilir Türkçe uyarı kutuları gösterildi (0 `alert()`).
  - `MetricsComparison.tsx` ve `AuditIssueCard.tsx` `01–06` kategori başlıklarında eşitlendi; `DocumentAuditView.tsx` tüm 27 kural alanını gruplu tabloya ekledi.
  - `handleAutoFix` sonrası üretilen `fixedBlob` yeniden ayrıştırılarak (`fixedFileDetails`, `fixedDocumentText`) Rapor ve Ölçümler sekmelerinde canlı `Orijinal` / `Düzeltilmiş` geçişi sağlandı.

---

## Aktif Kararlar ve İlkeler
1. **Tam Doğrulama (Round-Trip Verification):** AutoFixer sonrası üretilen `.docx` belgesi `AuditService.parseDocx` + `computeAuditReport` ile yeniden değerlendirilip kullanıcıya canlı `Düzeltilmiş` sekmesinde gösterilir.
2. **Önce Mobil, Tekil Worker & Hafiflik:** Ağır WASM önizleyici modülleri `React.lazy` ile ayrılır ve tüm önizleme slotları tek bir `<DocxPreviewProvider>` Worker'ı paylaşır.
3. **Kağıt Doğruluğu:** Word önizleme kâğıdı arayüz temasından bağımsız olarak daima beyaz A4 kalır.
4. **Görsel Tarayıcı Doğrulaması:** Sandbox ortamında headless browser bulunmadığı için son görsel doğrulama kullanıcının yerel `npm run dev` oturumuna bırakılmıştır.
