# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, Web Worker destekli OpenXML ayrıştırma ve onarım motoruna sahip, eşleşik Font–Punto tutarlılık denetimi ve resmi akademik şablonlar (`APA 7`, `IEEE`, `MLA 9`) sunan, MIT lisanslı WASM tabanlı paylaşımlı tekil Worker mimarili `react-docxodus-viewer` önizleyicisiyle ve isteğe bağlı **BYOK (Bring Your Own Key)** tarayıcı içi AI yazım kılavuzu çıkarıcısıyla desteklenen, mobil odaklı (mobile-first) bir Web Studio mimarisidir. Hiçbir Formatiq sunucusu veya gömülü API anahtarı bulunmaz; AI çağrıları yalnızca kullanıcının kendi anahtarıyla doğrudan tarayıcıdan Gemini/OpenAI API'lerine yapılır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              React 19 + Vite Live Studio                               │
│                  ("Mürekkep Laciverti & Sıcak Arduvaz" Tasarım Sistemi)                │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel (8/8 Kapalı)│  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Hazır Akademik Şablonlar    │  │  - DocumentUploadArea (.docx, uploadPhase,      │  │
│  │    (APA 7, IEEE A4/Letter,MLA9)│  │    aşamalı Türkçe durum & inline hata)          │  │
│  │  - BYOK AI Kılavuz Çıkarıcı    │  │  - AuditTabsNav, AuditIssueCard (Düzelt/Geri Al)│  │
│  │    (React.lazy AiGuideImporter)│  │    AuditIssuesList & MetricsComparison (01–06)  │  │
│  │  - 01–06 Aktif Noktalı Grup    │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker)  │  │
│  │    (Font–Punto Eşleştirme UI)  │  │    └─ DocxDocumentViewer (WeakMap + <=3 GPU)    │  │
│  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼────────────────┐  ┌──────────────────────▼────────────────────────┐  │
│  │ BYOK AI Servis Katmanı         │  │ Zustand Store (useDocumentStore) + persist    │  │
│  │ (src/services/ai/ — Pure TS)   │  │ - ruleForm (fontSizePairs + legacy migration) │  │
│  │ - aiKeyStorage (session/local) │  │ - docxSource, fixedDocxBlob, appliedFixKeys   │  │
│  │ - guideDocumentReader          │  └──────────────────────┬────────────────────────┘  │
│  │ - aiRuleSchema (+fontSizePairs)│                         │                           │
│  │ - aiRuleExtractor (Gemini/OAI) │  ┌──────────────────────▼────────────────────────┐  │
│  └────────────────────────────────┘  │ Web Worker Katmanı (Comlink / Zero-Copy)      │  │
│                                      │ - docx.worker.ts: OpenXML Parser + AutoFixer  │  │
│                                      └──────────────────────┬────────────────────────┘  │
│                                                             │                           │
│                                      ┌──────────────────────▼────────────────────────┐  │
│                                      │ Saf Çekirdek Motor (Core Engine / Pure TS)    │  │
│                                      │ - ruleCompiler, *Checker (paired), formatter  │  │
│                                      └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Kural Derleyici (`src/core/rules/ruleCompiler.ts`)
* `normalizeFontSizePairsFromForm(form)` & `syncTypographyFieldsFromPairs(pairs)`: Etkileşimli `fontSizePairs` listesini normalize eder ve eski `allowedFonts` / `fontSizePt` alanlarıyla senkronize tutar (tüm aktif çiftler aynı sayısal puntoyu paylaşıyorsa `fontSizePt` dolar, farklı puntolarda `''` olur).
* `compileManualRules(form: ManualRuleFormState): DocumentRules | null`: Kullanıcının reaktif form verilerini `DocumentRules` nesnesine derler; `typography.font_size_pairs` dizisini üretirken tekil/ortak puntoda `body_text.size_pt.exact` değerini korur, çoklu farklı puntoda `null` bırakarak denetimi eşleşik çift motoruna devreder. Boş alanlar `null` yapılarak "Dokunma / Denetleme" kuralı işletilir. Dipnot ayarları `visualsEnabled` bağımsız olarak doğrudan derlenir.
* `countActiveRules(form: ManualRuleFormState): number`: Aktif font, punto ve diğer kural sayısını tutarlı biçimde döner.

