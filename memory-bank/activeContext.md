# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Pinch-Zoom GPU Katman Optimizasyonu & Akıcı Doğrudan Ölçekleme (`src/index.css`, `viewerDomUtils.ts`, `useSmoothZoom.ts`, `ViewerToolbar.tsx`, `DocxDocumentViewer.tsx`, `viewerDomUtils.spec.ts`):**
  * `.rdv-paginated-document` üzerindeki iç içe önizleme dönüşümleri, `computeZoomPreviewTransform` ve kare içi `gap`/`padding` mutasyonları ile `getBoundingClientRect()` düzen (layout) okumaları tamamen kaldırıldı.
  * `.rdv-pages` üzerine `touch-action: pan-x pan-y` ve `overscroll-behavior: contain` eklenerek tarayıcı yerel pan kaydırması korunurken çift parmak pinch-zoom çakışması engellendi.
  * `resolvePageBaseDimensions` ile ölçeksiz sayfa boyutları `WeakMap<HTMLElement, PageBaseDimensions>` içinde önbelleğe alındı; `ZoomGestureSession` (`beginZoomSession` / `applyZoomFrame`) jest süresince `setZoomActivePages(..., 1)` ile yalnızca görünür `<= 3` sayfayı GPU katmanına (`[data-formatiq-zoom-active="true"]`) terfi ettirir ve `computeDirectZoomScrollTarget` ile O(1) kaydırma hedefini sıfır DOM okumasıyla hesaplar.
  * `handleTouchMove` tek `requestAnimationFrame` ile birleştirildi (rAF coalescing), React `setZoomPercent` güncellemeleri `100ms` ile sınırlandırıldı (kapanışta son değer + `clearZoomActivePages` temizliği) ve `ViewerToolbar` `React.memo` ile sarmalandı.
* **Yapılandırılmış Madde İşaretli Çoklu Değer Gösterimi (`document.ts`, `distributionFormatter.ts`, `*Checker.ts`, `DocumentAuditView.tsx`, `MetricsComparison.tsx`, `AuditIssueCard.tsx`, `accuracyImprovements.spec.ts`):**
  * `DetectedValueListItem` (`{ text: string; matchState?: 'match' | 'mismatch' | 'neutral' }`) ve `AuditIssue.actualItems?: DetectedValueListItem[]` modeli eklendi (`actualValue: string` korundu).
  * `distributionFormatter.ts` içinde `buildCountedValueItems` ve `buildHeadingProfileItems` yardımcıları oluşturuldu; mevcut `formatCountedValues` ve `summarizeHeadingProfiles` ortak `formatHeadingProfileLabel` mantığını paylaşacak şekilde birleştirildi.
  * Tüm 4 denetleyici (`marginChecker`, `typographyChecker`, `headingChecker`, `visualsChecker`) ve `DocumentAuditView` (`01`–`05` kategorileri) aktif kural eşleşme (`isMatch`) belirteçleriyle `actualItems` / `detectedItems` üretecek şekilde güncellendi.
  * Hem `MetricsComparison` hem `AuditIssueCard` ortak `resolveDetectedItemStyle` stil çözücüsünü kullanır; `<= 1` değerde tek satır (`break-words`) görünümü korurken `>= 2` değerde `'match'` (`emerald`), `'mismatch'` (`fail`/`critical` için `rose`, `warning` için `amber`) ve `'neutral'` (`zinc`) noktalı madde işaretli `<ul>` liste sunar.
* **Doğrulama Sonuçları (`@qa-final`):**
  * `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0)
  * `npm test`: **55/55** başarılı (`8` paket, `0` başarısız, `0` atlanan, `883.34ms`; `viewerDomUtils`: **14/14**, `accuracyImprovements`: **12/12**)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, `7.14s` (`2186` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; `index`: `447.19 kB` / gzip `124.39 kB`, `index.css`: `65.19 kB` / gzip `11.27 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `36.90 kB` / gzip `12.23 kB`, `DocxDocumentViewer.css`: `36.87 kB` / gzip `7.98 kB`)
