# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; **Rapor Maddesi Bazlı Tekil Düzeltme ve Sıra Bağımsız Geri Alma** (`issueFixMapper.ts` — 59 atomik `FixTargetKey`, `docxAutoFixer.ts` izolasyon korumaları, orijinal `docxSource` üzerinden deklaratif yeniden yansıtmalı `useDocumentStore`, `AuditIssueCard` `Düzelt`/`Geri Al`, `AuditIssuesList` filtre içi sabitleme, `DocumentAuditView` kısmi düzeltme üst çubuğu), eşleşik **Font–Punto Eşleştirme Motoru**, varsayılan kapalı **Hazır Akademik Şablonlar** (`APA 7`, `IEEE` resmi `A4`/`US Letter`, `MLA 9`), **BYOK AI Yazım Kılavuzu Kural Çıkarıcı** ve `< 500 kB` ana paket boyutuyla (`499.39 kB`) güncellenip **95/95** birim testi (`22` paket), `tsc --noEmit` (`0` hata) ve sıfır uyarılı Vite üretim derlemesiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel/etkileşim doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı, Üretim Derlemesi ve Güvenlik Taraması
- [x] `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0).
- [x] `npm test` (`node --import tsx --test src/test/*.spec.ts`): **95/95 birim testi başarılı (22 paket)** (`0` başarısız, `0` atlanan, `664.09ms`; `perIssueFixAndUndo.spec.ts`: **8/8**, `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**, `viewerDomUtils`: **14/14**, `accuracyImprovements`: **12/12**).
- [x] `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.75s` (`2194` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık):
  - `dist/index.html`: `3.22 kB`
  - `index`: `499.39 kB` (gzip `137.39 kB`, `< 500 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `motion`: `96.82 kB` (gzip `32.34 kB`)
  - `xmlParserShim`: `86.27 kB` (gzip `31.34 kB`) / `DocxZip`: `13.39 kB` (gzip `6.54 kB`)
  - `AiGuideRuleImporter`: `56.53 kB` (gzip `18.33 kB`)
  - `docxAutoFixer`: `41.72 kB` (gzip `13.75 kB`)
  - `DocxDocumentViewer`: `36.50 kB` (gzip `12.18 kB`)
  - `index.css`: `72.04 kB` (gzip `12.24 kB`)
- [x] **Gizlilik & GitHub-Güvenlik Taraması:** `src/`, `dist/`, `.env*` ve `.gitignore` üzerinde **0** gömülü API anahtarı, token veya `VITE_*` sırrı doğrulandı; `README.md`, `public/sitemap.xml` ve `public/robots.txt` günceldir.

### 2. Rapor Maddesi Bazlı Tekil Düzeltme & Sıra Bağımsız Geri Alma
- [x] **Kural Dilimi Eşleyici & İzolasyon (`issueFixMapper.ts`, `docxAutoFixer.ts`, `autofixer/index.ts`):** 59 atomik `FixTargetKey`, APA 7 eşleşik font–punto tekil çözünürlüğü, otomatik düzeltilemeyen maddelerin ve eksik-başlık-kaynaklı konum uyarılarının elenmesi, `hasAnyBodyTypographyTarget` ve `hasActiveHeadingRuleFields` XML izolasyon korumaları tamamlandı.
- [x] **Deklaratif Yeniden Yansıtma Durum Yönetimi (`useDocumentStore.ts`):** RAM-only `appliedFixKeys` ve `pendingFixTarget`, monotonik `fixOperationSeq` yarış koruması, `handleFixSingleIssue`, `handleUndoSingleIssue` (son düzeltmede 0 ms sıfır-Worker sıfırlama), `handleUndoAllFixes` ve Fix All sonrası tekil geri alma desteği tamamlandı.
- [x] **Rapor Kartı, Filtre Sabitleme & Üst Çubuk (`AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):** `e.stopPropagation()` korumalı **`Düzelt`** / **`Düzeltildi`** + **`Geri Al`** aksiyonları, `Kritik`/`Uyarı`/`Manuel` filtrelerinde düzeltilen kartların yerinde sabitlenmesi ve üst çubukta **`Kalanları Düzelt (N)`** / **`Yeniden Düzelt`** / **`Tümünü Geri Al`** kontrolleri tamamlandı.
- [x] **Regresyon & Entegrasyon Test Paketi (`perIssueFixAndUndo.spec.ts`):** İzolasyon, font-only izolasyon, sıra bağımsız geri alma, Fix All sonrası tekil geri alma, otomatik düzeltilemeyen maddeler, APA 7 eşleşik tekil düzeltme/geri alma ve `useDocumentStore` entegrasyonu doğrulandı (**8/8**).

### 3. Font–Punto Eşleştirme Motoru & Hazır Akademik Şablonlar (APA 7, IEEE, MLA 9)
- [x] **Veri Modeli, Kural Derleyici & Store Göçü (`document.ts`, `ruleCompiler.ts`, `useDocumentStore.ts`):** `FontSizePair`, `CompiledFontSizePair`, `FontSizePairDistributionItem`, `normalizeFontSizePairsFromForm`, `syncTypographyFieldsFromPairs` ve eski `{ allowedFonts, fontSizePt }` kayıtlarını kayıpsız taşıyan `migratePersistedRuleForm` tamamlandı.
- [x] **OpenXML Ayrıştırıcı, Eşleşik Denetleyici & Auto-Fixer (`openXmlParser.ts`, `typographyChecker.ts`, `docxAutoFixer.ts`, `DocumentAuditView.tsx`):** Tek geçişli `FontSizePairTracker`, belge içi tek-çift tutarlılıklı `checkPairedFontAndSize`, baskın izinli çifte (yoksa `font_size_pairs[0]`) kilitleyen `resolveTargetFontSizePair` ve `02 · Gövde Tipografisi` eşleşik `MetricsComparison` satırları tamamlandı.
- [x] **Hazır Akademik Şablonlar & Çok Satırlı Tipografi Arayüzü (`academicPresets.ts`, `AcademicPresetsPanel.tsx`, `RuleBuilderPanel.tsx`, `TypographyRules.tsx`):** En üstte varsayılan kapalı `Hazır Akademik Şablonlar` akordeonu (8/8 bölüm kapalı), `A4 | US Letter` seçicisi, resmi `APA 7` (6 çift), `IEEE` (A4 `19/43/14.3/14.3 mm` vs Letter `19.05/25.4/15.9/15.9 mm`), `MLA 9` kartları ve satır bazlı Font–Punto eşleştirme girişleri tamamlandı.
- [x] **AI `typography.fontSizePairs` Desteği (`aiRuleSchema.ts`, `aiRuleExtractor.ts`):** OpenAI strict & Gemini şemalarına `typography.fontSizePairs`, alıntı doğrulaması, tekilleştirme, yedekli `allowedFonts`/`fontSizePt` bastırma ve `SYSTEM_PROMPT` yönergesi eklendi.

### 4. Akordeon Kurallar Paneli, BYOK AI & Önizleyici (Korunan)
- [x] **Varsayılan Kapalı Akordeon & BYOK AI (`RuleBuilderPanel.tsx`, `CollapsibleSection.tsx`, `src/services/ai/`, `AiGuideRuleImporter.tsx`, `LegalModal.tsx`):** 8/8 bölüm başlangıçta kapalı, `motion/react` + `useReducedMotion`, aktif Gemini/OpenAI modelleri, `sessionStorage` varsayılan / `localStorage` opt-in anahtar saklama, çoklu format okuyucu ve anti-halüsinasyon alıntı doğrulaması çalışıyor.
- [x] **Pinch-Zoom GPU/Performans Mimarisi (`DocxPreviewProvider.tsx`, `DocxDocumentViewer.tsx`, `useSmoothZoom.ts`, `ViewerToolbar.tsx`):** Paylaşımlı tekil WASM Worker, `WeakMap` boyut önbelleği, `<= 3` aktif GPU katmanı, rAF birleştirilmiş `useSmoothZoom`, `.rdv-pages` `touch-action: pan-x pan-y` ve `warmDocxodusRuntime()`.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (Denetim Raporu tekil `Düzelt` / `Geri Al`, filtre içi sabitleme, `Kalanları Düzelt (N)` / `Tümünü Geri Al`, şablonlar, BYOK AI ve pinch-zoom önizleyici).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
