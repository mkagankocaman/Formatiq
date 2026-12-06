# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; **"Mürekkep Laciverti & Sıcak Arduvaz"** tasarım sistemi, sadeleştirilmiş mobil üst bar (`40×40px` ikon `Kurallar` butonu), `@container` tabanlı `h-12` önizleme araç çubuğu + köşe `"Genişliğe Sığdır"` butonu, sabit `14px`/`16px` boşluklu sıfır-titreşim 60fps GPU zoom, üst konumlu tema uyumlu yükleme katmanları, 700ms programatik sayfa sıçrama kilidi, kayıpsız OpenXML onarım motoru ve **40/40** birim testiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Üretim Derlemesi
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`), doğruluk testleri (`accuracyImprovements.spec.ts`), viewer DOM / sabit boşluklu GPU zoom / programatik sayfa kilidi testleri (`viewerDomUtils.spec.ts`: **11/11**) ve kayıpsız motor/geçiş testleri (`engineAndPerfImprovements.spec.ts`).
- [x] `npm test`: **40/40 birim testi başarılı (7 paket)** (`0` başarısız, `0` atlanan, `893.01ms`).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: `copy:docxodus` (Docxodus 17.0.0, `public/docxodus/` içinde 45 doğrulanmış varlık) + Vite üretim derlemesi `7.39s` sürede **0 hata** ile tamamlandı:
  - `index`: `420.65 kB` (gzip `117.54 kB`)
  - `index.css`: `64.00 kB` (gzip `11.15 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `DocxDocumentViewer`: `34.56 kB` (gzip `11.40 kB`)

### 2. Mobil Üst Bar, Tasarım Sistemi, Yükleme Akışı & `01–06` Studio Arayüzü
- [x] **Mobil Üst Bar Sadeleştirmesi (`Navbar.tsx`, `App.tsx`):** `Navbar.tsx` içinden `Shield` ikonu, `Gizlilik ve KVKK` butonu ve kullanılmayan `onOpenLegal` prop'u kaldırıldı (`DocumentAuditView` ve `Footer` üzerinde yasal modal korundu); mobil `Kurallar` (`md:hidden`) `<ThemeToggle />` solunda `relative w-10 h-10` yalnızca `SlidersHorizontal` ikonlu düğmeye ve `activeCount > 0` iken genişliği artırmayan köşe rozetine (`absolute -top-1.5 -right-1.5`) dönüştürüldü.
- [x] **Tasarım Sistemi & Marka İkonu:** `public/favicon.svg`, `index.html`, `src/index.css` (`@theme` `--color-ink-*` tokenları, `#F7F8FA`/`#0C1017` yüzeyler, View Transitions CSS + `prefers-reduced-motion`, daima beyaz `.rdv-paginated-document`) ve tüm arayüz/kural bileşenleri sıcak arduvaz ve mat mürekkep (`#1E3A5F`) paletiyle hizalıdır.
- [x] **Aşamalı Yükleme & Üst Konumlu Tema Uyumlu Yükleme Kartı:** `useDocumentStore.ts` (`uploadPhase: 'idle' | 'reading' | 'analyzing'`), `DocumentUploadArea.tsx` (`"Belge yükleniyor..."` → `"Belge işleniyor..."` + giriş kilidi) ve `DocumentAuditView.tsx` (`PreviewLoadingFallback`: üst konumlu `items-start justify-center pt-8 sm:pt-12 px-4`, `#F3F5F8`/`#111620` dış ve `#FFFFFF`/`#161D2B` iç kart yüzeyi, anında rAF önizleme ön-ısıtması).
- [x] `LegalModal.tsx` & `App.tsx`: `activeDocId` + `onSelectDocId` ile senkron kontrollü sekme yönetimi (1 karelik `KVKK` sıçraması giderildi).
- [x] Yalnızca `.docx` kabulü, `.doc`/bozuk dosyalarda `errorMessage` + kapatılabilir Türkçe uygulama içi uyarı banner'ı (`0` `alert()` çağrısı).
- [x] `AuditIssueCard.tsx`, `MetricsComparison.tsx` & `DocumentAuditView.tsx`: `01–06` kategori başlıkları, `MetricsComparison` altında `01–06` gruplu **29 kural alanı** ve tek turlu Worker `reparsed` verisiyle canlı `Orijinal` / `Düzeltilmiş` rapor ve ölçüm geçişi.

