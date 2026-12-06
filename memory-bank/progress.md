# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; `<= 3` aktif GPU katman bütçeli rAF birleştirilmiş pinch-zoom mimarisi (`WeakMap` boyut önbelleği, `touch-action: pan-x pan-y`, sıfır kare içi DOM okuması), hem Değerler Tablosu (`MetricsComparison`) hem Sorun Kartlarında (`AuditIssueCard`) madde işaretli çoklu değer listeleri ve kural eşleşme göstergeleriyle güncellenip **55/55** birim testi, `tsc --noEmit` ve Vite üretim derlemesiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel/dokunmatik doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Üretim Derlemesi (`@qa-final`)
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`), doğruluk/round-trip/çoklu değer testleri (`accuracyImprovements.spec.ts`: **12/12**), viewer DOM / geometrik ölçekleme / `WeakMap` önbellek / GPU katman / `computeDirectZoomScrollTarget` testleri (`viewerDomUtils.spec.ts`: **14/14**) ve kayıpsız motor/geçiş testleri (`engineAndPerfImprovements.spec.ts`).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata** (exit 0).
- [x] `npm test`: **55/55 birim testi başarılı (8 paket)** (`0` başarısız, `0` atlanan, `883.34ms`; `viewerDomUtils`: **14/14**, `accuracyImprovements`: **12/12**).
- [x] `npm run build`: `copy:docxodus` (Docxodus 17.0.0, `public/docxodus/` içinde 45 doğrulanmış varlık) + Vite üretim derlemesi `7.14s` sürede (`2186` modül) **0 hata** ile tamamlandı:
  - `index`: `447.19 kB` (gzip `124.39 kB`)
  - `index.css`: `65.19 kB` (gzip `11.27 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `DocxDocumentViewer`: `36.90 kB` (gzip `12.23 kB`)
  - `DocxDocumentViewer.css`: `36.87 kB` (gzip `7.98 kB`)

### 2. Formatiq `react-docxodus-viewer` Önizleyici & Pinch-Zoom GPU/Performans Mimarisi
- [x] **rAF Birleştirilmiş Doğrudan Sayfa Ölçekleme & Sıfır Layout Okuması (`useSmoothZoom.ts`, `viewerDomUtils.ts`):**
  - `.rdv-paginated-document` iç içe önizleme dönüşümleri, `computeZoomPreviewTransform` ve kare içi `gap`/`padding` mutasyonları ile `getBoundingClientRect()` okumaları kaldırıldı.
  - `ZoomGestureSession` (`beginZoomSession` / `applyZoomFrame`) jest başında tek ölçüm yapıp kare içinde önbellekli `session.pages` üzerinde `scalePageBoxes` ve O(1) `computeDirectZoomScrollTarget` çalıştırır.
  - `handleTouchMove` tek `requestAnimationFrame` ile birleştirildi; `setZoomPercent` güncellemeleri `100ms` ile sınırlandırıldı (jest bitişi, unmount, `enabled=false` ve `setZoomImmediate` durumlarında temizlenir).
- [x] **`WeakMap` Boyut Önbelleği & `<= 3` Aktif GPU Katmanı (`viewerDomUtils.ts`):**
  - `resolvePageBaseDimensions` ölçeksiz sayfa boyutlarını `WeakMap<HTMLElement, PageBaseDimensions>` içinde saklar.
  - `ensureShadowZoomLayoutStyle` opak `#ffffff !important` sayfa arka planı, `:not([data-formatiq-zoom-active="true"])` için `will-change: auto !important` ve yalnızca `[data-formatiq-zoom-active="true"]` için `will-change: transform !important; backface-visibility: hidden;` uygular; `setZoomActivePages(..., 1)` ile yalnızca görünür `<= 3` sayfa GPU'ya alınır ve `clearZoomActivePages` ile sıfırlanır.