### B. Parser Katmanı (`src/core/parser/`)
* **`headingClassifier.ts`**: `classifyHeadingCase`, `detectHeadingLevel`, `collectVisibleParagraphRuns`, `isProtectedRun`, `hasPrecedingPageBreak`, `getDirectChildElement` ve ortak `isBlockQuoteParagraph` yardımcıları.
* **`styleResolver.ts`**: Stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) `getDirectChildElement` korumasıyla çözümler; `exact`/`atLeast` satır aralığı için etkin puntoyu sağlar.
* **`openXmlParser.ts`**: `ValueCountTracker<T>`, `FontSizePairTracker` (`seenFontSizePairsInPara` tekilleştirmesiyle tek geçişte `(runFont, runSize)` çift dağılımı → karakter ağırlığına göre azalan `fontSizePairs`) ve `SectionSetupAccumulator` ile tüm farklı değerlerin adetli dağılımlarını (`ValueCountItem<T>`) ve çok bölümlü sayfa yapısını (`allSections` / `excludingFirstSection`) üretir; başlık italik ağırlıklandırmasını, tablo/şekil/dipnot/blok alıntı dağılımlarını toplar.
* **`units.ts` & `DocxZip.ts`**: OpenXML birim dönüşümleri ve `fflate` tabanlı hafif ZIP sarmalayıcısı.

### C. Auditor Katmanı (`src/core/auditor/`) & Eşleşik Font–Punto Tutarlılığı
* **`distributionFormatter.ts` & `src/types/document.ts`**: `FontSizePair`, `CompiledFontSizePair`, `FontSizePairDistributionItem`, `DetectedValueListItem` ve `AuditIssue.actualItems`, `buildCountedValueItems`, `buildHeadingProfileItems`, `fromTypographyDistribution` ve `resolveProportionalSeverity` ile azalan adet sıralı, renk kodlu tam dağılım üretir.
* **`typographyChecker.ts` (`checkPairedFontAndSize`):** `font_size_pairs` içinde 2+ farklı puntolu eşleşme bulunduğunda belgedeki baskın gövde `(fontFamily, sizePt)` çiftini seçer: baskın font izin dışıysa `font_family_error` (`critical`), seçilen izinli font yanlış puntodaysa `font_size_error` (`critical`), belge içinde farklı font/punto (başka bir geçerli çift dahil!) karıştırılmışsa `font_family_outlier_error` / `font_size_outlier_error` (`warning`) üretir; tam uyumda `font_family_ok` ve `font_size_ok` (`success`) döner. Tekil/ortak puntolu kurallarda geriye dönük uyum %100 korunur.
* **Eşitlenmiş `01–06` Kategorileri (`marginChecker`, `typographyChecker`, `headingChecker`, `numberingChecker`, `visualsChecker`, `contentChecker`):** `RuleBuilderPanel`, `AuditIssueCard` ve `MetricsComparison` aynı 6 kategoriyi ve eşleşik tipografi kurallarını paylaşır.

