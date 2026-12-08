# System Patterns: Formatiq

## Mimari Genel Bakış
Formatiq; %100 istemci tarafında (pure client-side) çalışan, Web Worker destekli OpenXML ayrıştırma ve onarım motoruna sahip, MIT lisanslı WASM tabanlı paylaşımlı tekil Worker mimarili `react-docxodus-viewer` önizleyicisiyle ve isteğe bağlı **BYOK (Bring Your Own Key)** tarayıcı içi AI yazım kılavuzu çıkarıcısıyla desteklenen, mobil odaklı (mobile-first) bir Web Studio mimarisidir. Hiçbir Formatiq sunucusu veya gömülü API anahtarı bulunmaz; AI çağrıları yalnızca kullanıcının kendi anahtarıyla doğrudan tarayıcıdan Gemini/OpenAI API'lerine yapılır.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              React 19 + Vite Live Studio                               │
│                  ("Mürekkep Laciverti & Sıcak Arduvaz" Tasarım Sistemi)                │
│  ┌───────────────────────────────┐  ┌────────────────────────────────────────────────┐  │
│  │   RuleBuilderPanel            │  │        DocumentAuditView (Sağ Çalışma Alanı)    │  │
│  │  - Tümü Varsayılan Kapalı     │  │  - DocumentUploadArea (.docx, uploadPhase,      │  │
│  │    (motion/react Akordeon)    │  │    aşamalı Türkçe durum & inline hata)          │  │
│  │  - BYOK AI Kılavuz Çıkarıcı   │  │  - AuditTabsNav, AuditIssueCard,               │  │
│  │    (AiGuideRuleImporter)      │  │    MetricsComparison (01–06 Madde İşaretli)    │  │
│  │  - 01–06 Aktif Noktalı Grup   │  │  - DocxPreviewProvider (Tek Paylaşımlı Worker) │  │
│  │  - AnimatedSubPanel Alt Form  │  │    └─ DocxDocumentViewer (WeakMap + <=3 GPU)   │  └───────────────┬───────────────┘  └───────────────────────┬────────────────────────┘  │
│                  │                                          │                           │
│  ┌───────────────▼────────────────┐  ┌──────────────────────▼────────────────────────┐  │
│  │ BYOK AI Servis Katmanı         │  │ Zustand Store (useDocumentStore) + persist    │  │
│  │ (src/services/ai/ — Pure TS)   │  │ - ruleForm (localStorage), uploadPhase        │  │
│  │ - aiKeyStorage (session/local) │  │ - docxSource, fixedDocxBlob (RAM)             │  │
│  │ - guideDocumentReader          │  └──────────────────────┬────────────────────────┘  │
│  │ - aiRuleSchema (strict+ground) │                         │                           │
│  │ - aiRuleExtractor (Gemini/OAI) │  ┌──────────────────────▼────────────────────────┐  │
│  └────────────────────────────────┘  │ Web Worker Katmanı (Comlink / Zero-Copy)      │  │
│                                      │ - docx.worker.ts: OpenXML Parser + AutoFixer  │  │
│                                      └──────────────────────┬────────────────────────┘  │
│                                                             │                           │
│                                      ┌──────────────────────▼────────────────────────┐  │
│                                      │ Saf Çekirdek Motor (Core Engine / Pure TS)    │  │
│                                      │ - ruleCompiler, *Checker, distributionFormatter│ │
│                                      └───────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. Çekirdek Motor (Core Engine) Mimarisi (`src/core/`)

Core katmanı sıfır React bağımlılığına sahip, tamamen saf TypeScript iş mantığından oluşur:

### A. Kural Derleyici (`src/core/rules/ruleCompiler.ts`)
* `compileManualRules(form: ManualRuleFormState): DocumentRules | null`: Kullanıcının reaktif form verilerini `DocumentRules` nesnesine derler. Boş alanlar `null` yapılarak "Dokunma / Denetleme" kuralı işletilir. Dipnot ayarları `visualsEnabled` bağımsız olarak doğrudan derlenir.
* `countActiveRules(form: ManualRuleFormState): number`: Aktif kural sayısını döner.

