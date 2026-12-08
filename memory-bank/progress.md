# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; **Yüksek Sayfalı Belgelerde Kayıpsız Önizleme Performans Optimizasyonu** (sıfır `{ subtree: true }` `MutationObserver`, `onRootChange` + `O(1)` `patchHashTargetOnClick`, mükerrer `getDocumentMetadata` kaldırması & `documentHint`, `warmup = true` + `requestIdleCallback`/`350 ms` idle arka plan ön-sayfalama, `1500 ms` `debouncedFixedBlob`, `[inert]` GPU VRAM koruması + `[data-formatiq-ready="true"]` `content-visibility: auto; contain: layout style paint;`, `React.lazy` `AcademicPresetsPanel`), **Rapor Maddesi Bazlı Tekil Düzeltme ve Sıra Bağımsız Geri Alma**, eşleşik **Font–Punto Eşleştirme Motoru**, **Hazır Akademik Şablonlar** (`APA 7`, `IEEE` `A4`/`US Letter`, `MLA 9`), **BYOK AI Yazım Kılavuzu Kural Çıkarıcı** ve `< 500 kB` ana paket boyutuyla (**`497.12 kB`**) güncellenip **100/100** birim testi (`22` paket, `viewerDomUtils`: **19/19**), `tsc --noEmit` (`0` hata) ve sıfır uyarılı Vite üretim derlemesiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel/etkileşim doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı, Üretim Derlemesi ve Güvenlik Taraması
- [x] `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0).
- [x] `npm test` (`node --import tsx --test src/test/*.spec.ts`): **100/100 birim testi başarılı (22 paket)** (`0` başarısız, `0` atlanan, `565.06ms`; `viewerDomUtils`: **19/19**, `perIssueFixAndUndo.spec.ts`: **8/8**, `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**, `accuracyImprovements`: **12/12**).
- [x] `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.31s` (`2194` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık):
  - `dist/index.html`: `3.22 kB`
  - `index`: **`497.12 kB`** (gzip `137.07 kB`, `< 500 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `motion`: `96.82 kB` (gzip `32.34 kB`)
  - `xmlParserShim`: `86.27 kB` (gzip `31.34 kB`) / `DocxZip`: `13.39 kB` (gzip `6.54 kB`)
  - `AiGuideRuleImporter`: `56.53 kB` (gzip `18.33 kB`)
  - `docxAutoFixer`: `41.72 kB` (gzip `13.75 kB`)
  - `DocxDocumentViewer`: `38.72 kB` (gzip `12.96 kB`) / `DocxDocumentViewer.css`: `36.87 kB` (gzip `7.98 kB`)
  - `AcademicPresetsPanel`: `4.39 kB` (gzip `1.56 kB`)
  - `index.css`: `72.09 kB` (gzip `12.25 kB`)
- [x] **Gizlilik & GitHub-Güvenlik Taraması:** `src/`, `dist/`, `.env*` ve `.gitignore` üzerinde **0** gömülü API anahtarı, token veya `VITE_*` sırrı doğrulandı; `README.md`, `public/sitemap.xml` ve `public/robots.txt` günceldir.

### 2. Yüksek Sayfalı Belge Kayıpsız Önizleme Performansı (`viewer`, `audit`, `rules`)
- [x] **Sıfır `O(N²)` `MutationObserver` & `O(1)` Bağlantı Yaması (`DocxDocumentViewer.tsx`, `viewerDomUtils.ts`):** `shadowObserver`, `rootObserver`, toplu `patchScrollTargets()` ve 4 yakalama dinleyicisi kaldırıldı; `onRootChange` + `patchHashTargetOnClick` (`0` sorgu erken çıkış, `[id]`/`[name]`/URL-encoded/özel karakter/`[inert]`/`WeakSet`) ve tek geçişli `onPaginationComplete` eklendi.
- [x] **Tekil WASM Görevi & Arka Plan Ön-Sayfalama (`DocxPreviewProvider.tsx`, `DocxDocumentViewer.tsx`, `DocumentAuditView.tsx`):** `runtime.getDocumentMetadata` kaldırılıp `documentHint` (`resolveHintPageDimensionsPt`, `estimatePageCountFromWords`) bağlandı; `warmup = true`, `requestIdleCallback` (`timeout: 1200`) / `350 ms` idle montaj, `1500 ms` `debouncedFixedBlob` ve sıfır-yükseklikli saydam kaplar (`h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none`, asla `hidden`/`invisible` değil) tamamlandı.
- [x] **`[inert]` GPU Koruması, `content-visibility: auto` & `< 500 kB` Paket (`viewerDomUtils.ts`, `RuleBuilderPanel.tsx`, `viewerDomUtils.spec.ts`):** `[inert]` boyunca `will-change: auto !important`, `onPaginationComplete` sonrası `[data-formatiq-ready="true"]` kapılı `content-visibility: auto; contain: layout style paint;`, `React.lazy` `AcademicPresetsPanel` (`4.39 kB`) ve **19/19** `viewerDomUtils` testi tamamlandı.

### 3. Rapor Maddesi Bazlı Tekil Düzeltme & Sıra Bağımsız Geri Alma
- [x] **Kural Dilimi Eşleyici & İzolasyon (`issueFixMapper.ts`, `docxAutoFixer.ts`, `autofixer/index.ts`):** 59 atomik `FixTargetKey`, APA 7 eşleşik font–punto tekil çözünürlüğü, otomatik düzeltilemeyen maddelerin ve eksik-başlık-kaynaklı konum uyarılarının elenmesi, `hasAnyBodyTypographyTarget` ve `hasActiveHeadingRuleFields` XML izolasyon korumaları tamamlandı.
- [x] **Deklaratif Yeniden Yansıtma Durum Yönetimi (`useDocumentStore.ts`):** RAM-only `appliedFixKeys` ve `pendingFixTarget`, monotonik `fixOperationSeq` yarış koruması, `handleFixSingleIssue`, `handleUndoSingleIssue` (son düzeltmede 0 ms sıfır-Worker sıfırlama), `handleUndoAllFixes` ve Fix All sonrası tekil geri alma desteği tamamlandı.
- [x] **Rapor Kartı, Filtre Sabitleme & Üst Çubuk (`AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):** `e.stopPropagation()` korumalı **`Düzelt`** / **`Düzeltildi`** + **`Geri Al`** aksiyonları, `Kritik`/`Uyarı`/`Manuel` filtrelerinde düzeltilen kartların yerinde sabitlenmesi ve üst çubukta **`Kalanları Düzelt (N)`** / **`Yeniden Düzelt`** / **`Tümünü Geri Al`** kontrolleri tamamlandı.
- [x] **Regresyon & Entegrasyon Test Paketi (`perIssueFixAndUndo.spec.ts`):** İzolasyon, font-only izolasyon, sıra bağımsız geri alma, Fix All sonrası tekil geri alma, otomatik düzeltilemeyen maddeler, APA 7 eşleşik tekil düzeltme/geri alma ve `useDocumentStore` entegrasyonu doğrulandı (**8/8**).

### 4. Font–Punto Eşleştirme Motoru & Hazır Akademik Şablonlar (APA 7, IEEE, MLA 9)
- [x] **Veri Modeli, Kural Derleyici & Store Göçü (`document.ts`, `ruleCompiler.ts`, `useDocumentStore.ts`):** `FontSizePair`, `CompiledFontSizePair`, `FontSizePairDistributionItem`, `normalizeFontSizePairsFromForm`, `syncTypographyFieldsFromPairs` ve eski `{ allowedFonts, fontSizePt }` kayıtlarını kayıpsız taşıyan `migratePersistedRuleForm` tamamlandı.
- [x] **OpenXML Ayrıştırıcı, Eşleşik Denetleyici & Auto-Fixer (`openXmlParser.ts`, `typographyChecker.ts`, `docxAutoFixer.ts`, `DocumentAuditView.tsx`):** Tek geçişli `FontSizePairTracker`, belge içi tek-çift tutarlılıklı `checkPairedFontAndSize`, baskın izinli çifte (yoksa `font_size_pairs[0]`) kilitleyen `resolveTargetFontSizePair` ve `02 · Gövde Tipografisi` eşleşik `MetricsComparison` satırları tamamlandı.
- [x] **Hazır Akademik Şablonlar & Çok Satırlı Tipografi Arayüzü (`academicPresets.ts`, `AcademicPresetsPanel.tsx`, `RuleBuilderPanel.tsx`, `TypographyRules.tsx`):** En üstte varsayılan kapalı `Hazır Akademik Şablonlar` akordeonu (8/8 bölüm kapalı), `A4 | US Letter` seçicisi, resmi `APA 7` (6 çift), `IEEE` (A4 `19/43/14.3/14.3 mm` vs Letter `19.05/25.4/15.9/15.9 mm`), `MLA 9` kartları ve satır bazlı Font–Punto eşleştirme girişleri tamamlandı.
- [x] **AI `typography.fontSizePairs` Desteği (`aiRuleSchema.ts`, `aiRuleExtractor.ts`):** OpenAI strict & Gemini şemalarına `typography.fontSizePairs`, alıntı doğrulaması, tekilleştirme, yedekli `allowedFonts`/`fontSizePt` bastırma ve `SYSTEM_PROMPT` yönergesi eklendi.

### 5. Akordeon Kurallar Paneli, BYOK AI & Önizleyici (Korunan)
- [x] **Varsayılan Kapalı Akordeon & BYOK AI (`RuleBuilderPanel.tsx`, `CollapsibleSection.tsx`, `src/services/ai/`, `AiGuideRuleImporter.tsx`, `LegalModal.tsx`):** 8/8 bölüm başlangıçta kapalı, `motion/react` + `useReducedMotion`, aktif Gemini/OpenAI modelleri, `sessionStorage` varsayılan / `localStorage` opt-in anahtar saklama, çoklu format okuyucu ve anti-halüsinasyon alıntı doğrulaması çalışıyor.
- [x] **Pinch-Zoom GPU/Performans Mimarisi (`DocxPreviewProvider.tsx`, `DocxDocumentViewer.tsx`, `useSmoothZoom.ts`, `ViewerToolbar.tsx`):** Paylaşımlı tekil WASM Worker, `WeakMap` boyut önbelleği, `<= 3` aktif GPU katmanı, rAF birleştirilmiş `useSmoothZoom`, `.rdv-pages` `touch-action: pan-x pan-y` ve `warmDocxodusRuntime()`.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (Denetim Raporu tekil `Düzelt` / `Geri Al`, filtre içi sabitleme, `Kalanları Düzelt (N)` / `Tümünü Geri Al`, şablonlar, BYOK AI ve pinch-zoom önizleyici).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