### D. Auto-Fixer Katmanı (`src/core/autofixer/`), Tekil Düzeltme & Bağımsız Geri Alma
* **`issueFixMapper.ts` (59 Atomik `FixTargetKey`):** Tüm 6 denetleyicinin ihlal ve başarı kartlarını ortak kanonik `FixTargetKey` anahtarlarına (`margins`: 9, `typography`: 8, `headings` H1–H4: 32, `page_numbering`: 3, `visuals & block quotes`: 7) eşler (`getCanonicalSlotKeyForIssue`, `resolveFixTargetKeysForIssue`, `canAutoFixIssue`, `buildScopedRulesForFixKeys`, `collectAllFixableKeys`). Çoklu farklı puntolu APA 7 kurallarında izin dışı baskın fontun birleşik `font_family_error`/`font_family_ok` kartını `['body_font_family', 'body_font_size']` olarak yönetir; yalnız font veya yalnız punto seçimlerini sıkı biçimde yalıtır; metin yazarlığı gerektiren maddeleri ve `wrongAbove + wrongBelow === 0` eksik başlık uyarılarını eler.
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`**: `word/styles.xml` ve `word/document.xml` onarımından önce çalışan `resolveTargetFontSizePair`, kapak dışı gövde metnindeki baskın izinli fontun çiftini (hiçbiri yoksa `font_size_pairs[0]`) tek hedef (`allowedFontSet`, `primaryFont`, `targetFontSizePt`) olarak kilitler. `hasAnyBodyTypographyTarget` ve `hasActiveHeadingRuleFields` izolasyon korumaları sayesinde kapsam dışı XML bloklarına dokunulmaz ve yanıltıcı `appliedFixes` üretilmez. ECMA-376 çocuk sıralaması, asılı girintili Kaynakça ve tek sayfalık kapak koruması, `w:firstLine="0"`, `page_break_before: false`, tablo hücre kalıtsal font çözümlemesi ve tek turlu Worker `reparsed` akışı eksiksiz korunur.
* **Deklaratif Yeniden Yansıtma & Rapor Arayüzü (`useDocumentStore.ts`, `AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):** `useDocumentStore` üzerinde RAM-only `appliedFixKeys`, `pendingFixTarget`, yarış korumalı `fixOperationSeq`, `handleFixSingleIssue`, `handleUndoSingleIssue` (son anahtar kaldırıldığında 0 ms sıfır-Worker sıfırlama) ve `handleUndoAllFixes` ile el değmemiş `docxSource` üzerinden kayıpsız sıra bağımsız geri alma sağlanır. `AuditIssueCard` (`e.stopPropagation()` korumalı `Düzelt` / `Düzeltildi` + `Geri Al`), `AuditIssuesList` (`critical`/`warning`/`info` sekmelerinde yerinde sabitleme) ve `DocumentAuditView` (`Kalanları Düzelt (N)` / `Yeniden Düzelt` / `Tümünü Geri Al`) doğrudan `issueFixMapper` ithalatıyla `docxAutoFixer` kodunu ana paketten ayrı tutar.

---

## 2. BYOK AI Kural Çıkarıcı Mimarisi (`src/services/ai/` & `AiGuideRuleImporter.tsx`)
* **İstemci Taraflı Anahtar ve Aktif Model Yönetimi (`src/services/ai/aiKeyStorage.ts`):** `AiProviderId` (`'gemini'` → `'gemini-4-hydrogen'` varsayılan + `gemini-4-neon`/`carbon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`; `'openai'` → `'gpt-6.2-sol'` varsayılan + `gpt-6.1-terra`, `gpt-6.2-astra`, `gpt-6-luna`), `AI_PROVIDER_CONFIG`, `resolveProviderModel`, `sessionStorage` (`formatiq_ai_session_v1`) varsayılan ve `localStorage` (`formatiq_ai_prefs_v1`) opt-in anahtar saklama, `clearStoredAiKey`, `sanitizeApiKey` ve `redactSecrets` (SSR/Node güvenli korumalarla). `.env.example` sıfır gömülü `VITE_*` sırrı ilkesini belgeler.
* **Tembel Yüklenen Çoklu Format Kılavuz Okuyucu (`src/services/ai/guideDocumentReader.ts`):** `readGuideFile` ve `prepareGuideTextInput`:
  - `.docx`: Dinamik `import()` ile `DocxZip` + `SafeDOMParser` yükleyerek paragrafları, `<w:numPr>` liste öğelerini, `<w:tbl>` Markdown tablolarını, tekilleştirilmiş `word/header*.xml`/`word/footer*.xml` bloklarını ve gerçek `word/footnotes.xml` dipnotlarını çıkarır (ana paketi `< 500 kB` tutar).
  - `.html`/`.htm` ve `.txt`/`.md`/`.markdown`: Yapılandırılmış metin çıkarımı (`5 MB` / `160.000` karakter sınırı).
  - `.pdf` (`<= 20 MB`) ve `.png`/`.jpg`/`.jpeg`/`.webp` (`<= 10 MB`): Parçalı `arrayBufferToBase64` kodlaması.
  - `.doc` ikili formatı anlaşılır Türkçe hata ile reddedilir.
