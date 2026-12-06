# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Mobil üst bar sadeleştirmesi ve önizleyici ince ayarları (5 iyileştirme)** tamamlandı:
  * Mobil üst barda `Gizlilik ve KVKK` butonu kaldırıldı ve `Kurallar` butonu `<ThemeToggle />` solunda köşe rozetli `40×40px` ikon düğmesine dönüştürüldü.
  * `ViewerToolbar` içindeki ortadaki `%` sıfırlama düğmesi kaldırılarak `@container` tabanlı `h-12` (360px+ `40×40px` dokunma hedefli) araç çubuğu ve `%100` dışındaki yakınlaştırmalarda sağ alt köşede yüzen `"Genişliğe Sığdır"` butonu eklendi.
  * Sabit `14px` sayfa boşluğu ve `16px` konteyner dolgusu ShadowDOM + ters ölçekli GPU önizleme zoom aşamasına işlenerek sıfır-titreşim zoom sağlandı.
  * Önizleme yükleme yüzeyleri beyaz A4 iskelet parlaması olmadan üst konumlu, açık/koyu tema uyumlu kart tasarımına geçirildi.
  * Programatik sayfa geçişlerinde `700ms` sayfa kilidi (`shouldAcceptVisiblePage`) ile `1 → 2 → 1 → 2` sayfa numarası sıçraması giderildi.
