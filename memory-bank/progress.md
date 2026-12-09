# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; **Küresel GitHub Açık Kaynak Paketi** (İngilizce `README.md`, Türkçe `README.tr.md`, MIT `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, `.github/workflows/ci.yml`, küresel `package.json`/`.env.example`/`metadata.json`/`index.html`), **Otomatik Tarayıcı Dili Algılamalı Uçtan Uca Çift Dilli (TR / EN) Mimari** (`src/i18n/`, tek tetikleyicili `h-10` `LanguageToggle`, solda `md:hidden` Rules butonu, 6 çekirdek denetleyici, `docxAutoFixer` `*_duzeltilmis.docx`/`*_fixed.docx`, Worker, Store, Kurallar Paneli, Şablonlar, BYOK AI, Audit/Viewer arayüzü, `React.lazy` `LegalModal` + `Data Protection Notice (GDPR / KVKK)`), **Yüksek Sayfalı Belge Kayıpsız Önizleme Optimizasyonu**, **Tekil Düzeltme & Sıra Bağımsız Geri Alma**, **Font–Punto Eşleştirme Motoru**, **Hazır Akademik Şablonlar** ve **BYOK AI Kural Çıkarıcı** ile güncellenip **111/111** birim testi (`27` paket, `i18nAndLanguageDetection`: **11/11**), `tsc --noEmit` (`0` hata) ve fonksiyon tabanlı `manualChunks` (`index`: **`304.91 kB`**, `reactVendor`: `193.83 kB`, `motion`: `128.98 kB`) ile **0 uyarılı** Vite üretim derlemesiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel/etkileşim doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı, Üretim Derlemesi ve Güvenlik Taraması
- [x] `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0).
- [x] `npm test` (`node --import tsx --test src/test/*.spec.ts`): **111/111 birim testi başarılı (27 paket)** (`0` başarısız, `0` atlanan; `i18nAndLanguageDetection.spec.ts`: **11/11**, `viewerDomUtils.spec.ts`: **19/19**, `perIssueFixAndUndo.spec.ts`: **8/8**, `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**, `accuracyImprovements.spec.ts`: **12/12**).
- [x] `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `7.41s` (`2198` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; tüm JS chunk'ları `< 500 kB`):
  - `dist/index.html`: `4.03 kB` (gzip `1.46 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.72 kB`)
  - `index`: **`304.91 kB`** (gzip `74.26 kB`)
  - `reactVendor`: `193.83 kB` (gzip `61.23 kB`)
  - `docx.worker`: `184.29 kB` / `docxodus.worker`: `20.48 kB`
  - `motion`: `128.98 kB` (gzip `42.85 kB`)
  - `xmlParserShim`: `86.27 kB` (gzip `31.34 kB`) / `DocxZip`: `13.39 kB` (gzip `6.54 kB`)
  - `AiGuideRuleImporter`: `65.01 kB` (gzip `21.07 kB`)
  - `docxAutoFixer`: `43.44 kB` (gzip `14.37 kB`)
  - `DocxDocumentViewer`: `39.58 kB` (gzip `13.25 kB`) / `DocxDocumentViewer.css`: `36.87 kB` (gzip `7.98 kB`)
  - `openXmlParser`: `24.06 kB` (gzip `8.73 kB`)
  - `LegalModal`: `17.22 kB` (gzip `6.52 kB`)
  - `styleResolver`: `6.04 kB` / `headingClassifier`: `5.07 kB` / `AcademicPresetsPanel`: `4.86 kB` (gzip `1.76 kB`)
  - `index.css`: `72.19 kB` (gzip `12.26 kB`)
- [x] **Gizlilik & GitHub-Güvenlik Taraması:** Çalışma zamanı `src/`, `dist/` ve `.env.example` üzerinde **0** gömülü API anahtarı, token veya `VITE_*` sırrı doğrulandı.

### 2. Küresel GitHub Açık Kaynak Paketi & Çift Dilli (TR / EN) Mimari
- [x] **Küresel GitHub Dosyaları:** İngilizce `README.md` + Türkçe `README.tr.md` (çapraz dil bağlantılarıyla), MIT `LICENSE` (`Copyright (c) 2026 mkagankocaman`), `CONTRIBUTING.md`, `SECURITY.md`, `.github/workflows/ci.yml` (`lint` + `test` + `build`), küresel `package.json`, `.env.example`, `metadata.json` ve `index.html` (küresel `lang="en"`, OG `en_US`/`tr_TR`, JSON-LD `["en", "tr"]`/`USD` + FOUC-free satır içi dil başlangıç betiği).
- [x] **Çift Dilli Çekirdek & Üst Bar (`src/i18n/`, `Navbar.tsx`, `LanguageToggle.tsx`, `ThemeToggle.tsx`, `Footer.tsx`, `App.tsx`, `main.tsx`, `vite.config.ts`):** `detectBrowserLanguage` (`/^tr(?:-|_|$)/i` → `'tr'`, diğer tüm diller → `'en'`), `formatiq_language_mode` kalıcılığı, `languagechange` dinleyicisi, `<html lang>` / `<title>` / `meta description` senkronu, tek tetikleyicili `h-10` `LanguageToggle` (`Auto-detected Language`/`Algılanan Dil` üstte + `Türkçe (TR)` + `English (EN)`), solda `md:hidden` Rules butonu, yerelleştirilmiş masaüstü yüzen `Kurallar`/`Rules` butonu, `React.lazy` `LegalModal` ve fonksiyon tabanlı `manualChunks`.
- [x] **Uçtan Uca Yerelleştirme (`src/core/`, `src/workers/`, `src/services/`, `src/store/`, `src/features/`, `src/data/`):** 6 çekirdek denetleyici (`issue.id`/`severity`/`category` %100 sabit), `docxAutoFixer` (`*_duzeltilmis.docx`/`*_fixed.docx`), Worker, Store, Rule Builder (`01`–`06`), `getAcademicPresets(locale)`, BYOK AI servisleri & `AiGuideRuleImporter`, `DocumentAuditView` (`01`–`06` `comparisonMetrics`), Audit/Viewer bileşenleri ve 4 sekmeli `getLegalDocuments(locale)` (**`Data Protection Notice (GDPR / KVKK)`**).
- [x] **Çift Dilli Test Paketi (`src/test/i18nAndLanguageDetection.spec.ts` — 11/11):** Dil algılama, dosya adı biçimlendirme, `UI_TRANSLATIONS` özyinelemeli anahtar eşliği, 6 kategorili TR/EN denetim eşliği (sıfır Türkçe sızıntı), Auto-Fixer EN çıktısı, AI öneri/hata, şablonlar ve yasal belgeler doğrulandı.

### 3. Yüksek Sayfalı Belge Kayıpsız Önizleme Performansı (`viewer`, `audit`, `rules`)
- [x] Sıfır `{ subtree: true }` `MutationObserver`, `onRootChange` + `O(1)` `patchHashTargetOnClick`, `documentHint` (`getDocumentMetadata` kaldırıldı), `warmup = true`, `requestIdleCallback`/`350 ms` idle arka plan ön-sayfalama, `1500 ms` `debouncedFixedBlob`, `[inert]` GPU koruması + `[data-formatiq-ready="true"]` `content-visibility: auto; contain: layout style paint;`, `React.lazy` `AcademicPresetsPanel` (**19/19** `viewerDomUtils` testi).

### 4. Tekil Düzeltme & Geri Alma, Font–Punto Eşleştirme, Şablonlar & BYOK AI (Korunan)
- [x] 59 atomik `FixTargetKey`, deklaratif yeniden yansıtma, filtre içi sabitleme, üst aksiyon çubuğu (**8/8** `perIssueFixAndUndo` testi).
- [x] `FontSizePairTracker`, `checkPairedFontAndSize`, `resolveTargetFontSizePair`, resmi `APA 7` / `IEEE` (`A4`/`US Letter`) / `MLA 9` şablonları (**12/12** `academicPresetsAndFontPairs` testi).
- [x] BYOK AI (`Gemini`/`OpenAI`, `sessionStorage` varsayılan / `localStorage` opt-in, çoklu format okuyucu, anti-halüsinasyon alıntı doğrulaması — **20/20** `aiRuleExtractor` testi).

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (üst bar yerleşimi, `LanguageToggle` menüsü, canlı TR ↔ EN geçişi, `Data Protection Notice (GDPR / KVKK)`, yüksek sayfalı önizleme, tekil `Fix`/`Undo`, şablonlar, BYOK AI ve pinch-zoom).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