* **Anti-Halüsinasyon Şema, Eşleşik Font–Punto & Birim Dönüşümü (`src/services/ai/aiRuleSchema.ts`):**
  - Ortak kural kataloğundan `buildGeminiResponseSchema()` ve `buildOpenAiStrictJsonSchema()` üretilir; `typography.fontSizePairs` (`[{ fontFamily, sizePt }]` + `evidenceQuote`) her iki strict şemada desteklenir.
  - `validateAndBuildRuleProposals(rawJson, sourceTextForGrounding?)`: Boş/jenerik alıntı kara listesi, bitişik sayı-birim ayrımı (`3cm` → `3 cm`) + ondalık sıfır normalizasyonu (`1,50` → `1.5`) + tam sayısal token eşleşmeli Türkçe metin temellendirme doğrulaması, `fontSizePairs` aralık (`[6, 48]`) & büyük/küçük harf duyarsız tekilleştirme, geçerli `fontSizePairs` varken yedekli `allowedFonts`/`fontSizePt` önerilerini bastırma ve `minWords <= maxWords` tutarlılık denetimi uygular.
  - `convertLength(value, fromUnit, toUnit)` ile `mm`/`cm`/`in` dönüşümleri deterministik hesaplanır; `compileProposalsToRuleForm(proposals, baseForm?)` `fontSizePairs` ve eski tipografi alanlarını `syncTypographyFieldsFromPairs` ile senkronize eder.
* **Sağlayıcı İstemcisi (`src/services/ai/aiRuleExtractor.ts`):** `extractRulesFromGuide`, `SYSTEM_PROMPT` (çoklu farklı puntolu kılavuzlar için `typography.fontSizePairs` yönlendirmesi dahil), Gemini `v1beta` (`x-goog-api-key`, `maxOutputTokens: 16384`, `gemini-4-carbon` `temperature` uyumu, `thought: true` parça filtresi, `responseSchema`) ve OpenAI `chat/completions` (`strict: true`, `file`/`image_url`/`text` blokları), `AbortSignal` iptali ve `redactSecrets` korumalı Türkçe HTTP hata eşlemesi içerir.
* **Tembel Yüklenen Seçmeli Onay Arayüzü & Yasal Şeffaflık (`RuleBuilderPanel.tsx`, `AiGuideRuleImporter.tsx`, `LegalModal.tsx`, `src/data/legalDocuments.ts`):** `AiGuideRuleImporter` `React.lazy` ile yalnızca akordeon açıldığında yüklenir; seçilen kurallar uygulanırken eski kurallar sıfırlanıp `protectFirstPage` korunur; `LegalModal` `role="dialog"` / `aria-modal="true"` erişilebilirliğine sahiptir ve `legalDocuments.ts` (`kvkk`, `privacy`) harici BYOK çağrısını açıkça bildirir.

---

