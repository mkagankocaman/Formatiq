# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; `RuleBuilderPanel` içindeki tüm kategorilerin varsayılan olarak kapalı başlaması, `01`–`06` aktif gösterge noktaları, `motion/react` tabanlı `AccordionCategory` ve `AnimatedSubPanel` geçişleri ile %100 istemci taraflı **BYOK AI Yazım Kılavuzu Kural Çıkarıcı** (Gemini & OpenAI, çoklu format okuma, alıntı temelli anti-halüsinasyon şeması, deterministik birim dönüşümü, seçmeli onay ve GitHub-güvenli anahtar yönetimi) özellikleriyle güncellenip **69/69** birim testi, `tsc --noEmit`, Vite üretim derlemesi ve sıfır-sır taramasıyla doğrulanmıştır. *(Not: Canlı tarayıcı görsel/etkileşim doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı, Üretim Derlemesi ve Güvenlik Taraması (`@qa-rules`)
- [x] `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0).
- [x] `npm test` (`node --import tsx --test src/test/*.spec.ts`): **69/69 birim testi başarılı (12 paket)** (`0` başarısız, `0` atlanan, `1229.20ms`; yeni `aiRuleExtractor.spec.ts`: **14/14**, `viewerDomUtils`: **14/14**, `accuracyImprovements`: **12/12**).
- [x] `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, `10.56s` (`2191` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık):
  - `dist/index.html`: `3.22 kB`
  - `index`: `605.02 kB` (gzip `181.05 kB`)
  - `motion`: `96.82 kB` (gzip `32.34 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `DocxDocumentViewer`: `36.90 kB` (gzip `12.23 kB`)
  - `index.css`: `68.85 kB` (gzip `11.82 kB`)
- [x] **Gizlilik & GitHub-Güvenlik Taraması:** `src/`, `dist/`, `.env*` ve `.gitignore` taramasında **0** gömülü API anahtarı, token veya `VITE_*` sırrı doğrulandı.

### 2. Akordeon Kurallar Paneli & `motion/react` Animasyonları
- [x] **Varsayılan Kapalı Durum & Aktif Nokta Göstergeleri (`RuleBuilderPanel.tsx`):** `aiGuide` ve `01`–`06` bölümlerinin tümü varsayılan olarak kapalı (`false`) başlar; `hasPageSetupRule` ve `hasTypographyRule` ile `01`–`02` kategorileri dahil `01`–`06` üzerinde aktif kural noktası gösterilir.
- [x] **`motion/react` Akordeon & Alt Panel Geçişleri (`CollapsibleSection.tsx`, `*Rules.tsx`):** `AccordionCategory` ve `AnimatedSubPanel` (`HeadingRules`, `NumberingRules`, `VisualsRules`, `WordLimitRules`) `AnimatePresence initial={false}`, `height: 0 -> 'auto'`, `opacity`, `0.22s` eğri (`[0.22, 1, 0.36, 1]`) ve `useReducedMotion` desteğiyle çalışır.
- [x] **Satır Aralığı Seçenek Hizalaması (`TypographyRules.tsx`, `VisualsRules.tsx`):** `lineSpacing`, `footnoteLineSpacing` ve `blockQuoteLineSpacing` `<option>` değerleri sayısal state ile eşleşecek biçimde `"1"` / `"2"` olarak güncellendi.

### 3. %100 İstemci Taraflı BYOK AI Yazım Kılavuzu Kural Çıkarıcı
- [x] **Anahtar Saklama & Güvenlik (`aiKeyStorage.ts`, `.env.example`, `legalDocuments.ts`):** Google Gemini (`gemini-2.5-flash`) ve OpenAI (`gpt-4.1-mini`) için `sessionStorage` (`formatiq_ai_session_v1`) varsayılan ve `localStorage` (`formatiq_ai_prefs_v1`) opt-in anahtar saklama, `clearStoredAiKey`, `sanitizeApiKey`, `redactSecrets`, `.env.example` BYOK belgelemesi ve `kvkk`/`privacy` şeffaflık metinleri eklendi.
- [x] **Çoklu Format Kılavuz Okuma (`guideDocumentReader.ts`):** `.docx` (`DocxZip` + `SafeDOMParser`, paragraflar + `<w:tbl>` Markdown), `.html`/`.htm`, `.txt`/`.md`/`.markdown`, `.pdf` ve görseller (`.png`/`.jpg`/`.jpeg`/`.webp`) desteklendi; `.doc` dosyaları Türkçe hatayla reddedildi.
- [x] **Anti-Halüsinasyon Şeması, Birim Dönüşümü & Sağlayıcı İstemcisi (`aiRuleSchema.ts`, `aiRuleExtractor.ts`):** `buildGeminiResponseSchema`, `buildOpenAiStrictJsonSchema`, deterministik `convertLength` (`mm`/`cm`/`in`), alıntı kara listesi + Türkçe metin temellendirme doğrulaması (`validateAndBuildRuleProposals`), `compileProposalsToRuleForm`, `SYSTEM_PROMPT`, `extractRulesFromGuide` ve `AbortSignal` iptali tamamlandı.
- [x] **Seçmeli Onay Arayüzü (`AiGuideRuleImporter.tsx`):** Sağlayıcı seçimi, şifreli/göster-gizle anahtar girişi, dosya yükleme / metin yapıştırma sekmeleri, `Kılavuzu Analiz Et` / `İptal Et`, kanıt alıntılı (`evidenceQuote`) ve checkbox'lı kural önizleme listesi ile `Seçili Kuralları Uygula (N)` akışı entegre edildi.

### 4. Önceki Kilometre Taşları (Korunan)
- [x] **Pinch-Zoom GPU/Performans Mimarisi:** `WeakMap` boyut önbelleği, `<= 3` aktif GPU katmanı, rAF birleştirilmiş `useSmoothZoom`, `.rdv-pages` `touch-action: pan-x pan-y`, `React.memo(ViewerToolbar)`, `DocxPreviewProvider` paylaşımlı tekil WASM Worker ve `warmDocxodusRuntime()`.
- [x] **Madde İşaretli Çoklu Değer Denetimi & AutoFixer:** `DetectedValueListItem` / `actualItems`, `MetricsComparison` ve `AuditIssueCard` renk kodlu çoklu değer listeleri, asılı girintili Kaynakça ve tek sayfalık kapak korumalı `docxAutoFixer.ts` ile tek turlu Worker `reparsed` akışı.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (varsayılan kapalı akordeonlar, `motion/react` açılıp kapanma animasyonları, BYOK Gemini/OpenAI kılavuz analizi & seçmeli uygulama, mobil/trackpad pinch-zoom ve madde işaretli çoklu değer görünümleri).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
