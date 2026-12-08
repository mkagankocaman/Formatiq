# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Varsayılan Kapalı Kurallar Paneli & Akıcı `motion/react` Akordeon Geçişleri (`CollapsibleSection.tsx`, `RuleBuilderPanel.tsx`, `*Rules.tsx`):**
  * `RuleBuilderPanel.tsx` içindeki tüm 7 bölüm (`aiGuide` ve `01`–`06`) varsayılan olarak kapalı (`false`) başlar; `hasPageSetupRule` ve `hasTypographyRule` ile `01`–`02` başlıklarına da `03`–`06` ile uyumlu aktif nokta göstergesi eklendi.
  * `CollapsibleSection.tsx` içinde `motion/react` (`AnimatePresence initial={false}`, `height: 0 -> 'auto'`, `opacity`, `duration: 0.22`, `ease: [0.22, 1, 0.36, 1]`, `useReducedMotion` anlık geri dönüşü, `overflow-hidden`) tabanlı `AccordionCategory` ve `AnimatedSubPanel` bileşenleri oluşturuldu.
  * `HeadingRules.tsx`, `NumberingRules.tsx`, `VisualsRules.tsx` ve `WordLimitRules.tsx` içindeki koşullu alt paneller `<AnimatedSubPanel>` ile sarıldı; `TypographyRules.tsx` ve `VisualsRules.tsx` satır aralığı `<option>` değerleri (`"1"`/`"2"`) sayısal state ile hizalandı.
* **%100 İstemci Taraflı BYOK AI Yazım Kılavuzu Kural Çıkarıcı & Güncel Aktif Model Seçici (`src/services/ai/`, `AiGuideRuleImporter.tsx`, `legalDocuments.ts`, `.env.example`):**
  * Google Gemini (`gemini-4-hydrogen` varsayılan, `gemini-4-neon`, `gemini-4-carbon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`) ve OpenAI (`gpt-6.2-sol` varsayılan, `gpt-6.1-terra`, `gpt-6.2-astra`, `gpt-6-luna`) aktif modelleriyle BYOK (Bring Your Own Key) mimarisi kuruldu. Sağlayıcı bazlı model seçimi (`resolveProviderModel`, `getStoredAiModel`, `setStoredAiModel`) desteklenir; eski/emekli model kodları otomatik güncel varsayılana yönlendirilir. API anahtarı varsayılan olarak `sessionStorage` (`formatiq_ai_session_v1`) içinde tutulur, yalnızca kullanıcı onayıyla `localStorage` (`formatiq_ai_prefs_v1`) üzerine kaydedilir; `redactSecrets` tüm hata mesajlarını temizler.
  * `guideDocumentReader.ts` çoklu format desteği sağlar: `.docx` (dinamik `import()` ile `DocxZip` + `SafeDOMParser` kullanarak paragraflar, `<w:numPr>` madde/liste öğeleri, `<w:tbl>` Markdown tabloları, tekilleştirilmiş `word/header*.xml`/`word/footer*.xml` ve gerçek `word/footnotes.xml` dipnotları), `.html/.htm`, `.txt/.md/.markdown` (5 MB / 160 bin karakter sınırı), `.pdf` (`<= 20 MB`) ve `.png/.jpg/.jpeg/.webp` (`<= 10 MB`); eski `.doc` biçimini Türkçe hatayla reddeder.
  * `aiRuleSchema.ts` ve `aiRuleExtractor.ts`, ortak strict şema DSL'i, `gemini-4-carbon` parametre/düşünme parçası (`thought: true`) uyumu, `maxOutputTokens: 16384`, geliştirilmiş anti-halüsinasyon alıntı doğrulaması (`3cm`/`12pt` bitişik sayı-birim ayrımı, `1,50` → `1.5` ondalık sıfır normalizasyonu ve tam sayısal token eşleşmesi) ve deterministik `convertLength` (`mm`/`cm`/`in`) dönüşümü uygular. `AiGuideRuleImporter.tsx` (`React.lazy` ile tembel yüklenen) seçili kuralları uygularken önceki kuralları sıfırlayıp kullanıcının `protectFirstPage` korumasını muhafaza eder.
  * `TypographyRules.tsx` dipnot satır aralığı seçicisine `2.0 (Çift)` eklendi; `DocxDocumentViewer.tsx` sekme geçişlerinde `scrollLeft` yatay kaydırma konumunu korur; `useSmoothZoom.ts` `beginZoomSession` kapsayıcı boyut değişimini doğrular; `LegalModal.tsx` üzerine `role="dialog"`, `aria-modal="true"` ve `aria-labelledby` eklendi.
  * Kök dizine Türkçe kapsamlı `README.md` eklendi; `public/sitemap.xml` ve `public/robots.txt` eski prototip rotalarından temizlendi; `.env.example` gömülü/sunucu `VITE_*` anahtarı olmadığını belgeler; `legalDocuments.ts` içindeki `kvkk` ve `privacy` metinleri şeffaf BYOK bilgilendirmesiyle günceldir.
