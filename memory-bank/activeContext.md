# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Varsayılan Kapalı Kurallar Paneli & Akıcı `motion/react` Akordeon Geçişleri (`CollapsibleSection.tsx`, `RuleBuilderPanel.tsx`, `*Rules.tsx`):**
  * `RuleBuilderPanel.tsx` içindeki tüm 7 bölüm (`aiGuide` ve `01`–`06`) varsayılan olarak kapalı (`false`) başlar; `hasPageSetupRule` ve `hasTypographyRule` ile `01`–`02` başlıklarına da `03`–`06` ile uyumlu aktif nokta göstergesi eklendi.
  * `CollapsibleSection.tsx` içinde `motion/react` (`AnimatePresence initial={false}`, `height: 0 -> 'auto'`, `opacity`, `duration: 0.22`, `ease: [0.22, 1, 0.36, 1]`, `useReducedMotion` anlık geri dönüşü, `overflow-hidden`) tabanlı `AccordionCategory` ve `AnimatedSubPanel` bileşenleri oluşturuldu.
  * `HeadingRules.tsx`, `NumberingRules.tsx`, `VisualsRules.tsx` ve `WordLimitRules.tsx` içindeki koşullu alt paneller `<AnimatedSubPanel>` ile sarıldı; `TypographyRules.tsx` ve `VisualsRules.tsx` satır aralığı `<option>` değerleri (`"1"`/`"2"`) sayısal state ile hizalandı.
* **%100 İstemci Taraflı BYOK AI Yazım Kılavuzu Kural Çıkarıcı & Güncel Aktif Model Seçici (`src/services/ai/`, `AiGuideRuleImporter.tsx`, `legalDocuments.ts`, `.env.example`):**
  * Google Gemini (`gemini-4-hydrogen` varsayılan, `gemini-4-neon`, `gemini-4-carbon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`) ve OpenAI (`gpt-6.2-sol` varsayılan, `gpt-6.1-terra`, `gpt-6.2-astra`, `gpt-6-luna`) aktif modelleriyle BYOK (Bring Your Own Key) mimarisi kuruldu. Sağlayıcı bazlı model seçimi (`resolveProviderModel`, `getStoredAiModel`, `setStoredAiModel`) desteklenir; eski/emekli model kodları otomatik güncel varsayılana yönlendirilir. API anahtarı varsayılan olarak `sessionStorage` (`formatiq_ai_session_v1`) içinde tutulur, yalnızca kullanıcı onayıyla `localStorage` (`formatiq_ai_prefs_v1`) üzerine kaydedilir; `redactSecrets` tüm hata mesajlarını temizler.
  * `guideDocumentReader.ts` çoklu format desteği sağlar: `.docx` (`DocxZip` + `SafeDOMParser` ile paragraflar + `<w:tbl>` Markdown tabloları), `.html/.htm`, `.txt/.md/.markdown` (5 MB / 160 bin karakter sınırı), `.pdf` (`<= 20 MB`) ve `.png/.jpg/.jpeg/.webp` (`<= 10 MB`); eski `.doc` biçimini Türkçe hatayla reddeder.
  * `aiRuleSchema.ts` ve `aiRuleExtractor.ts`, ortak strict şema DSL'i, `gemini-4-carbon` parametre/düşünme parçası (`thought: true`) uyumu, `maxOutputTokens: 16384`, anti-halüsinasyon alıntı doğrulaması (`validateAndBuildRuleProposals`) ve deterministik `convertLength` (`mm`/`cm`/`in`) dönüşümü uygular; `AiGuideRuleImporter.tsx` model seçimi, seçmeli onay önizlemesi ve `compileProposalsToRuleForm` ile kuralları doldurur.
  * `.env.example` gömülü/sunucu `VITE_*` anahtarı olmadığını belgeler; `legalDocuments.ts` içindeki `kvkk` ve `privacy` metinleri şeffaf BYOK bilgilendirmesiyle güncellendi.
