# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; sıfır kelime/satır kaymalı geometrik 2D sayfa ölçekleme (`applyGeometricPageScale`), sol üst `"Genişliğe Sığdır"` butonu, tüm farklı değerleri adetleriyle gösteren Değerler Tablosu, orantılı istisna denetimi, 5 hedefli `AutoFixer` onarımı ve **50/50** birim testiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Üretim Derlemesi
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`), doğruluk/round-trip testleri (`accuracyImprovements.spec.ts`: 9 yeni uçtan uca test dahil), viewer DOM / geometrik ölçekleme / GPU zoom / programatik sayfa kilidi testleri (`viewerDomUtils.spec.ts`: **12/12**) ve kayıpsız motor/geçiş testleri (`engineAndPerfImprovements.spec.ts`).
- [x] `npm test`: **50/50 birim testi başarılı (8 paket)** (`0` başarısız, `0` atlanan, `1459.15ms`).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: `copy:docxodus` (Docxodus 17.0.0, `public/docxodus/` içinde 45 doğrulanmış varlık) + Vite üretim derlemesi `12.44s` sürede **0 hata** ile tamamlandı:
  - `index`: `436.97 kB` (gzip `122.27 kB`)
  - `index.css`: `63.99 kB` (gzip `11.15 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `DocxDocumentViewer`: `35.49 kB` (gzip `11.64 kB`)

### 2. Formatiq `react-docxodus-viewer` Önizleyici, Geometrik 2D Ölçekleme & Sol Üst "Genişliğe Sığdır"
- [x] **Geometrik 2D Sayfa Ölçekleme (`viewerDomUtils.ts`, `useSmoothZoom.ts`, `DocxDocumentViewer.tsx`):**
  - `<MemoizedPaginatedDocument scale={1} />` ile belge yerleşimi sabitlenir; `applyGeometricPageScale` satır içi `zoom` değerini temizleyip 2D `transform: scale(...)` + telafi edici `margin-right`/`margin-bottom` `!important` uygulayarak yakınlaştırmada sıfır kelime/satır kayması sağlar (`[inert]` atlanır, çift DOM dolaşımı önlenir).
  - `ensureShadowZoomLayoutStyle` (`margin-top/left: 0 !important`, `transform-origin: top left`, `will-change: auto !important`; `margin-bottom: 0 !important` kaldırıldı) güncellendi.
  - `useSmoothZoom.ts` `useLayoutEffect` içinde `clearPreviewTransform()` → `applyGeometricPageScale` (`anchor` null iken dahil) → `getBoundingClientRect()` → odak noktalı kaydırma kilidi sırasıyla çalışır.
  - `DocxDocumentViewer.tsx` içinde `effectiveScaleRef` ve `applyGeometricPageScale` hem `syncDomEnhancements` hem `handlePaginationComplete` (`measureSinglePageHeight()` öncesinde) akışına bağlandı; `%100` zoom pencere yeniden boyutlandırma ölçümü eklendi.
- [x] **Sol Üst "Genişliğe Sığdır" Butonu (`DocxDocumentViewer.tsx`):** Yüzen `"Genişliğe Sığdır"` butonu `.rdv-content` içinde `<ViewerToolbar />` hemen altında sol üst (`top-3 left-3`) konumuna taşındı.
- [x] **Korunan Önizleyici Özellikleri:** `DocxPreviewProvider.tsx` tekil paylaşımlı WASM Worker + `warmDocxodusRuntime()`, `@container` tabanlı `h-12` `ViewerToolbar.tsx`, üst konumlu tema uyumlu yükleme yüzeyleri, 700ms programatik sayfa sıçrama kilidi (`shouldAcceptVisiblePage`), View Transitions tam ekran geçişi ve her zaman beyaz A4 kâğıt (`color-scheme: light`).

