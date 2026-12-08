# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; eşleşik **Font–Punto Eşleştirme Motoru** (`FontSizePair` & belge içi tek-çift tutarlılığı), varsayılan kapalı **Hazır Akademik Şablonlar** (`APA 7`, `IEEE` resmi `A4`/`US Letter` marjları, `MLA 9`), çok satırlı Font–Punto tipografi arayüzü, `typography.fontSizePairs` destekli **BYOK AI Yazım Kılavuzu Kural Çıkarıcı**, `React.lazy` + dinamik `import()` kod bölmesiyle `< 500 kB` ana paket boyutu (`475.18 kB`) ve kayıpsız OpenXML onarım motoruyla güncellenip **87/87** birim testi (`16` paket), `tsc --noEmit` (`0` hata) ve sıfır uyarılı Vite üretim derlemesiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel/etkileşim doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı, Üretim Derlemesi ve Güvenlik Taraması
- [x] `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0).
- [x] `npm test` (`node --import tsx --test src/test/*.spec.ts`): **87/87 birim testi başarılı (16 paket)** (`0` başarısız, `0` atlanan, `549.04ms`; `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**, `viewerDomUtils`: **14/14**, `accuracyImprovements`: **12/12**).
- [x] `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.78s` (`2193` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık):
  - `dist/index.html`: `3.22 kB`
  - `index`: `475.18 kB` (gzip `132.18 kB`, `< 500 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.72 kB`)
  - `motion`: `96.82 kB` (gzip `32.34 kB`)
  - `xmlParserShim`: `86.27 kB` (gzip `31.34 kB`) / `DocxZip`: `13.39 kB` (gzip `6.54 kB`)
  - `AiGuideRuleImporter`: `56.53 kB` (gzip `18.33 kB`)
  - `docxAutoFixer`: `40.56 kB` (gzip `13.49 kB`)
  - `DocxDocumentViewer`: `36.82 kB` (gzip `12.26 kB`)
  - `index.css`: `71.39 kB` (gzip `12.13 kB`)
- [x] **Gizlilik & GitHub-Güvenlik Taraması:** `src/`, `dist/`, `.env*` ve `.gitignore` üzerinde **0** gömülü API anahtarı, token veya `VITE_*` sırrı doğrulandı; `README.md`, `public/sitemap.xml` ve `public/robots.txt` günceldir.

### 2. Font–Punto Eşleştirme Motoru & Hazır Akademik Şablonlar (APA 7, IEEE, MLA 9)
- [x] **Veri Modeli, Kural Derleyici & Store Göçü (`document.ts`, `ruleCompiler.ts`, `useDocumentStore.ts`):** `FontSizePair`, `CompiledFontSizePair`, `FontSizePairDistributionItem`, `normalizeFontSizePairsFromForm`, `syncTypographyFieldsFromPairs` ve eski `{ allowedFonts, fontSizePt }` kayıtlarını kayıpsız taşıyan `migratePersistedRuleForm` tamamlandı.
- [x] **OpenXML Ayrıştırıcı, Eşleşik Denetleyici & Auto-Fixer (`openXmlParser.ts`, `typographyChecker.ts`, `docxAutoFixer.ts`, `DocumentAuditView.tsx`):** Tek geçişli `FontSizePairTracker`, belge içi tek-çift tutarlılıklı `checkPairedFontAndSize`, baskın izinli çifte (yoksa `font_size_pairs[0]`) kilitleyen `resolveTargetFontSizePair` ve `02 · Gövde Tipografisi` eşleşik `MetricsComparison` satırları tamamlandı.
- [x] **Hazır Akademik Şablonlar & Çok Satırlı Tipografi Arayüzü (`academicPresets.ts`, `AcademicPresetsPanel.tsx`, `RuleBuilderPanel.tsx`, `TypographyRules.tsx`):** En üstte varsayılan kapalı `Hazır Akademik Şablonlar` akordeonu (8/8 bölüm kapalı), `A4 | US Letter` seçicisi, resmi `APA 7` (6 çift), `IEEE` (A4 `19/43/14.3/14.3 mm` vs Letter `19.05/25.4/15.9/15.9 mm`), `MLA 9` kartları ve satır bazlı Font–Punto eşleştirme girişleri tamamlandı.
- [x] **AI `typography.fontSizePairs` Desteği (`aiRuleSchema.ts`, `aiRuleExtractor.ts`):** OpenAI strict & Gemini şemalarına `typography.fontSizePairs`, alıntı doğrulaması, tekilleştirme, yedekli `allowedFonts`/`fontSizePt` bastırma ve `SYSTEM_PROMPT` yönergesi eklendi.

### 3. Akordeon Kurallar Paneli & BYOK AI Yazım Kılavuzu Kural Çıkarıcı
- [x] **Varsayılan Kapalı Akordeon & `motion/react` Geçişleri (`RuleBuilderPanel.tsx`, `CollapsibleSection.tsx`, `*Rules.tsx`):** 8/8 bölüm başlangıçta kapalı (`false`), aktif gösterge noktaları, `AnimatePresence` + `useReducedMotion` animasyonları ve hizalı satır aralığı seçenekleri (`1`, `1.15`, `1.5`, `2`) çalışıyor.
- [x] **BYOK AI Çıkarıcı (`aiKeyStorage.ts`, `guideDocumentReader.ts`, `aiRuleSchema.ts`, `aiRuleExtractor.ts`, `AiGuideRuleImporter.tsx`):** Aktif Gemini/OpenAI model seçimi, `sessionStorage` varsayılan / `localStorage` opt-in saklama, `redactSecrets`, tembel yüklenen çoklu format okuyucu (`.docx`, `.html`, `.txt/.md`, `.pdf`, görseller; `.doc` reddi), anti-halüsinasyon alıntı doğrulaması ve temiz kural uygulama akışı tamamlandı.
- [x] **Önizleyici & Erişilebilirlik (`DocxDocumentViewer.tsx`, `useSmoothZoom.ts`, `LegalModal.tsx`):** Sekme geçişlerinde `scrollLeft` koruması, kapsayıcı boyut değişiminde zoom oturumu sıfırlaması ve `role="dialog"` / `aria-modal="true"` nitelikleri tamamlandı.

### 4. Önceki Kilometre Taşları (Korunan)
- [x] **Pinch-Zoom GPU/Performans Mimarisi:** `WeakMap` boyut önbelleği, `<= 3` aktif GPU katmanı, rAF birleştirilmiş `useSmoothZoom`, `.rdv-pages` `touch-action: pan-x pan-y`, `React.memo(ViewerToolbar)`, `DocxPreviewProvider` paylaşımlı tekil WASM Worker ve `warmDocxodusRuntime()`.
- [x] **Madde İşaretli Çoklu Değer Denetimi & AutoFixer:** `DetectedValueListItem` / `actualItems`, `MetricsComparison` ve `AuditIssueCard` renk kodlu çoklu değer listeleri, asılı girintili Kaynakça ve tek sayfalık kapak korumalı `docxAutoFixer.ts` ile tek turlu Worker `reparsed` akışı.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (varsayılan kapalı 8 akordeon, `Hazır Akademik Şablonlar` A4/Letter & APA 7/IEEE/MLA 9 uygulaması, Font–Punto eşleştirme satırları, BYOK AI çıkarım akışı ve pinch-zoom önizleyici).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