### 3. Formatiq `react-docxodus-viewer` Önizleyici, Sabit Boşluklu GPU Zoom & Sayfa Kilidi
- [x] `DocxPreviewProvider.tsx`: Tekil paylaşımlı WASM Worker (`HasSharedDocxodusProviderContext`) ve `warmDocxodusRuntime()` ön-ısıtması.
- [x] `ViewerToolbar.tsx`: Ortadaki `%` reset butonu ve `onResetZoom` prop'u kaldırıldı; tek satır `h-12` düzen, gruplanmış `−` | `+` zoom kutusu, serbest düzenlenebilir sayfa girişi (`16px` mobil font) ve Tailwind v4 `@container` kırılımları (`w-8 @[326px]:w-9 @[360px]:w-10 h-10`) ile `320px`, `360px`, `390px+` ve `1024px` split-screen genişliklerinde sıfır kırpılma.
- [x] `DocxDocumentViewer.tsx`:
  - `TOOLBAR_HEIGHT = 48`, `MIN_PAGES_VERTICAL_PADDING = 32`, `PAGE_GAP_PX = 14`; mobil `<640px` `horizontalGutter = 34px` (`2 * 16 + 2`) ile `%100` Genişliğe Sığdır durumunda sıfır yatay taşma.
  - `isPaginatedReady && Math.abs(Math.round(zoomPercent) - 100) >= 1` iken sağ alt köşede yüzen `"Genişliğe Sığdır"` hap butonu.
  - Beyaz A4 iskelet parlaması olmadan üst konumlu (`items-start justify-center pt-8 sm:pt-12 px-4`) açık/koyu tema uyumlu yükleme yüzeyi.
  - `handleGoToPage` çağrısında 700ms programatik sayfa kilidi (`shouldAcceptVisiblePage`, pasif `scrollend`/`wheel`/`touchstart`/`pointerdown` bırakma + belge değişimi/unmount temizliği) ile `1 → 2 → 1 → 2` sıçraması giderildi.
  - View Transitions tam ekran geçişi (`formatiq-viewer-transition`, CSS fallback + ESC + orantılı scroll geri yükleme), `#` çapa scroll kilidi, keep-alive scroll geri yükleme ve her zaman beyaz A4 kâğıt (`color-scheme: light`).
- [x] `useSmoothZoom.ts` & `viewerDomUtils.ts`: `VIEWER_PAGE_GAP_PX = 14`, `VIEWER_CONTAINER_PADDING_PX = 16` ShadowDOM CSS kuralları (`margin-top/bottom: 0 !important`), GPU önizleme sırasında ters ölçekli satır içi `gap` (`14 / scale`) ve `padding` (`16 / scale`), `clearPreviewTransform` ile `getBoundingClientRect()` öncesi temizlik, çok sayfalı sabit boşluk/dolgu hesaplı `computeZoomPreviewTransform`, `ProgrammaticPageLock` ve `shouldAcceptVisiblePage`.

### 4. Çekirdek OpenXML Algılama & Otomatik Düzeltme Motoru
- [x] `styleResolver.ts`: `getDirectChildElement` ile `<w:tblStylePr>`, `<w:pPrChange>` ve `<w:rPrChange>` izolasyonu + `styleId` çakışmasında paragraf stili önceliği.
- [x] `openXmlParser.ts`: Punto duyarlı `exact`/`atLeast` satır aralığı (`effectiveFontSizePt * 20`), ağırlıklandırılmış `isHeadingItalic`, ayrı `tableCaptionSizeCharCount`/`figureCaptionSizeCharCount`, tüm blok alıntılar üzerinden baskın değer agregasyonu ve ortak `hasPrecedingPageBreak`.
- [x] `numberingChecker.ts`, `visualsChecker.ts` & `typographyChecker.ts`: `hide_on_first_page: false` ilk sayfa görünürlük kontrolü, ayrı tablo/şekil başlık puntosu denetimi ve blok alıntıların (`lineSpacing` dahil) `'visuals'` kategorisine hizalanması.
- [x] `docxAutoFixer.ts`, `headerFooterHelpers.ts` & `xmlHelpers.ts`: Kapak sayfası dokunulmazlığı (`protectFirstPage`), kurum adı/görsel korumalı kayıpsız üst/altbilgi sayfa numaralandırma, güvenli bitişik başlık taşıma, ECMA-376 çocuk sırası (`RPR_SEQUENCE`/`TBLPR_SEQUENCE`), açık `w:val="0"` ile kalıtsal stil kapatma ve dipnot `w:id <= 0` ayırıcı koruması.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (mobil üst bar `Kurallar` ikon butonu, 320px–360px `@container` önizleme araç çubuğu, köşe `Genişliğe Sığdır` butonu, sabit boşluklu GPU zoom/pinch, tema uyumlu yükleme yüzeyi ve sayfa geçişi).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
