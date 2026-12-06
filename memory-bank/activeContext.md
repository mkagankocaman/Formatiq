# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Geometrik 2D sayfa ölçekleme (sıfır kelime/satır kayması), sol üst `"Genişliğe Sığdır"` butonu ve Çıkarım → Kıyaslama → Değerler Tablosu → AutoFixer doğruluk iyileştirmeleri** tamamlandı:
  * Önizleyicide CSS `zoom` yerine `<MemoizedPaginatedDocument scale={1} />` üzerinde 2D `transform: scale(...)` + telafi edici `margin-right`/`margin-bottom` (`applyGeometricPageScale`) uygulanarak tüm yakınlaştırma seviyelerinde kelime/satır yeniden akışı (reflow) tamamen sıfırlandı.
  * Yüzen `"Genişliğe Sığdır"` butonu `.rdv-content` içinde `<ViewerToolbar />` hemen altına, sol üst (`top-3 left-3`) köşeye taşındı.
  * Parser, Auditor ve Değerler Tablosu (`MetricsComparison` / `DocumentAuditView`) tüm farklı değerleri adetleriyle (`ValueCountItem<T>`, `formatCountedValues`) ve orantılı ciddiyetle (`resolveProportionalSeverity`) gösterecek şekilde yenilendi; eksik tablo/şekil başlığı uyarıları, çok bölümlü sayfa yapısı denetimi ve `page_break_before: false` kontrolü eklendi.
  * `docxAutoFixer.ts` üzerinde 5 hedefli onarım (asılı girintili Kaynakça koruması, tek sayfalık kapak koruması, açık `w:firstLine="0"` sıfırlaması, `page_break_before: false` onarımı ve tablo hücresi kalıtsal stil font çözümlemesi) tamamlandı.