## 3. Hazır Akademik Şablonlar, Akordeon Kurallar Paneli, Tasarım Sistemi ve Önizleme Mimarisi
* **Hazır Akademik Şablonlar (`academicPresets.ts`, `AcademicPresetsPanel.tsx`):**
  - `buildAcademicPresetForm(presetId, paperStandard)` saf fonksiyonu **APA 7**, **IEEE** (`A4`: `19/43/14.3/14.3 mm` vs `Letter`: `19.05/25.4/15.9/15.9 mm`) ve **MLA 9** resmi kurallarını üretir; `detectMatchingAcademicPreset(form)` aktif şablonu algılar (akordeon başlığı gösterge noktası için doğrudan ithal edilir).
  - `AcademicPresetsPanel.tsx` `RuleBuilderPanel.tsx` içinde `React.lazy` + `<Suspense>` ile tembel yüklenir; üstte `A4 | US Letter` segment seçicisi ve altta 3 Formatiq tasarımlı şablon kartıyla tek tıkla kural yükleme ve onay bandı sunar.
* **Varsayılan Kapalı Akordeon & Font–Punto Arayüzü (`CollapsibleSection.tsx`, `RuleBuilderPanel.tsx`, `TypographyRules.tsx`, `*Rules.tsx`):**
  - `RuleBuilderPanel.tsx` tüm 8 bölümü (`presets`, `aiGuide`, `01`–`06`) başlangıçta `false` (kapalı) açar; `hasPageSetupRule`, `hasTypographyRule` (`fontSizePairs` dahil) ve `matchedPreset` ile aktif gösterge noktalarını sunar.
  - `TypographyRules.tsx` çok satırlı Font–Punto eşleştirme satırları, hızlı font çipleri ve `+ Alternatif Font–Punto Ekle` akışını sağlar; `AccordionCategory` ve `AnimatedSubPanel` `motion/react` + `useReducedMotion` ile çalışır.
* **Store Göçü (`useDocumentStore.ts`):** `migratePersistedRuleForm` eski `captionFontSizePt` ile eski `{ allowedFonts, fontSizePt }` kayıtlarını kayıpsız olarak yeni şemaya (`tableCaptionFontSizePt`/`figureCaptionFontSizePt` ve `fontSizePairs`) taşır.
* **Tasarım Sistemi, Denetim Görünümü & Kayıpsız Yüksek Sayfalı Önizleyici (`DocxPreviewProvider.tsx`, `DocxDocumentViewer.tsx`, `viewerDomUtils.ts`, `DocumentAuditView.tsx`):**
  - "Mürekkep Laciverti & Sıcak Arduvaz" paleti, eşleşik çift destekli `MetricsComparison` & `AuditIssueCard`, `warmup = true` tekil paylaşımlı `DocxPreviewProvider`, `requestIdleCallback` (`timeout: 1200`) / `350 ms` idle arka plan ön-sayfalama (`h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none`, asla `display: none`/`visibility: hidden` değil) ve pasif sekmede `1500 ms` `debouncedFixedBlob` hızlı düzeltme koruması.
  - `DocxDocumentViewer` sıfır `{ subtree: true }` `MutationObserver` ve sıfır mükerrer `getDocumentMetadata` ile çalışır (`documentHint` → `resolveHintPageDimensionsPt` & `estimatePageCountFromWords`; tekil `convertToHtml` çağrısı). `<MemoizedPaginatedDocument scale={1} fragmentParagraphs={true} onRootChange={...} onPaginationComplete={...} />` üzerinde `O(1)` capture-phase `patchHashTargetOnClick`, `[inert]` sayfalama boyunca `will-change: auto !important` GPU koruması, `onPaginationComplete` sonrası `[data-formatiq-ready="true"]` kapılı `content-visibility: auto; contain: layout style paint;`, `WeakMap` boyut önbellekli `<= 3` aktif GPU katman bütçeli `useSmoothZoom`, `React.memo(ViewerToolbar)` (`disabled={!isPaginatedReady || !isActive}`) ve View Transitions tam ekran geçişi çalışır.