### B. Parser Katmanı (`src/core/parser/`)
* **`headingClassifier.ts`**: `classifyHeadingCase`, `detectHeadingLevel`, `collectVisibleParagraphRuns`, `isProtectedRun`, `hasPrecedingPageBreak`, `getDirectChildElement` ve ortak `isBlockQuoteParagraph` yardımcıları.
* **`styleResolver.ts`**: Stil hiyerarşisini, tema fontlarını ve kalıtımı (`w:basedOn`, `pPrDefault`, `rPrDefault`) `getDirectChildElement` korumasıyla çözümler; `exact`/`atLeast` satır aralığı için etkin puntoyu sağlar.
* **`openXmlParser.ts`**: `ValueCountTracker<T>` ve `SectionSetupAccumulator` ile tüm farklı değerlerin adetli dağılımlarını (`ValueCountItem<T>`) ve çok bölümlü sayfa yapısını (`allSections` / `excludingFirstSection`) üretir; başlık italik ağırlıklandırmasını, tablo/şekil/dipnot/blok alıntı dağılımlarını toplar.
* **`units.ts` & `DocxZip.ts`**: OpenXML birim dönüşümleri ve `fflate` tabanlı hafif ZIP sarmalayıcısı.

### C. Auditor Katmanı (`src/core/auditor/`) & Yapılandırılmış Çoklu Değer Modeli
* **`distributionFormatter.ts` & `src/types/document.ts`**: `DetectedValueListItem` ve `AuditIssue.actualItems`, `buildCountedValueItems`, `buildHeadingProfileItems`, `fromTypographyDistribution` ve `resolveProportionalSeverity` ile azalan adet sıralı, renk kodlu tam dağılım üretir.
* **Eşitlenmiş `01–06` Kategorileri (`marginChecker`, `typographyChecker`, `headingChecker`, `numberingChecker`, `visualsChecker`, `contentChecker`):** `RuleBuilderPanel`, `AuditIssueCard` ve `MetricsComparison` aynı 6 kategoriyi ve 29 kural alanını paylaşır.

### D. Auto-Fixer Katmanı (`src/core/autofixer/`) & Canlı Düzeltilmiş Denetim
* **`docxAutoFixer.ts` & `headerFooterHelpers.ts`**: ECMA-376 çocuk sıralamasına sadık kalarak asılı girintili Kaynakça ve tek sayfalık kapak koruması, `w:firstLine="0"`, `page_break_before: false`, tablo hücre kalıtsal font çözümlemesi ve tek turlu Worker `reparsed` akışını uygular.

---

## 2. BYOK AI Kural Çıkarıcı Mimarisi (`src/services/ai/` & `AiGuideRuleImporter.tsx`)
* **İstemci Taraflı Anahtar ve Aktif Model Yönetimi (`src/services/ai/aiKeyStorage.ts`):** `AiProviderId` (`'gemini'` → `'gemini-4-hydrogen'` varsayılan + `gemini-4-neon`/`carbon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`; `'openai'` → `'gpt-6.2-sol'` varsayılan + `gpt-6.1-terra`, `gpt-6.2-astra`, `gpt-6-luna`), `AI_PROVIDER_CONFIG`, `resolveProviderModel`, `sessionStorage` (`formatiq_ai_session_v1`) varsayılan ve `localStorage` (`formatiq_ai_prefs_v1`) opt-in anahtar saklama, `clearStoredAiKey`, `sanitizeApiKey` ve `redactSecrets` (SSR/Node güvenli korumalarla). `.env.example` sıfır gömülü `VITE_*` sırrı ilkesini belgeler.
* **Tembel Yüklenen Çoklu Format Kılavuz Okuyucu (`src/services/ai/guideDocumentReader.ts`):** `readGuideFile` ve `prepareGuideTextInput`:
  - `.docx`: Dinamik `import()` ile `DocxZip` + `SafeDOMParser` yükleyerek paragrafları, `<w:numPr>` liste öğelerini, `<w:tbl>` Markdown tablolarını, tekilleştirilmiş `word/header*.xml`/`word/footer*.xml` bloklarını ve gerçek `word/footnotes.xml` dipnotlarını çıkarır (ana paketi `< 500 kB` tutar).
  - `.html`/`.htm` ve `.txt`/`.md`/`.markdown`: Yapılandırılmış metin çıkarımı (`5 MB` / `160.000` karakter sınırı).
  - `.pdf` (`<= 20 MB`) ve `.png`/`.jpg`/`.jpeg`/`.webp` (`<= 10 MB`): Parçalı `arrayBufferToBase64` kodlaması.
  - `.doc` ikili formatı anlaşılır Türkçe hata ile reddedilir.