* Doğrulama sonuçları:
  * `npm run lint` (`tsc --noEmit`): **0 hata**
  * `npm test`: **50/50** başarılı (`8` paket, `0` başarısız, `0` atlanan, `1459.15ms`)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, `12.44s` (Docxodus 17.0.0 45 varlık; `index`: `436.97 kB` / gzip `122.27 kB`, `index.css`: `63.99 kB` / gzip `11.15 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `35.49 kB` / gzip `11.64 kB`)
* Canlı tarayıcı (görsel/etkileşimli) doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Sıfır Kelime Kaymalı Geometrik 2D Sayfa Ölçekleme (`viewerDomUtils.ts`, `useSmoothZoom.ts`, `DocxDocumentViewer.tsx`)
- **`src/features/viewer/viewerDomUtils.ts`:** `ensureShadowZoomLayoutStyle` (`margin-top/left: 0 !important`, `transform-origin: top left`, `will-change: auto !important`; `margin-bottom: 0 !important` kaldırıldı) güncellendi. Yeni `applyGeometricPageScale` fonksiyonu dışa aktarıldı; satır içi CSS `zoom` değerini temizler, 2D `transform: scale(...)` ve telafi edici `margin-right`/`margin-bottom` `!important` uygular, `[inert]` düğümlerini atlar ve shadow/light DOM çift dolaşımını engeller.
- **`src/features/viewer/useSmoothZoom.ts`:** `useLayoutEffect` içinde `clearPreviewTransform()` çağrısının hemen ardından ve `getBoundingClientRect()` / kaydırma kilidinden önce (`anchor` null olsa dahi) `applyGeometricPageScale(pagesEl, effectiveScale)` çalıştırılır.
- **`src/features/viewer/DocxDocumentViewer.tsx`:** `<MemoizedPaginatedDocument scale={1} />` sabitlendi; `effectiveScaleRef` ve `applyGeometricPageScale` hem `syncDomEnhancements` hem de `handlePaginationComplete` (`measureSinglePageHeight()` öncesinde) akışına bağlandı; pencere yeniden boyutlandırma doğruluğu için `%100` zoom `effectiveScale` yeniden ölçüm etkisi eklendi.
- **`src/test/viewerDomUtils.spec.ts`:** ShadowDOM CSS beklentileri güncellendi ve `applyGeometricPageScale` birim testleri eklendi (**12/12** başarılı).

### 2. Sol Üst "Genişliğe Sığdır" Butonu (`DocxDocumentViewer.tsx`)
- **`src/features/viewer/DocxDocumentViewer.tsx`:** Yüzen `"Genişliğe Sığdır"` butonu `.rdv-content` içinde `<ViewerToolbar />` hemen altında sağ alt (`bottom-3 right-3`) konumundan sol üst (`top-3 left-3`) konumuna taşındı; görünürlük ve stil davranışı korundu.

### 3. Çıkarım, Dağılım Biçimlendirme & Orantılı Denetim (`document.ts`, `headingClassifier.ts`, `distributionFormatter.ts`, `openXmlParser.ts`, `*Checker.ts`, `DocumentAuditView.tsx`)
- **Tipler & Ortak Yardımcılar (`src/types/document.ts`, `src/core/parser/headingClassifier.ts`, `src/core/auditor/distributionFormatter.ts`):**
  - `ValueCountItem<T>`, `SectionSetupDistribution` ve `SectionSetupConsistencyInfo` dışa aktarıldı; `DetectedTableInfo`, `DetectedFigureInfo`, `DetectedFootnoteInfo`, `DetectedBlockQuoteInfo` ve `fileInfo.sectionSetupConsistency` genişletildi.
  - Ortak `BlockQuoteDetectInput` ve `isBlockQuoteParagraph` (`hangingCm > 0.05` olan asılı girintili girişleri hariç tutar) eklendi.
  - Yeni `distributionFormatter.ts` modülüyle `fromTypographyDistribution`, `formatCountedValues`, `resolveProportionalSeverity` ve `summarizeHeadingProfiles` sunuldu.
- **OpenXML Parser (`src/core/parser/openXmlParser.ts`):** `ValueCountTracker<T>` ve `SectionSetupAccumulator` eklendi; çok bölümlü `sectionSetupConsistency`, tablo kenarlık/punto/başlık konumu/boyutu dağılımları, şekil başlık konumu/boyutu dağılımları (satır içi şekil+başlık dahil), dipnot (`sizeDistribution`, `lineSpacingDistribution`, `fontDistribution`) ve blok alıntı (`sizeDistribution`, `lineSpacingDistribution`, `leftIndentDistribution`) dağılımları dolduruldu; blok alıntı tespiti `isBlockQuoteParagraph` ile hizalandı.
- **Denetleyiciler (`headingChecker.ts`, `marginChecker.ts`, `typographyChecker.ts`, `visualsChecker.ts`):**
  - `headingChecker.ts`: Tüm 8 kuralda `.find()` yerine `.filter()`, `resolveProportionalSeverity`, kesin ihlal adetleri, `formatCountedValues` ve eksik `page_break_before?.exact === false` kontrolü (`heading_l${level}_page_break_forbidden_error` / `heading_l${level}_page_break_ok`).
  - `marginChecker.ts`: `fileInfo.sectionSetupConsistency` (`protect_first_page` için `excludingFirstSection` / `allSections`) ile kağıt boyutu, yönelim ve tüm 7 kenar boşluğunda tek bölümlük aykırılık tespiti (`formatCountedValues(..., 'bölüm')`).
  - `typographyChecker.ts`: Gövde tipografisinde `formatCountedValues(fromTypographyDistribution(...), ..., 'paragraf')` ve aralık aykırılıkları; dipnot ve blok alıntı dağılımlarında tek aykırı öğede dahi kesin adetli `'warning'`.
  - `visualsChecker.ts`: Tablo bazında `withVerticalBordersCount`/`withoutVerticalBordersCount`, `fontSizeDistribution`, tablo/şekil `captionSizeDistribution` ve `captionPositionCounts`; başlık kuralı aktifken hiç başlık yoksa `table_caption_missing_warn` / `figure_caption_missing_warn`.
- **Değerler Tablosu (`src/features/audit/DocumentAuditView.tsx`):** `buildNumericMetricRow` `ValueCountItem<number>[]` + `unitNoun` desteğiyle orantılı durum ve tüm farklı değerleri adetleriyle sunar; `buildHeadingLevelRow` içindeki `levelHeadings[0]` hatası `summarizeHeadingProfiles` + `page_break_before: false` + orantılı durumla çözüldü; dipnot satır aralığı toleransı `0.06` olarak birleştirildi; `01`, `02`, `03` ve `05` satırları tam dağılım gösterecek şekilde güncellendi.

### 4. AutoFixer 5 Hedefli Onarım & Uçtan Uca Doğruluk Testleri (`docxAutoFixer.ts`, `accuracyImprovements.spec.ts`)
- **`src/core/autofixer/docxAutoFixer.ts`:**
  1. Ortak `isBlockQuoteParagraph` ile asılı girintili Kaynakça koruması.
  2. Tek sayfalık kapak koruması (`coverEndIdx >= directBodyParagraphs.length`).
  3. `styles.xml` ve gövde paragraflarında açık `w:firstLine="0"` ile kalıtsal ilk satır girintisi sıfırlama.
  4. Başlık `page_break_before: false` onarımı (`styles.xml` + `pPr` içine `<w:pageBreakBefore w:val="0"/>` ve öncesindeki `<w:br w:type="page"/>` temizliği).
  5. Tablo biçimlendirmesinde hücre bazında kalıtsal stil font çözümlemesi.
- **`src/test/accuracyImprovements.spec.ts`:** Tek hatalı ilk/son H1 round-trip, tablo/başlık/dipnot aykırılıkları & eksik başlık uyarıları, asılı girintili Kaynakça koruması, `firstLineIndentCm: 0` özel stil geçersiz kılma, `page_break_before: false` kalıtsal stil onarımı, tablo hücresi özel stil font onarımı, tek sayfalık sonda sayfa sonu kapak koruması ve `formatCountedValues` için 9 yeni uçtan uca test eklendi (**50/50** toplam test başarısı).

### 5. Korunan Önceki Kilometre Taşları
- **"Mürekkep Laciverti & Sıcak Arduvaz"** tasarım sistemi, sadeleştirilmiş mobil üst bar (`40×40px` ikon `Kurallar` butonu), `@container` tabanlı `h-12` araç çubuğu, üst konumlu tema uyumlu yükleme yüzeyleri, 700ms programatik sayfa sıçrama kilidi, View Transitions tam ekran geçişi ve tek turlu Worker `reparsed` akışı eksiksiz korunmuştur.

---

## Aktif Kararlar ve İlkeler
1. **Geometrik 2D Ölçekleme (Sıfır Reflow):** `PaginatedDocument` daima `scale={1}` ile yerleşim üretir; tüm yakınlaştırma oranları `applyGeometricPageScale` üzerinden 2D `transform: scale(...)` ve telafi edici kenar boşluklarıyla uygulanarak satır sonlarının kayması önlenir.
2. **Sol Üst "Genişliğe Sığdır":** `%100` dışındaki yakınlaştırmalarda `"Genişliğe Sığdır"` butonu `.rdv-content` sol üst köşesinde (`top-3 left-3`) araç çubuğunun hemen altında konumlanır.
3. **Adetli Tam Dağılım & Orantılı Ciddiyet:** Hem denetim raporunda hem Değerler Tablosunda yalnızca baskın/ilk değer değil, tüm farklı değerler adetleriyle listelenir; tek bir aykırı öğe bile (`resolveProportionalSeverity`) sessizce gizlenmeden raporlanır.
4. **Kayıpsız & Güvenli AutoFixer:** Asılı girintili Kaynakça girişleri, tek sayfalık belgeler, kalıtsal stil girintileri/sayfa sonları ve tablo hücre stilleri deterministik olarak korunur veya açık OpenXML öznitelikleriyle (`w:firstLine="0"`, `w:val="0"`) düzeltilir.
5. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı görsel/etkileşim kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