- [x] **Dokunmatik Pan & Araç Çubuğu İzolasyonu (`src/index.css`, `DocxDocumentViewer.tsx`, `ViewerToolbar.tsx`):**
  - `.rdv-pages` üzerine `touch-action: pan-x pan-y` ve `overscroll-behavior: contain` eklendi.
  - `ViewerToolbar` `React.memo` ile sarmalandı; `<MemoizedPaginatedDocument scale={1} />` ile sıfır satır kayması ve sol üst (`top-3 left-3`) `"Genişliğe Sığdır"` butonu korundu.
- [x] **Korunan Önizleyici Özellikleri:** `DocxPreviewProvider.tsx` tekil paylaşımlı WASM Worker + `warmDocxodusRuntime()`, `@container` tabanlı `h-12` araç çubuğu, üst konumlu tema uyumlu yükleme yüzeyleri, 700ms programatik sayfa sıçrama kilidi, View Transitions tam ekran geçişi ve her zaman beyaz A4 kâğıt (`color-scheme: light`).

### 3. Yapılandırılmış Madde İşaretli Çoklu Değer Gösterimi & Orantılı Denetim
- [x] **Veri Modeli & Dağılım Biçimlendirici (`document.ts`, `distributionFormatter.ts`):** `DetectedValueListItem` (`text`, `matchState`), `AuditIssue.actualItems`, `buildCountedValueItems` ve `buildHeadingProfileItems` eklendi; `formatHeadingProfileLabel` ortaklaştırıldı ve azalan adet sıralaması ile `'match' | 'mismatch' | 'neutral'` durumları sağlandı.
- [x] **Tüm Denetleyicilerde `actualItems` (`marginChecker.ts`, `typographyChecker.ts`, `headingChecker.ts`, `visualsChecker.ts`):** Kağıt boyutu, yönelim, 7 kenar boşluğu (`bölüm`), gövde tipografisi (`paragraf`), dipnot (`dipnot`), blok alıntı (`alıntı`), H1–H4 başlık kuralları (`adet`), tablo kenarlık/punto (`tablo`) ve tablo/şekil başlıkları (`adet`) için aktif kural `isMatch` yüklemleriyle `actualItems` üretildi.
- [x] **Madde İşaretli Değerler Tablosu & Sorun Kartları (`DocumentAuditView.tsx`, `MetricsComparison.tsx`, `AuditIssueCard.tsx`):**
  - `DocumentAuditView.tsx` içinde `buildNumericMetricRow`, `buildHeadingLevelRow` (ilk olmayan `page_break_before` indeks muafiyetiyle) ve ortak `buildCaptionPositionRow` yardımcısıyla `01`–`05` kategorilerinde `detectedItems` dolduruldu.
  - `MetricsComparison.tsx` ve `AuditIssueCard.tsx` ortak `resolveDetectedItemStyle` kullanarak `<= 1` değerde tek satır (`break-words`), `>= 2` değerde ise kural eşleşme noktalı (`emerald` / `rose` / `amber` / `zinc`) `<ul>` liste sunar.

### 4. AutoFixer Motoru & Studio Arayüzü
- [x] `docxAutoFixer.ts`: Asılı girintili Kaynakça koruması, tek sayfalık kapak koruması, `w:firstLine="0"`, `page_break_before: false` onarımı, tablo hücre bazında kalıtsal font çözümlemesi, ECMA-376 çocuk sırası ve tek turlu Worker `reparsed` yenilemesi korundu.
- [x] Mobil üst bar (`40×40px` köşe rozetli `Kurallar` butonu), "Mürekkep Laciverti & Sıcak Arduvaz" paleti, senkron `LegalModal`, aşamalı Türkçe yükleme yaşam döngüsü (`uploadPhase`) ve `01–06` gruplu **29 kural alanı** korundu.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/dokunmatik doğrulaması (mobil/trackpad pinch-zoom akıcılığı, `<= 3` GPU katmanı ile sıfır sayfa kaybolması, Değerler Tablosu ve Sorun Kartlarında madde işaretli çoklu değer listeleri ile kural eşleşme renkleri).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