* Canlı tarayıcı (görsel/dokunmatik pinch-zoom ve madde işaretli liste etkileşimi) doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Pinch-Zoom GPU Katmanı ve 60fps Doğrudan Ölçekleme (`src/index.css`, `viewerDomUtils.ts`, `useSmoothZoom.ts`, `ViewerToolbar.tsx`, `DocxDocumentViewer.tsx`)
- **`src/index.css` & `DocxDocumentViewer.tsx`:** `.formatiq-docxodus-host .rdv-pages` üzerinde `touch-action: pan-x pan-y;` ve `overscroll-behavior: contain;` tanımlandı (`scrollBehavior: 'auto'` yanında).
- **`src/features/viewer/viewerDomUtils.ts`:**
  - `resolvePageBaseDimensions` ile ölçeksiz sayfa boyutları `WeakMap<HTMLElement, PageBaseDimensions>` içinde önbelleğe alındı.
  - `ensureShadowZoomLayoutStyle` opak `#ffffff !important` sayfa arka planı, `:not([data-formatiq-zoom-active="true"])` için `will-change: auto !important` ve yalnızca `[data-formatiq-zoom-active="true"]` için `will-change: transform !important; backface-visibility: hidden;` kurallarıyla güncellendi.
  - `getActivePageBoxes`, `scalePageBoxes`, `setZoomActivePages`, `clearZoomActivePages`, `findAnchorPageFromList` ve `computeDirectZoomScrollTarget` dışa aktarıldı; `computeZoomPreviewTransform` kaldırıldı.
- **`src/features/viewer/useSmoothZoom.ts`:** `ZoomGestureSession` (`beginZoomSession` / `applyZoomFrame`) ile jest başında tek seferlik ölçüm + `<= 3` aktif sayfa GPU terfisi, kare içinde sıfır DOM okuması ve sıfır `gap`/`padding` mutasyonu, rAF birleştirilmiş `touchmove` (`pendingPinchSampleRef` + `pinchRafIdRef`), `100ms` throttled `setZoomPercent` ve jest bitiminde / unmount / `enabled=false` / `setZoomImmediate` anlarında `clearZoomActivePages` temizliği sağlandı.
- **`src/features/viewer/ViewerToolbar.tsx`:** `ViewerToolbar` `React.memo` ile sarmalanarak zoom jesti sırasındaki araç çubuğu yeniden çizimleri engellendi.
- **`src/test/viewerDomUtils.spec.ts`:** ShadowDOM CSS beklentileri güncellendi; `computeDirectZoomScrollTarget`, `WeakMap` boyut önbelleği ve `setZoomActivePages`/`clearZoomActivePages` testleri eklendi (**14/14** başarılı).

