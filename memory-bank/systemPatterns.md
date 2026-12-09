# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, uçtan uca çift dilli (**TR / EN**, otomatik tarayıcı dili algılamalı) ve MIT lisanslı küresel açık kaynak Web Studio mimarisidir. Web Worker destekli OpenXML ayrıştırma ve onarım motoruna, eşleşik Font–Punto tutarlılık denetimine, resmi akademik şablonlara (`APA 7`, `IEEE`, `MLA 9`), tekil paylaşımlı WASM Worker tabanlı `react-docxodus-viewer` önizleyicisine ve isteğe bağlı **BYOK (Bring Your Own Key)** tarayıcı içi AI yazım kılavuzu çıkarıcısına sahiptir. Hiçbir Formatiq sunucusu veya gömülü API anahtarı bulunmaz; AI çağrıları yalnızca kullanıcının kendi anahtarıyla doğrudan tarayıcıdan Gemini/OpenAI API'lerine yapılır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                       React 19 + Vite Live Studio (TR / EN i18n)                       │
│                  ("Mürekkep Laciverti & Sıcak Arduvaz" Tasarım Sistemi)                │
│  ┌──────────────────────────────────────────────────────────────────────────────────┐  │
│  │ Navbar: [Formatiq + md:hidden Rules]  <──────────>  [LanguageToggle | ThemeToggle]│  │
│  └──────────────────────────────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel (8/8 Kapalı)│  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Hazır Akademik Şablonlar    │  │  - DocumentUploadArea (.docx, uploadPhase,      │  │
│  │    (APA 7, IEEE A4/Letter,MLA9)│  │    aşamalı TR/EN durum & inline hata)           │  │
│  │  - BYOK AI Kılavuz Çıkarıcı    │  │  - AuditTabsNav, AuditIssueCard (Fix / Undo)    │  │
│  │    (React.lazy AiGuideImporter)│  │    AuditIssuesList & MetricsComparison (01–06)  │  │
│  │  - 01–06 Aktif Noktalı Grup    │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker)  │  │
│  │    (Font–Punto Eşleştirme UI)  │  │    └─ DocxDocumentViewer (WeakMap + <=3 GPU)    │  │
│  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼────────────────┐  ┌──────────────────────▼────────────────────────┐  │
│  │ BYOK AI & i18n Katmanları      │  │ Zustand Store (useDocumentStore) + persist    │  │
│  │ - src/i18n/ (LanguageProvider) │  │ - ruleForm (fontSizePairs + legacy migration) │  │
│  │ - src/services/ai/ (Pure TS)   │  │ - docxSource, fixedDocxBlob, appliedFixKeys   │  │
│  │ - src/data/legalDocuments.ts   │  └──────────────────────┬────────────────────────┘  │
│  │   (React.lazy LegalModal)      │                         │                           │
│  └────────────────────────────────┘  ┌──────────────────────▼────────────────────────┐  │
│                                      │ Web Worker Katmanı (Comlink / Zero-Copy)      │  │
│                                      │ - docx.worker.ts: OpenXML Parser + AutoFixer  │  │
│                                      └──────────────────────┬────────────────────────┘  │
│                                                             │                           │
│                                      ┌──────────────────────▼────────────────────────┐  │
│                                      │ Saf Çekirdek Motor (Core Engine / Pure TS)    │  │
│                                      │ - ruleCompiler, *Checker(locale), AutoFixer   │  │
│                                      └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çift Dilli (TR / EN) Mimari ve Üst Bar Kabuğu (`src/i18n/`, `src/components/`)
* **Saf Dil Algılama & Dosya Adı Yardımcıları (`src/i18n/languageDetection.ts`):**
  - `LanguageMode` (`'auto' | 'tr' | 'en'`), `ResolvedLanguage` (`'tr' | 'en'`), `LANGUAGE_STORAGE_KEY = 'formatiq_language_mode'`.
  - `detectBrowserLanguage(nav?)`: `navigator.language || navigator.languages?.[0]` değerini `/^tr(?:-|_|$)/i` ile test ederek Türkçe yerel ayarlarda `'tr'`, diğer tüm dillerde ve boş/SSR ortamlarında `'en'` döner.
  - `resolveLanguage(mode, detected?)`, `getInitialLanguageMode()`, `formatLocalizedFixedFileName(originalName, locale)` (`*_duzeltilmis.docx` / `*_fixed.docx`, önceki ekleri temizleyerek) ve `pickLang(lang, tr, en)`.
