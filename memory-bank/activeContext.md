# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Font–Punto Eşleştirme Motoru (`FontSizePair`) & Belge İçi Tek-Çift Tutarlılığı (`document.ts`, `useDocumentStore.ts`, `ruleCompiler.ts`, `openXmlParser.ts`, `typographyChecker.ts`, `docxAutoFixer.ts`, `DocumentAuditView.tsx`, `TypographyRules.tsx`, `aiRuleSchema.ts`, `aiRuleExtractor.ts`):**
  * Çoklu yazı tipine farklı puntolarla izin veren kılavuzlar (örn. APA 7: `Times New Roman 12 pt`, `Calibri 11 pt`, `Arial 11 pt`, `Georgia 11 pt`, `Lucida Sans Unicode 10 pt`, `Computer Modern 10 pt`) için `FontSizePair`, `CompiledFontSizePair` ve `FontSizePairDistributionItem` veri modeli eklendi.
  * `openXmlParser.ts` içinde `FontSizePairTracker` (`seenFontSizePairsInPara` tekilleştirmesiyle) tek geçişte `(runFont, runSize)` çift dağılımını karakter ağırlığına göre azalan sıralı (`fontSizePairs`) üretir.
  * `typographyChecker.ts` içindeki `checkPairedFontAndSize`, baskın gövde çiftini seçerek izin dışı fontta `font_family_error` (`critical`), seçilen fonta aykırı puntoda (örn. `Calibri 12 pt`) `font_size_error` (`critical`) ve belge içinde birden fazla geçerli çift karıştırıldığında (`Calibri 11 pt` + `Times New Roman 12 pt`) `font_family_outlier_error` / `font_size_outlier_error` (`warning`) üretir.
  * `docxAutoFixer.ts` içindeki `resolveTargetFontSizePair`, `word/styles.xml` ve `word/document.xml` onarımından önce belgedeki baskın izinli çifti (yoksa `font_size_pairs[0]`) tek hedef olarak kilitler; tüm gövde paragrafları, karışık run'lar, tablolar, başlıklar ve dipnotlar bu çifte kayıpsız eşitlenir.
  * `DocumentAuditView.tsx` (`02 · Gövde Tipografisi` `MetricsComparison`) çoklu farklı puntolu eşleşmeleri (`Font (X pt), ...`) ve `Font · X pt (N paragraf)` dağılımını tutarlılık durumlarıyla (`pass`/`warning`/`fail`) yansıtır.
  * `TypographyRules.tsx` eski ayrı font/punto alanları yerine satır bazlı **Font–Punto Eşleştirme Satırları** (hızlı font çipleri, `+ Alternatif Font–Punto Ekle`, sil/temizle, `syncTypographyFieldsFromPairs`) arayüzüne dönüştürüldü; `migratePersistedRuleForm` eski `{ allowedFonts, fontSizePt }` kayıtlarını kayıpsız olarak `fontSizePairs` içine göç eder.
  * `aiRuleSchema.ts` & `aiRuleExtractor.ts` üzerine `typography.fontSizePairs` (OpenAI strict & Gemini şema, alıntı temellendirmesi, büyük/küçük harf duyarsız tekilleştirme, yedekli `allowedFonts`/`fontSizePt` bastırma ve `compileProposalsToRuleForm` senkronizasyonu) eklendi.
* **Hazır Akademik Şablonlar (`APA 7`, `IEEE`, `MLA 9` + `A4 | US Letter` Seçicisi):**
  * `src/features/rules/presets/academicPresets.ts` (`AcademicPresetId`, `PresetPaperStandard`, `ACADEMIC_PRESETS`, `buildAcademicPresetForm`, `detectMatchingAcademicPreset`) ve `src/features/rules/components/AcademicPresetsPanel.tsx` eklendi.
  * `RuleBuilderPanel.tsx` en üstüne (`aiGuide` üstüne) `BookMarked` ikonlu **"Hazır Akademik Şablonlar"** akordeonu eklendi; **tüm 8 bölüm** (`presets`, `aiGuide`, `01`–`06`) varsayılan olarak **kapalı (`false`)** başlar ve `hasTypographyRule` artık `fontSizePairs` alanını da kapsar.
  * Resmi şablon değerleri: **APA 7** (`25.4 mm` marj, 6 font-punto çifti, `2.0` satır, `protectFirstPage: true`, tablo & şekil başlığı üstte), **IEEE** (resmi **A4:** `19 / 43 / 14.3 / 14.3 mm` vs **US Letter:** `19.05 / 25.4 / 15.9 / 15.9 mm`, `pageNumberingEnabled: false`, `Times New Roman 10 pt`, H1 `10 pt` ortalı BÜYÜK normal, H2 `10 pt` sola italik, tablo/şekil `8 pt`), **MLA 9** (`protectFirstPage: false`, `Times New Roman 12 pt`, `2.0` satır, sola hizalı, `top_right` Arapça numara `hideFirstPageNumber: false`, tablo üstte / şekil altta, dipnot `2.0`).