### 3. Çıkarım, Orantılı Denetim & Adetli Değerler Tablosu
- [x] **Veri Modeli & Dağılım Biçimlendirici (`document.ts`, `headingClassifier.ts`, `distributionFormatter.ts`):** `ValueCountItem<T>`, `SectionSetupDistribution`, `SectionSetupConsistencyInfo`, ortak `isBlockQuoteParagraph` (`hangingCm > 0.05` hariç), `fromTypographyDistribution`, `formatCountedValues`, `resolveProportionalSeverity` ve `summarizeHeadingProfiles`.
- [x] **Tam Dağılım Çıkarımı (`openXmlParser.ts`):** `ValueCountTracker<T>` ve `SectionSetupAccumulator` ile çok bölümlü sayfa yapısı (`sectionSetupConsistency`), tablo kenarlık/punto/başlık konumu/boyutu dağılımları, şekil başlık konumu/boyutu dağılımları (satır içi dahil), dipnot dağılımları (`sizeDistribution`, `lineSpacingDistribution`, `fontDistribution`) ve blok alıntı dağılımları (`sizeDistribution`, `lineSpacingDistribution`, `leftIndentDistribution`).
- [x] **Orantılı İstisna Denetimi (`headingChecker.ts`, `marginChecker.ts`, `typographyChecker.ts`, `visualsChecker.ts`):**
  - Başlık kurallarında `.filter()` + `resolveProportionalSeverity` + adetli tüm değerler + `page_break_before?.exact === false` kontrolü.
  - Çok bölümlü marj/kağıt/yönelim denetiminde `protect_first_page` duyarlı tek bölümlük aykırılık tespiti (`bölüm` birimi).
  - Gövde, dipnot ve blok alıntı dağılımlarında tek aykırı öğede dahi kesin adetli uyarı ve tüm farklı değerlerin listelenmesi.
  - Tablo/şekil dağılım denetimleri ve aktif kuralda başlık yoksa `table_caption_missing_warn` / `figure_caption_missing_warn`.
- [x] **Değerler Tablosu (`DocumentAuditView.tsx`):** `buildNumericMetricRow` (`ValueCountItem<number>[]` + `unitNoun` + orantılı durum), `buildHeadingLevelRow` (`summarizeHeadingProfiles` + `page_break_before: false`, `levelHeadings[0]` hatası giderildi), eşitlenmiş `0.06` dipnot satır aralığı toleransı ve `01`, `02`, `03`, `05` bölümlerinde tüm farklı değerlerin adetleriyle gösterimi.

### 4. AutoFixer Motoru (5 Yeni Onarım + Mevcut Garantiler)
- [x] `docxAutoFixer.ts`:
  1. Ortak `isBlockQuoteParagraph` ile asılı girintili Kaynakça koruması.
  2. Tek sayfalık kapak koruması (`coverEndIdx >= directBodyParagraphs.length`).
  3. `styles.xml` ve gövde paragraflarında açık `w:firstLine="0"` ile kalıtsal ilk satır girintisi sıfırlama.
  4. Başlık `page_break_before: false` onarımı (`styles.xml` + `pPr` içine `<w:pageBreakBefore w:val="0"/>` + öncesindeki `<w:br w:type="page"/>` temizliği).
  5. Tablo biçimlendirmesinde hücre bazında kalıtsal stil font çözümlemesi.
- [x] Mevcut garantiler korundu: Kapak sayfası dokunulmazlığı (`protectFirstPage`), kurum adı/görsel korumalı kayıpsız üst/altbilgi sayfa numaralandırma, güvenli bitişik başlık taşıma, ECMA-376 çocuk sırası (`RPR_SEQUENCE`/`TBLPR_SEQUENCE`), açık `w:val="0"` ile kalıtsal bold/italic kapatma, dipnot `w:id <= 0` koruması ve tek turlu Worker `reparsed` yenilemesi.

### 5. Mobil Üst Bar, Tasarım Sistemi & Studio Arayüzü
- [x] **Mobil Üst Bar & Tasarım Sistemi (`Navbar.tsx`, `App.tsx`, `src/index.css`):** `40×40px` ikon + köşe rozetli mobil `Kurallar` butonu, "Mürekkep Laciverti & Sıcak Arduvaz" paleti, senkron kontrollü `LegalModal`, aşamalı Türkçe yükleme yaşam döngüsü (`uploadPhase`) ve `01–06` gruplu **29 kural alanı**.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (yakınlaştırmada sıfır kelime/satır kayması, sol üst `Genişliğe Sığdır` butonu, Değerler Tablosunda adetli tüm değerler, orantılı uyarılar ve AutoFixer round-trip sonucu).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
