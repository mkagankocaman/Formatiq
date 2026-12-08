# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; varsayılan kapalı `motion/react` akordeon kural paneli, `React.lazy` + dinamik `import()` kod bölmesiyle `< 500 kB` ana paket boyutu (`449.04 kB`), aktif Aralık 2026 model seçicili **BYOK AI Yazım Kılavuzu Kural Çıkarıcı**, temiz kural uygulama akışı, geliştirilmiş anti-halüsinasyon alıntı doğrulayıcısı, önizleyici `scrollLeft` & zoom oturum düzeltmeleri, WAI-ARIA erişilebilir `LegalModal` ve GitHub paylaşımına hazır Türkçe `README.md` ile güncellenip **74/74** birim testi, `tsc --noEmit`, sıfır uyarılı Vite üretim derlemesi ve sıfır-sır taramasıyla doğrulanmıştır. *(Not: Canlı tarayıcı görsel/etkileşim doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı, Üretim Derlemesi ve Güvenlik Taraması
- [x] `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0).
- [x] `npm test` (`node --import tsx --test src/test/*.spec.ts`): **74/74 birim testi başarılı (12 paket)** (`0` başarısız, `0` atlanan, `490.35ms`; `aiRuleExtractor.spec.ts`: **19/19**, `viewerDomUtils`: **14/14**, `accuracyImprovements`: **12/12**).
- [x] `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.59s` (`2191` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık):
  - `dist/index.html`: `3.22 kB`
  - `index`: `449.04 kB` (gzip `125.61 kB`)
  - `AiGuideRuleImporter`: `54.80 kB` (gzip `17.65 kB`)
  - `xmlParserShim`: `86.27 kB` (gzip `31.34 kB`) / `DocxZip`: `13.39 kB` (gzip `6.54 kB`)
  - `motion`: `96.82 kB` (gzip `32.34 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `DocxDocumentViewer`: `37.08 kB` (gzip `12.29 kB`)
  - `index.css`: `68.59 kB` (gzip `11.81 kB`)
- [x] **Gizlilik & GitHub-Güvenlik Taraması:** `src/`, `dist/`, `.env*` ve `.gitignore` taramasında **0** gömülü API anahtarı, token veya `VITE_*` sırrı doğrulandı; kök dizine `README.md` eklendi ve `public/sitemap.xml` / `public/robots.txt` temizlendi.

### 2. Akordeon Kurallar Paneli & `motion/react` Animasyonları
- [x] **Varsayılan Kapalı Durum & Aktif Nokta Göstergeleri (`RuleBuilderPanel.tsx`):** `aiGuide` ve `01`–`06` bölümlerinin tümü varsayılan olarak kapalı (`false`) başlar; `hasPageSetupRule` ve `hasTypographyRule` ile `01`–`02` kategorileri dahil `01`–`06` üzerinde aktif kural noktası gösterilir.
- [x] **`motion/react` Akordeon & Alt Panel Geçişleri (`CollapsibleSection.tsx`, `*Rules.tsx`):** `AccordionCategory` ve `AnimatedSubPanel` (`HeadingRules`, `NumberingRules`, `VisualsRules`, `WordLimitRules`) `AnimatePresence initial={false}`, `height: 0 -> 'auto'`, `opacity`, `0.22s` eğri (`[0.22, 1, 0.36, 1]`) ve `useReducedMotion` desteğiyle çalışır.
- [x] **Satır Aralığı Seçenek Hizalaması (`TypographyRules.tsx`, `VisualsRules.tsx`):** `lineSpacing`, `footnoteLineSpacing` (`2.0 (Çift)` dahil) ve `blockQuoteLineSpacing` `<option>` değerleri sayısal state ile eşleşecek biçimde güncellendi.

### 3. %100 İstemci Taraflı BYOK AI Yazım Kılavuzu Kural Çıkarıcı & Önizleyici/Erişilebilirlik Düzeltmeleri
- [x] **Anahtar Saklama, Aktif Model Seçici & Güvenlik (`aiKeyStorage.ts`, `.env.example`, `legalDocuments.ts`, `LegalModal.tsx`):** Google Gemini (`gemini-4-hydrogen`/`neon`/`carbon`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`) ve OpenAI (`gpt-6.2-sol`/`astra`, `gpt-6.1-terra`, `gpt-6-luna`) aktif modelleri, `sessionStorage` varsayılan / `localStorage` opt-in anahtar saklama, `redactSecrets`, `.env.example`, `kvkk`/`privacy` şeffaflık metinleri ve `role="dialog"` / `aria-modal="true"` erişilebilirliği tamamlandı.
- [x] **Tembel Yüklenen Çoklu Format Kılavuz Okuma (`guideDocumentReader.ts`):** Dinamik `import()` ile `.docx` (`<w:numPr>` listeler, `<w:tbl>` tablolar, üstbilgi/altbilgi ve gerçek dipnotlar), `.html/.htm`, `.txt/.md/.markdown`, `.pdf` ve görseller desteklendi; `.doc` dosyaları Türkçe hatayla reddedildi.
- [x] **Anti-Halüsinasyon Şeması, Birim Dönüşümü & Temiz Kural Uygulama (`aiRuleSchema.ts`, `aiRuleExtractor.ts`, `AiGuideRuleImporter.tsx`, `RuleBuilderPanel.tsx`):** `React.lazy` paket bölmesi, bitişik sayı-birim / ondalık sıfır normalizasyonlu ve tam sayısal token eşleşmeli alıntı doğrulaması, önceki kuralları temizleyip `protectFirstPage` koruyan uygulama akışı tamamlandı.
- [x] **Önizleyici Yatay Kaydırma & Zoom Oturumu (`DocxDocumentViewer.tsx`, `useSmoothZoom.ts`):** Sekme geçişlerinde `scrollLeft` korunumu ve kapsayıcı boyut değişiminde zoom oturumu sıfırlaması eklendi.

### 4. Önceki Kilometre Taşları (Korunan)
- [x] **Pinch-Zoom GPU/Performans Mimarisi:** `WeakMap` boyut önbelleği, `<= 3` aktif GPU katmanı, rAF birleştirilmiş `useSmoothZoom`, `.rdv-pages` `touch-action: pan-x pan-y`, `React.memo(ViewerToolbar)`, `DocxPreviewProvider` paylaşımlı tekil WASM Worker ve `warmDocxodusRuntime()`.
- [x] **Madde İşaretli Çoklu Değer Denetimi & AutoFixer:** `DetectedValueListItem` / `actualItems`, `MetricsComparison` ve `AuditIssueCard` renk kodlu çoklu değer listeleri, asılı girintili Kaynakça ve tek sayfalık kapak korumalı `docxAutoFixer.ts` ile tek turlu Worker `reparsed` akışı.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (varsayılan kapalı akordeonlar, `motion/react` açılıp kapanma animasyonları, BYOK Gemini/OpenAI kılavuz analizi & seçmeli uygulama, mobil/trackpad pinch-zoom ve madde işaretli çoklu değer görünümleri).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