* **Doğrulama Sonuçları:**
  * `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0)
  * `npm test` (`node --import tsx --test src/test/*.spec.ts`): **71/71** başarılı (`12` paket, `0` başarısız, `0` atlanan, `1015.27ms`; `aiRuleExtractor.spec.ts`: **16/16**)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, `9.75s` (`2191` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; `dist/index.html`: `3.22 kB`, `index`: `607.35 kB` / gzip `181.71 kB`, `motion`: `96.82 kB` / gzip `32.34 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `36.90 kB` / gzip `12.23 kB`, `index.css`: `68.59 kB` / gzip `11.81 kB`)
  * Gizlilik/GitHub Güvenlik Taraması: `src/`, `dist/`, `.env*` ve `.gitignore` üzerinde **0** gömülü API anahtarı veya `VITE_*` sırrı doğrulandı.
* Canlı tarayıcı görsel/etkileşim (akordeon animasyonları, BYOK kılavuz yükleme/çıkarım akışı, pinch-zoom) doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Varsayılan Kapalı Kurallar Paneli ve `motion/react` Akordeonlar
- **`src/features/rules/components/CollapsibleSection.tsx` (YENİ):** `AccordionCategory` (`aria-expanded`, `aria-controls`, dönen `ChevronDown`, aktif gösterge noktası) ve `AnimatedSubPanel` bileşenleri `motion/react` + `useReducedMotion` ile eklendi.
- **`src/features/rules/RuleBuilderPanel.tsx`:** `aiGuide` ve `01`–`06` bölümleri başlangıçta `false` (kapalı) yapıldı; `01` üzerine `AiGuideRuleImporter` akordeonu eklendi; `01` (`hasPageSetupRule`) ve `02` (`hasTypographyRule`) dahil tüm kategorilerde aktif kural noktası gösterildi.
- **`HeadingRules.tsx`, `NumberingRules.tsx`, `VisualsRules.tsx`, `WordLimitRules.tsx`, `TypographyRules.tsx`:** Koşullu alt paneller `<AnimatedSubPanel>` ile sarıldı; `lineSpacing`, `footnoteLineSpacing` ve `blockQuoteLineSpacing` `<option>` değerleri `"1"` / `"2"` olarak düzeltildi.

### 2. İstemci Taraflı BYOK AI Kural Çıkarıcı (`src/services/ai/` & `AiGuideRuleImporter.tsx`)
- **`src/services/ai/aiKeyStorage.ts`:** `AiProviderId` (`gemini` `'gemini-2.5-flash'`, `openai` `'gpt-4.1-mini'`), `AI_PROVIDER_CONFIG`, `sessionStorage` varsayılan / `localStorage` opt-in saklama, `clearStoredAiKey`, `sanitizeApiKey` ve `redactSecrets` eklendi.
- **`src/services/ai/guideDocumentReader.ts`:** `readGuideFile` ve `prepareGuideTextInput` ile `.docx`, `.html/.htm`, `.txt/.md/.markdown`, `.pdf` ve görsel (`.png/.jpg/.jpeg/.webp`) okuma + `.doc` reddi sağlandı.
- **`src/services/ai/aiRuleSchema.ts` & `src/services/ai/aiRuleExtractor.ts`:** `buildGeminiResponseSchema`, `buildOpenAiStrictJsonSchema`, `convertLength`, `validateAndBuildRuleProposals`, `compileProposalsToRuleForm`, `SYSTEM_PROMPT` ve `extractRulesFromGuide` (`AbortSignal`, `x-goog-api-key` / OpenAI `strict: true`, `redactSecrets`) implemente edildi.
- **`src/features/rules/components/AiGuideRuleImporter.tsx` (YENİ):** Sağlayıcı seçimi, maskeli API anahtarı + hatırla/sil kontrolleri, dosya yükleme veya metin yapıştırma, `İptal Et` desteği, kanıt alıntılı (`evidenceQuote`) ve seçmeli onaylı öneri listesi oluşturuldu.
- **`src/data/legalDocuments.ts` & `.env.example`:** Açık kaynak GitHub güvenliği ve BYOK veri akışı şeffaflığı (`kvkk` ve `privacy`) dokümante edildi.
- **`src/test/aiRuleExtractor.spec.ts` (YENİ):** Alıntı doğrulama, birim dönüşümü, şema derleme, `.docx`/HTML çıkarımı ve sağlayıcı mock/redaksiyon testleri (**14/14** başarılı).

### 3. Korunan Önceki Kilometre Taşları
- Bütçeli `<= 3` aktif GPU katmanlı `WeakMap` pinch-zoom önizleyici, madde işaretli çoklu değer gösterimi (`MetricsComparison` + `AuditIssueCard`), AutoFixer 5 hedefli kayıpsız onarım, tek turlu Worker `reparsed` akışı ve "Mürekkep Laciverti & Sıcak Arduvaz" tasarım sistemi eksiksiz korunmuştur.

---

## Aktif Kararlar ve İlkeler
1. **Varsayılan Kapalı & Erişilebilir Akordeonlar:** `RuleBuilderPanel` tüm kategorileri başlangıçta kapalı açar; kapanan paneller DOM'dan kalkarak gizli alanların klavye odağı almasını önler ve `useReducedMotion` tercihine saygı duyar.
2. **Sıfır Gömülü Sır (GitHub-Safe BYOK):** Kod tabanında ve `dist/` çıktısında hiçbir AI anahtarı veya `VITE_*` gizli değişkeni bulunmaz; anahtarlar varsayılan olarak yalnızca `sessionStorage` içinde tutulur.
3. **Alıntı Temelli Anti-Halüsinasyon & Deterministik Birim Dönüşümü:** Yalnızca kılavuzda kanıt alıntısıyla (`evidenceQuote`) desteklenen ve şema/aralık doğrulamasından geçen kurallar önerilir; birim dönüşümleri (`mm`/`cm`/`in`) istemci kodunda deterministik hesaplanır ve kullanıcı seçimi olmadan forma yazılmaz.
4. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı akordeon/BYOK/pinch-zoom kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