* **Anti-Halüsinasyon Şema & Birim Dönüşümü (`src/services/ai/aiRuleSchema.ts`):**
  - Ortak kural kataloğundan `buildGeminiResponseSchema()` ve `buildOpenAiStrictJsonSchema()` üretilir.
  - `validateAndBuildRuleProposals(rawJson, sourceTextForGrounding?)`: Boş/jenerik alıntı kara listesi, bitişik sayı-birim ayrımı (`3cm` → `3 cm`) + ondalık sıfır normalizasyonu (`1,50` → `1.5`) + tam sayısal token eşleşmeli Türkçe metin temellendirme doğrulaması ve `minWords <= maxWords` tutarlılık denetimi uygular.
  - `convertLength(value, fromUnit, toUnit)` ile `mm`/`cm`/`in` dönüşümleri deterministik hesaplanır; `compileProposalsToRuleForm(proposals, baseForm?)` ilgili modül anahtarlarını otomatik etkinleştirir ve çelişen kelime sınırlarını temizler.
* **Sağlayıcı İstemcisi (`src/services/ai/aiRuleExtractor.ts`):** `extractRulesFromGuide`, `SYSTEM_PROMPT`, Gemini `v1beta` (`x-goog-api-key`, `maxOutputTokens: 16384`, `gemini-4-carbon` `temperature` uyumu, `thought: true` parça filtresi, `responseSchema`) ve OpenAI `chat/completions` (`strict: true`, `file`/`image_url`/`text` blokları), `AbortSignal` iptali ve `redactSecrets` korumalı Türkçe HTTP hata eşlemesi içerir.
* **Tembel Yüklenen Seçmeli Onay Arayüzü & Yasal Şeffaflık (`RuleBuilderPanel.tsx`, `AiGuideRuleImporter.tsx`, `LegalModal.tsx`, `src/data/legalDocuments.ts`):** `AiGuideRuleImporter` `React.lazy` ile yalnızca akordeon açıldığında yüklenir; seçilen kurallar uygulanırken eski kurallar sıfırlanıp `protectFirstPage` korunur; `LegalModal` `role="dialog"` / `aria-modal="true"` erişilebilirliğine sahiptir ve `legalDocuments.ts` (`kvkk`, `privacy`) harici BYOK çağrısını açıkça bildirir.

---

## 3. Akordeon Kurallar Paneli, Tasarım Sistemi ve Önizleme Mimarisi
* **Varsayılan Kapalı Akordeon & Alt Panel Animasyonu (`CollapsibleSection.tsx`, `RuleBuilderPanel.tsx`, `*Rules.tsx`):**
  - `RuleBuilderPanel.tsx` tüm 7 bölümü (`aiGuide` + `01`–`06`) başlangıçta `false` açar; `hasPageSetupRule` ve `hasTypographyRule` ile `01`–`06` kategorilerinin tümünde aktif gösterge noktası bulunur.
  - `AccordionCategory` ve `AnimatedSubPanel` (`HeadingRules`, `NumberingRules`, `VisualsRules`, `WordLimitRules`) `motion/react` `AnimatePresence initial={false}` + `height: 0 -> 'auto'` (`0.22s`, `[0.22, 1, 0.36, 1]`) + `useReducedMotion` anlık geri dönüşüyle çalışır.
  - `TypographyRules` ve `VisualsRules` satır aralığı `<select>` seçenekleri `"1"` / `"2"` sayısal state ile uyumludur.
* **Tasarım Sistemi, Denetim Görünümü & Pinch-Zoom Önizleyici:** "Mürekkep Laciverti & Sıcak Arduvaz" paleti, madde işaretli `MetricsComparison` & `AuditIssueCard`, tekil paylaşımlı `DocxPreviewProvider`, `<MemoizedPaginatedDocument scale={1} />` ile `WeakMap` boyut önbellekli ve `<= 3` aktif GPU katman bütçeli `useSmoothZoom` (`touch-action: pan-x pan-y`), `React.memo(ViewerToolbar)` ve View Transitions tam ekran geçişi korunmaktadır.