* Doğrulama sonuçları:
  * `npm run lint` (`tsc --noEmit`): **0 hata**
  * `npm test`: **40/40** başarılı (`7` paket, `0` başarısız, `0` atlanan; `viewerDomUtils.spec.ts`: `11/11`, `893.01ms`)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, `7.39s` (Docxodus 17.0.0 45 varlık; `index`: `420.65 kB` / gzip `117.54 kB`, `index.css`: `64.00 kB` / gzip `11.15 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `34.56 kB` / gzip `11.40 kB`)
* Canlı tarayıcı (görsel/etkileşimli) doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Mobil Üst Bar Sadeleştirmesi (`Navbar.tsx`, `App.tsx`)
- **`src/components/layout/Navbar.tsx`:** `Shield` ikonu, `Gizlilik ve KVKK` düğmesi ve kullanılmayan `NavbarProps`/`onOpenLegal` prop'u kaldırıldı. Mobil `Kurallar` (`md:hidden`) butonu `<ThemeToggle />` hemen solunda `relative w-10 h-10` yalnızca `SlidersHorizontal` ikonlu bir düğmeye dönüştürüldü; aktif/pasif durum, erişilebilir `aria-label`/`aria-expanded`/`title` ve `activeCount > 0` iken genişliği büyütmeyen köşe rozeti (`absolute -top-1.5 -right-1.5`, `min-w-[18px] h-[18px]`) eklendi.
- **`src/App.tsx`:** `<Navbar />` üzerinden `onOpenLegal={openLegalModal}` kaldırıldı (`DocumentAuditView` ve `Footer` üzerindeki yasal modal erişimi korundu).

### 2. `@container` Tabanlı Araç Çubuğu & Yüzen "Genişliğe Sığdır" Butonu (`ViewerToolbar.tsx`, `DocxDocumentViewer.tsx`)
- **`src/features/viewer/ViewerToolbar.tsx`:** Ortadaki `%` zoom sıfırlama butonu ve `onResetZoom` prop'u kaldırıldı; tek satır `h-12` düzende gruplanmış `−` | `+` zoom kutusu ve Tailwind v4 `@container` katmanları (`<div className="@container w-full shrink-0">`: `<326px` `w-8 h-10`, `@[326px]` `w-9 h-10`, `@[360px]` `w-10 h-10`, `@[520px]` geniş boşluk/input) uygulandı. `320px`, `360px`, `390px+` ve `1024px` split-screen genişliklerinde 3 basamaklı sayfa sayısı ve İndir butonu dahil kırpılma yaşanmaz.
- **`src/features/viewer/DocxDocumentViewer.tsx`:** `TOOLBAR_HEIGHT = 48`, `MIN_PAGES_VERTICAL_PADDING = 32`, `PAGE_GAP_PX = 14` güncellendi; `isPaginatedReady && Math.abs(Math.round(zoomPercent) - 100) >= 1` durumunda sağ alt köşede yüzen `"Genişliğe Sığdır"` hap düğmesi eklendi; mobil `<640px` `horizontalGutter` `2 * VIEWER_CONTAINER_PADDING_PX + 2` (`34px`) yapılarak `%100` Genişliğe Sığdır durumunda yatay taşma giderildi.

### 3. Sabit Sayfa Boşluklu Sıfır-Titreşim GPU Zoom (`viewerDomUtils.ts`, `useSmoothZoom.ts`)
- **`src/features/viewer/viewerDomUtils.ts`:** `VIEWER_PAGE_GAP_PX = 14` ve `VIEWER_CONTAINER_PADDING_PX = 16` dışa aktarıldı; `ensureShadowZoomLayoutStyle` içine `gap: 14px !important`, `padding: 16px !important` ve `.page-box`/`[data-page-number]` `margin-top/bottom: 0 !important` eklendi; `computeZoomPreviewTransform` sabit ölçeklenmeyen boşluk ve dolgu hesabıyla güncellendi.
- **`src/features/viewer/useSmoothZoom.ts`:** `PreviewSession` içinde `paginationContainerEl`, `pageIndex` ve `pageCount` takip edilerek GPU önizleme sırasında ters ölçekli satır içi `gap` (`14 / scale`) ve `padding` (`16 / scale`) uygulanır; `useLayoutEffect` içindeki `getBoundingClientRect()` ölçümünden önce `clearPreviewTransform` bu satır içi değerleri temizler.

### 4. Üst Konumlu Tema Uyumlu Yükleme Yüzeyi & Sayfa Sıçrama Kilidi (`DocxDocumentViewer.tsx`, `DocumentAuditView.tsx`, `viewerDomUtils.ts`, `viewerDomUtils.spec.ts`)
- **Tema Uyumlu Yükleme Yüzeyi:** Hem `PreviewLoadingFallback` (`DocumentAuditView.tsx`) hem `DocxDocumentViewer.tsx` yükleme katmanı beyaz A4 iskelet parlaması olmadan üst konumlu (`items-start justify-center pt-8 sm:pt-12 px-4`) ve tema uyumlu yüzeylere (`bg-[#F3F5F8] dark:bg-[#111620]` dış, `bg-white dark:bg-[#161D2B]` iç kart) geçirildi.
- **Sayfa Numarası Sıçrama Kilidi:** `ProgrammaticPageLock` ve `shouldAcceptVisiblePage` (`viewerDomUtils.ts`) ile `handleGoToPage` çağrısında 700ms programatik sayfa kilidi devreye alınır; pasif `scrollend`/`wheel`/`touchstart`/`pointerdown` ve belge değişimi/unmount sırasında temizlenerek `1 → 2 → 1 → 2` sıçraması engellenir.
- **Birim Testleri (`src/test/viewerDomUtils.spec.ts`):** ShadowDOM CSS testi genişletildi; sabit boşluk/dolgu çok sayfalı GPU zoom sapma testleri ve `shouldAcceptVisiblePage` testleri eklenerek **11/11** başarıya ulaşıldı.

### 5. Korunan Önceki Kilometre Taşları
- **"Mürekkep Laciverti & Sıcak Arduvaz"** tasarım sistemi (`#1E3A5F`, `#F7F8FA` / `#0C1017`, `@theme` `--color-ink-*`, mat marka ikonu), aşamalı Türkçe yükleme yaşam döngüsü (`uploadPhase: 'idle' | 'reading' | 'analyzing'`, anında rAF önizleme ön-ısıtması), View Transitions tam ekran geçişi, kayıpsız OpenXML onarım motoru (`05` modülünde 29 alan, `migratePersistedRuleForm`, tek turlu Worker `result.reparsed`) eksiksiz korunmuştur.

---

## Aktif Kararlar ve İlkeler
1. **Marka & Yüzey Tutarlılığı:** Tüm uygulama "Mürekkep Laciverti (`#1E3A5F` / `#284B7A` / `#7BA3D6`) & Sıcak Arduvaz (`#F7F8FA` / `#0C1017`)" paletini kullanır; yasal erişim `DocumentAuditView` ve `Footer` üzerinden sürdürülür.
2. **Kapsayıcı Duyarlı (`@container`) Önizleme Araç Çubuğu:** `ViewerToolbar` pencere genişliği yerine kendi kapsayıcı genişliğine göre ölçeklenir; yakınlaştırma sıfırlama akışı `%100` dışındaki durumlarda köşe `"Genişliğe Sığdır"` butonuyla sunulur.
3. **Sabit Boşluklu GPU Zoom & Sayfa Kilidi:** Önizleme sayfaları tüm zoom seviyelerinde `14px` boşluk ve `16px` iç dolgu korur; programatik sayfa atlamaları `700ms` kilitle ara kaydırma olaylarının sayfa sayacını geri sıçratmasını önler.
4. **Kağıt Doğruluğu & Tema Uyumlu Yükleme:** Word önizleme kâğıdı daima beyaz A4 kalır; yükleme katmanları ise karanlık temada beyaz parlamaya yol açmayan üst konumlu tema uyumlu kartlar kullanır.
5. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı görsel/etkileşim kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