* **Derleme Zamanı Tip Güvenli Sözlük & Sağlayıcı (`src/i18n/uiTranslations.ts`, `LanguageContext.tsx`, `index.ts`):**
  - `UI_TRANSLATIONS: Record<ResolvedLanguage, UiTranslations>` (`satisfies UiTranslations`) ile TR/EN tam yapısal anahtar eşliği derleme zamanında ve özyinelemeli birim testiyle doğrulanır.
  - `LanguageProvider` (`main.tsx` içinde `<ThemeProvider>` altında): `localStorage` kalıcılığı, canlı `window` `languagechange` dinleyicisi ve `<html lang>`, `document.title`, `meta[name="description"]` senkronizasyonu sağlar. `index.html` içindeki senkron başlangıç betiği ilk boyamadan önce FOUC olmadan `<html lang>` ve `<title>` değerini hizalar.
* **Üst Bar & Kontroller (`Navbar.tsx`, `LanguageToggle.tsx`, `ThemeToggle.tsx`, `Footer.tsx`, `App.tsx`):**
  - `Navbar.tsx`: Sol grupta `[Formatiq logosu]` ve hemen yanında yalnızca mobilde (`md:hidden`) aktif kural rozetli `Rules` butonu; sağ grupta `<LanguageToggle />` hemen `<ThemeToggle />` solunda.
  - `LanguageToggle.tsx`: `ThemeToggle` ile birebir aynı `h-10`, kenarlık, dikey ayırıcı ve `w-7` `<ChevronDown />` görselinde **tek `<button>` tetikleyicisi**; açılır menü (`role="menu"`, `Escape` / dış tıklama kapanışı) sırasıyla `Auto-detected Language` / `Algılanan Dil`, `Türkçe (TR)` ve `English (EN)` sunar.
  - `App.tsx`: Masaüstü yüzen daraltılmış `Kurallar`/`Rules` geri açma butonu korunup yerelleştirilir; `LegalModal` `React.lazy` + `<Suspense fallback={null}>` ile tembel yüklenir.

---

## 2. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Kural Derleyici (`src/core/rules/ruleCompiler.ts`)
* `normalizeFontSizePairsFromForm(form)` & `syncTypographyFieldsFromPairs(pairs)`: Etkileşimli `fontSizePairs` listesini normalize eder ve eski `allowedFonts` / `fontSizePt` alanlarıyla senkronize tutar.
* `compileManualRules(form: ManualRuleFormState): DocumentRules | null`: Kullanıcının reaktif form verilerini `DocumentRules` nesnesine derler; boş alanlar `null` yapılarak "Dokunma / Denetleme" kuralı işletilir.
* `countActiveRules(form: ManualRuleFormState): number`: Aktif kural sayısını döner.

### B. Parser Katmanı (`src/core/parser/`)
* **`headingClassifier.ts`**, **`styleResolver.ts`**, **`openXmlParser.ts`**, **`units.ts`**, **`DocxZip.ts`**: `ValueCountTracker<T>`, `FontSizePairTracker` ve `SectionSetupAccumulator` ile tek geçişli OpenXML AST ayrıştırması, stil kalıtımı, başlık/dipnot/tablo/şekil/blok alıntı ve çok bölümlü sayfa yapısı dağılımlarını üretir.

### C. Auditor Katmanı (`src/core/auditor/`) & Çift Dilli Denetim Eşliği
* **`distributionFormatter.ts` (`AuditLocale = 'tr' | 'en'`):** `buildCountedValueItems`, `buildHeadingProfileItems`, `fromTypographyDistribution` ve `resolveProportionalSeverity` ile azalan adet sıralı, yerelleştirilmiş birim etiketli (`bölüm`/`sections`, `paragraf`/`paragraphs`, `adet`/`items`, `tablo`/`tables`, `şekil`/`figures`, `dipnot`/`footnotes`, `alıntı`/`quotes`) dağılımlar üretir.
* **`runDocumentAuditEngine(state, rules, locale = 'tr')` & 6 Denetleyici (`marginChecker`, `typographyChecker`, `headingChecker`, `numberingChecker`, `visualsChecker`, `contentChecker`):**
  - `typographyChecker.ts` (`checkPairedFontAndSize`): Çoklu farklı puntolu `font_size_pairs` kurallarında belge içi tek-çift tutarlılığını denetler.
  - Tüm `issue.id`, `severity` ve `category` değerleri dile bağımsız sabit kalır; böylece canlı TR ↔ EN geçişi bellek içi AST üzerinde `< 1 ms` içinde çalışır ve tekil `Fix`/`Undo` eşlemesi bozulmaz.