### 2. Yapılandırılmış Madde İşaretli Çoklu Değer Gösterimi (`document.ts`, `distributionFormatter.ts`, `*Checker.ts`, `DocumentAuditView.tsx`, `MetricsComparison.tsx`, `AuditIssueCard.tsx`)
- **`src/types/document.ts` & `src/core/auditor/distributionFormatter.ts`:** `DetectedValueListItem` ve `AuditIssue.actualItems` eklendi; `buildCountedValueItems` ve `buildHeadingProfileItems` (azalan adet sıralaması ve `'match' | 'mismatch' | 'neutral'` durumuyla) dışa aktarıldı; `formatHeadingProfileLabel` ortaklaştırıldı.
- **`marginChecker.ts`, `typographyChecker.ts`, `headingChecker.ts`, `visualsChecker.ts`:** Kağıt boyutu, yönelim, 7 kenar boşluğu (`bölüm`), gövde tipografisi (`paragraf`), dipnot (`dipnot`), blok alıntı (`alıntı`; çoklu alt kuralda `Yazı Boyutu:`, `Satır Aralığı:`, `Sol Girinti:` ön ekleriyle), H1–H4 başlıkları (`adet`), tablo kenarlık/punto (`tablo`) ve tablo/şekil başlıkları (`adet`) için `actualItems` üretildi; çok öğeli `description` metinlerindeki yinelenen `Algılanan: ...` dizgeleri temizlendi.
- **`src/features/audit/DocumentAuditView.tsx`:** `buildNumericMetricRow`, `buildHeadingLevelRow` (ilk olmayan `page_break_before` indeks muafiyetiyle) ve `01`–`05` kategorilerindeki tüm dağılım satırları (`buildCaptionPositionRow` ortak yardımcısıyla) `detectedItems` üretecek şekilde güncellendi.
- **`src/features/audit/components/MetricsComparison.tsx` & `AuditIssueCard.tsx`:** Ortak `resolveDetectedItemStyle` kullanıldı; `<= 1` öğede tek satır (`break-words`), `>= 2` öğede ise `MetricsComparison` hücresinde (`align-top`) ve `AuditIssueCard` açıklaması altında `Hedef: {issue.ruleExpected}` rozetiyle birlikte madde işaretli `<ul>` liste sunumu uygulandı.
- **`src/test/accuracyImprovements.spec.ts`:** `buildCountedValueItems`, `buildHeadingProfileItems` ve `runDocumentAuditEngine` `issue.actualItems` sıralama/eşleşme durumları için yeni birim testler eklendi (**12/12** başarılı).

### 3. Korunan Önceki Kilometre Taşları
- Sıfır kelime/satır kaymalı `<MemoizedPaginatedDocument scale={1} />` geometrik 2D ölçekleme ve üst düzey `.page-box` ayrımı (`isTopLevelActivePageBox`), sol üst `"Genişliğe Sığdır"` butonu, AutoFixer 5 hedefli onarım (asılı girintili Kaynakça ve tek sayfalık kapak koruması, `w:firstLine="0"`, `page_break_before: false`, tablo hücre kalıtsal font çözümlemesi), tek turlu Worker `reparsed` akışı, "Mürekkep Laciverti & Sıcak Arduvaz" tasarım sistemi, 700ms programatik sayfa kilidi ve View Transitions tam ekran geçişi eksiksiz korunmuştur.

---

## Aktif Kararlar ve İlkeler
1. **Bütçeli GPU Katmanlı Pinch-Zoom:** `<MemoizedPaginatedDocument scale={1} />` sabit kalır; pinch/wheel jestlerinde yalnızca görünür `<= 3` sayfa `setZoomActivePages` ile GPU katmanına çıkarılır, `WeakMap` boyut önbelleği sayesinde kare içinde sıfır DOM okuması ve sıfır `gap`/`padding` mutasyonu yapılır, `.rdv-pages` üzerinde `touch-action: pan-x pan-y` korunur.
2. **Yapılandırılmış Çoklu Değer Gösterimi:** Tek değerler tek satır (`break-words`) kalırken, `>= 2` farklı değer tespit edildiğinde hem Değerler Tablosu (`MetricsComparison`) hem Sorun Kartları (`AuditIssueCard`) adetli ve kural eşleşme durumuna göre renklendirilmiş madde işaretli liste gösterir.
3. **Adetli Tam Dağılım & Orantılı Ciddiyet:** Tüm farklı değerler adetleriyle listelenir; tek bir aykırı öğe bile (`resolveProportionalSeverity`) sessizce gizlenmeden raporlanır.
4. **Kayıpsız & Güvenli AutoFixer:** Asılı girintili Kaynakça girişleri, tek sayfalık belgeler, kalıtsal stil girintileri/sayfa sonları ve tablo hücre stilleri deterministik olarak korunur veya açık OpenXML öznitelikleriyle düzeltilir.
5. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı görsel/etkileşim kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