* **Doğrulama Sonuçları:**
  * `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0)
  * `npm test` (`node --import tsx --test src/test/*.spec.ts`): **87/87** başarılı (`16` paket, `0` başarısız, `0` atlanan, `549.04ms`; `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.78s` (`2193` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; `dist/index.html`: `3.22 kB`, `index`: `475.18 kB` / gzip `132.18 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.72 kB`, `motion`: `96.82 kB` / gzip `32.34 kB`, `xmlParserShim`: `86.27 kB` / gzip `31.34 kB`, `AiGuideRuleImporter`: `56.53 kB` / gzip `18.33 kB`, `docxAutoFixer`: `40.56 kB` / gzip `13.49 kB`, `DocxDocumentViewer`: `36.82 kB` / gzip `12.26 kB`, `index.css`: `71.39 kB` / gzip `12.13 kB`)
* Canlı tarayıcı görsel/etkileşim doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Font–Punto Eşleştirme Çekirdeği (`src/types/`, `src/core/`, `src/store/`)
- **`src/types/document.ts`:** `FontSizePair`, `CompiledFontSizePair`, `FontSizePairDistributionItem` tipleri ile `TypographyRules.font_size_pairs`, `TypographyDistributionSet.fontSizePairs` ve `ManualRuleFormState.fontSizePairs` (`[]`) eklendi.
- **`src/core/rules/ruleCompiler.ts` & `src/store/useDocumentStore.ts`:** `normalizeFontSizePairsFromForm` ve `syncTypographyFieldsFromPairs` dışa aktarıldı; `countActiveRules` ve `compileManualRules` eşleşik çiftleri derlerken tekil/ortak puntolu eski kurallarla %100 geriye dönük uyumu korudu; `migratePersistedRuleForm` ve `setRuleForm` eski/yeni alanları kayıpsız senkronize eder.
- **`src/core/parser/openXmlParser.ts`, `typographyChecker.ts`, `docxAutoFixer.ts`:** Tek geçişli `FontSizePairTracker`, belge içi tek-çift tutarlılıklı `checkPairedFontAndSize` ve baskın izinli çifte kilitleyen `resolveTargetFontSizePair` eklendi.

### 2. Hazır Akademik Şablonlar, Tipografi Eşleştirme Arayüzü & Metrikler (`src/features/`)
- **`src/features/rules/presets/academicPresets.ts` & `AcademicPresetsPanel.tsx` (YENİ):** `APA 7`, `IEEE` (`A4` & `Letter` resmi marjları) ve `MLA 9` şablonları, `A4 | US Letter` segment seçicisi, canlı özetler, aktif şablon algılama ve uygulama onay bandı oluşturuldu.
- **`src/features/rules/RuleBuilderPanel.tsx` & `TypographyRules.tsx`:** En üste varsayılan kapalı `presets` akordeonu eklendi (8/8 bölüm kapalı); `TypographyRules` çok satırlı Font–Punto eşleştirme formuna geçirildi.
- **`src/features/audit/DocumentAuditView.tsx`:** `02 · Gövde Tipografisi` metrik satırları çoklu eşleşik çiftleri ve tutarlılık durumlarını destekler hale getirildi.

### 3. BYOK AI `typography.fontSizePairs` & Regresyon Testleri (`src/services/ai/`, `src/test/`)
- **`src/services/ai/aiRuleSchema.ts` & `aiRuleExtractor.ts`:** Strict OpenAI & Gemini şemalarına `typography.fontSizePairs`, alıntı doğrulaması, tekilleştirme, yedekli alan bastırma ve sistem istemi yönergesi (#7) eklendi.
- **`src/test/academicPresetsAndFontPairs.spec.ts` (YENİ, 12/12) & `src/test/aiRuleExtractor.spec.ts` (+1, 20/20):** APA 7 (saf/yanlış punto/karışık geçerli çift/izin dışı font), IEEE (`A4` & `Letter` tam döngü), MLA 9 (tam döngü), store göçü ve AI `fontSizePairs` testleri eklendi.

---

## Aktif Kararlar ve İlkeler
1. **Varsayılan Kapalı & Erişilebilir Akordeonlar:** `RuleBuilderPanel` tüm 8 kategoriyi (`presets`, `aiGuide`, `01`–`06`) başlangıçta kapalı (`false`) açar; kapanan paneller DOM'dan kalkar ve `useReducedMotion` tercihine saygı duyar.
2. **Belge İçi Tek-Çift Tutarlılığı & Geriye Dönük Uyum:** Çoklu farklı puntolu kurallarda yazar izinli çiftlerden dilediğini seçebilir ancak gövde genelinde tek çift tutarlılığı zorlanır; `allowedFonts`/`fontSizePt` alanları `fontSizePairs` ile senkronize kalarak eski `localStorage` verilerini ve testleri korur.
3. **Sıfır Gömülü Sır & `< 500 kB` Ana Paket:** Kod tabanında ve `dist/` çıktısında gömülü API anahtarı bulunmaz; `React.lazy` + dinamik `import()` ile `dist/assets/index-*.js` `475.18 kB` (`< 500 kB`, 0 Vite uyarısı) seviyesinde tutulur.
4. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı akordeon/şablon/BYOK/pinch-zoom kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