### D. Auto-Fixer Katmanı (`src/core/autofixer/`), Tekil Düzeltme & Bağımsız Geri Alma
* **`issueFixMapper.ts` (59 Atomik `FixTargetKey`):** Tüm 6 denetleyicinin ihlal ve başarı kartlarını ortak kanonik `FixTargetKey` anahtarlarına eşler.
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`:** `autoFixDocxWithRules(targetInput, rules, originalFileName, locale = 'tr')` ECMA-376 çocuk sıralaması, `resolveTargetFontSizePair`, `hasAnyBodyTypographyTarget` / `hasActiveHeadingRuleFields` izolasyon korumaları ve kapak/kaynakça korumasıyla OpenXML onarımı yapar; `appliedFixes` özetini ve `fixedFileName` (`*_duzeltilmis.docx` / `*_fixed.docx`) adını aktif dilde üretir.
* **Deklaratif Yeniden Yansıtma (`useDocumentStore.ts`, `AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):** RAM-only `appliedFixKeys`, `pendingFixTarget`, `fixOperationSeq`, `handleFixSingleIssue`, `handleUndoSingleIssue` ve `handleUndoAllFixes` opsiyonel `locale: AuditLocale = 'tr'` ile yerelleştirilmiş hata mesajları üretir; indirme sırasında her zaman aktif dile göre `formatLocalizedFixedFileName` kullanılır.

---

## 3. BYOK AI Kural Çıkarıcı, Hazır Akademik Şablonlar ve Yasal Belgeler
* **BYOK AI Servis Katmanı (`src/services/ai/` — Pure TS, `ServiceLocale = 'tr' | 'en'`):**
  - `aiKeyStorage.ts`: `getProviderConfig(provider, locale)`, `getAllProviderConfigs(locale)`, `sessionStorage` (`formatiq_ai_session_v1`) varsayılan ve `localStorage` (`formatiq_ai_prefs_v1`) opt-in anahtar saklama, `redactSecrets`.
  - `guideDocumentReader.ts`: `readGuideFile(file, locale)`, `prepareGuideTextInput(text, locale)`, `extractTextFromDocxBuffer(buffer, locale)` (dinamik `import()` ile `.docx`, `.html`, `.txt`/`.md`, `.pdf`, görsel desteği ve yerelleştirilmiş hatalar).
  - `aiRuleSchema.ts`: `buildGeminiResponseSchema()`, `buildOpenAiStrictJsonSchema()`, `validateAndBuildRuleProposals(rawJson, sourceTextForGrounding?, locale)` (ASCII/TR güvenli `normalizeForGrounding` ve yerelleştirilmiş `categoryLabel`/`fieldLabel`/`formattedValue`).
  - `aiRuleExtractor.ts`: Çok dilli kılavuz destekli `SYSTEM_PROMPT`, Gemini `v1beta` / OpenAI `chat/completions`, `AbortSignal` iptali ve yerelleştirilmiş HTTP hata eşlemesi.
  - `AiGuideRuleImporter.tsx`: `React.lazy` tembel yükleme, `useLanguage()` bağlantısı ve reaktif `appliedCount` onay bandı.
* **Hazır Akademik Şablonlar (`academicPresets.ts`, `AcademicPresetsPanel.tsx`):**
  - `getAcademicPresets(locale = 'tr')` (`ACADEMIC_PRESETS` TR sabiti korunur) + `buildAcademicPresetForm(presetId, paperStandard)` (`APA 7`, `IEEE` A4/Letter, `MLA 9`) + `React.lazy` `AcademicPresetsPanel`.
* **Yasal Belgeler (`src/data/legalDocuments.ts`, `src/features/legal/`):**
  - `getLegalDocuments(locale)` 4 sekmeyi sunar: TR (`KVKK Metni`, `Gizlilik Politikası`, `Kullanım Koşulları`, `Sorumluluk Reddi`) ve EN (**`Data Protection Notice (GDPR / KVKK)`**, `Privacy & Intellectual Property Policy`, `Terms of Service`, `Legal Disclaimer`).

---

## 4. Önizleme Performans Mimarisi (`src/features/viewer/`, `DocumentAuditView.tsx`)
* `DocxPreviewProvider` (`warmup = true`) tekil paylaşımlı WASM Worker sağlar; `DocumentAuditView` `requestIdleCallback(..., { timeout: 1200 })` / `350 ms` idle arka plan ön-sayfalama, `1500 ms` `debouncedFixedBlob` ve sıfır-yükseklikli saydam kaplar (`h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none`, asla `display: none`/`visibility: hidden` değil) kullanır.
* `DocxDocumentViewer` sıfır `{ subtree: true }` `MutationObserver`, sıfır `getDocumentMetadata` (`documentHint` ile tekil `convertToHtml`), `onRootChange` + `O(1)` `patchHashTargetOnClick`, `[inert]` boyunca `will-change: auto !important`, `onPaginationComplete` sonrası `[data-formatiq-ready="true"]` kapılı `content-visibility: auto; contain: layout style paint;`, `WeakMap` boyut önbellekli `<= 3` aktif GPU katmanlı `useSmoothZoom`, yapısal çevrilebilir hata durumu ve `React.memo(ViewerToolbar)` ile çalışır.