* **Doğrulama Sonuçları:**
  * `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0)
  * `npm test` (`node --import tsx --test src/test/*.spec.ts`): **74/74** başarılı (`12` paket, `0` başarısız, `0` atlanan, `490.35ms`; `aiRuleExtractor.spec.ts`: **19/19**)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.59s` (`2191` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; `dist/index.html`: `3.22 kB`, `index`: `449.04 kB` / gzip `125.61 kB`, `AiGuideRuleImporter`: `54.80 kB` / gzip `17.65 kB`, `xmlParserShim`: `86.27 kB` / gzip `31.34 kB`, `DocxZip`: `13.39 kB` / gzip `6.54 kB`, `motion`: `96.82 kB` / gzip `32.34 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `37.08 kB` / gzip `12.29 kB`, `index.css`: `68.59 kB` / gzip `11.81 kB`)
  * Gizlilik/GitHub Güvenlik Taraması: `src/`, `dist/`, `.env*` ve `.gitignore` üzerinde **0** gömülü API anahtarı veya `VITE_*` sırrı doğrulandı.
* Canlı tarayıcı görsel/etkileşim (akordeon animasyonları, BYOK kılavuz yükleme/çıkarım akışı, pinch-zoom) doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Varsayılan Kapalı Kurallar Paneli ve `motion/react` Akordeonlar
- **`src/features/rules/components/CollapsibleSection.tsx` (YENİ):** `AccordionCategory` (`aria-expanded`, `aria-controls`, dönen `ChevronDown`, aktif gösterge noktası) ve `AnimatedSubPanel` bileşenleri `motion/react` + `useReducedMotion` ile eklendi.
- **`src/features/rules/RuleBuilderPanel.tsx`:** `aiGuide` ve `01`–`06` bölümleri başlangıçta `false` (kapalı) yapıldı; `01` üzerine `AiGuideRuleImporter` akordeonu eklendi; `01` (`hasPageSetupRule`) ve `02` (`hasTypographyRule`) dahil tüm kategorilerde aktif kural noktası gösterildi.
- **`HeadingRules.tsx`, `NumberingRules.tsx`, `VisualsRules.tsx`, `WordLimitRules.tsx`, `TypographyRules.tsx`:** Koşullu alt paneller `<AnimatedSubPanel>` ile sarıldı; `lineSpacing`, `footnoteLineSpacing` ve `blockQuoteLineSpacing` `<option>` değerleri `"1"` / `"2"` olarak düzeltildi.

### 2. İstemci Taraflı BYOK AI Kural Çıkarıcı, Kod Bölme & Denetim Düzeltmeleri
- **`src/services/ai/aiKeyStorage.ts`:** `AiProviderId` (`gemini` aktif modelleri `gemini-4-hydrogen`/`neon`/`carbon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`; `openai` aktif modelleri `gpt-6.2-sol`/`astra`, `gpt-6.1-terra`, `gpt-6-luna`), `AI_PROVIDER_CONFIG`, `resolveProviderModel`, `sessionStorage` varsayılan / `localStorage` opt-in saklama, `clearStoredAiKey`, `sanitizeApiKey` ve `redactSecrets`.
- **`src/services/ai/guideDocumentReader.ts`:** Dinamik `import()` ile `.docx` (`<w:numPr>` listeler, `<w:tbl>` tablolar, üstbilgi/altbilgi ve gerçek dipnotlar), `.html/.htm`, `.txt/.md/.markdown`, `.pdf` ve görsel okuma + `.doc` reddi.
- **`src/services/ai/aiRuleSchema.ts` & `src/services/ai/aiRuleExtractor.ts`:** `buildGeminiResponseSchema`, `buildOpenAiStrictJsonSchema`, deterministik `convertLength`, bitişik sayı-birim / ondalık sıfır normalizasyonlu ve tam sayısal token eşleşmeli `validateAndBuildRuleProposals`, kelime sınırı korumalı `compileProposalsToRuleForm` ve `extractRulesFromGuide`.
- **`src/features/rules/RuleBuilderPanel.tsx` & `AiGuideRuleImporter.tsx`:** `React.lazy` ile `< 500 kB` ana paket bölmesi ve önceki kuralları temizleyip `protectFirstPage` değerini koruyan kural uygulama akışı.
- **`TypographyRules.tsx`, `DocxDocumentViewer.tsx`, `useSmoothZoom.ts`, `LegalModal.tsx`, `README.md`, `public/sitemap.xml`, `public/robots.txt`:** Dipnot `2.0 (Çift)` satır aralığı, önizleyici `scrollLeft` koruması, zoom oturumu boyut doğrulaması, modal ARIA diyalog nitelikleri, Türkçe `README.md` ve temizlenmiş SEO dosyaları.
- **`src/test/aiRuleExtractor.spec.ts`:** Aktif model seçimi, alıntı doğrulama (`3cm`/`1,50` + tam sayısal token), temiz kural uygulama, `.docx` liste/üstbilgi/altbilgi/dipnot çıkarımı ve sağlayıcı mock/redaksiyon testleri (**19/19** başarılı).

### 3. Korunan Önceki Kilometre Taşları
- Bütçeli `<= 3` aktif GPU katmanlı `WeakMap` pinch-zoom önizleyici, madde işaretli çoklu değer gösterimi (`MetricsComparison` + `AuditIssueCard`), AutoFixer 5 hedefli kayıpsız onarım, tek turlu Worker `reparsed` akışı ve "Mürekkep Laciverti & Sıcak Arduvaz" tasarım sistemi eksiksiz korunmuştur.

---

## Aktif Kararlar ve İlkeler
1. **Varsayılan Kapalı & Erişilebilir Akordeonlar:** `RuleBuilderPanel` tüm kategorileri başlangıçta kapalı açar; kapanan paneller DOM'dan kalkarak gizli alanların klavye odağı almasını önler ve `useReducedMotion` tercihine saygı duyar.
2. **Sıfır Gömülü Sır (GitHub-Safe BYOK):** Kod tabanında ve `dist/` çıktısında hiçbir AI anahtarı veya `VITE_*` gizli değişkeni bulunmaz; anahtarlar varsayılan olarak yalnızca `sessionStorage` içinde tutulur.
3. **Alıntı Temelli Anti-Halüsinasyon & Deterministik Birim Dönüşümü:** Yalnızca kılavuzda kanıt alıntısıyla (`evidenceQuote`) desteklenen ve şema/aralık doğrulamasından geçen kurallar önerilir; birim dönüşümleri (`mm`/`cm`/`in`) istemci kodunda deterministik hesaplanır ve kullanıcı seçimi olmadan forma yazılmaz.
4. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı akordeon/BYOK/pinch-zoom kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
