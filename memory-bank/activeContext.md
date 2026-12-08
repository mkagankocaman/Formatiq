# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Rapor Maddesi Bazlı Tekil Düzeltme ve Sıra Bağımsız Geri Alma (Per-Issue Fix & Out-of-Order Undo — `issueFixMapper.ts`, `docxAutoFixer.ts`, `useDocumentStore.ts`, `AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):**
  * **Kural Dilimi Eşleyici (`src/core/autofixer/issueFixMapper.ts` & `src/core/autofixer/index.ts`):**
    * Tüm 6 denetleyicideki otomatik onarılabilir sorunlar ve başarı kartları **59 atomik `FixTargetKey`** anahtarına (`margins`: 9, `typography`: 8, `headings` H1–H4: 32, `page_numbering`: 3, `visuals & block quotes`: 7) eşlendi (`getCanonicalSlotKeyForIssue`, `resolveFixTargetKeysForIssue`, `canAutoFixIssue`, `buildScopedRulesForFixKeys`, `collectAllFixableKeys`).
    * APA 7 gibi çoklu farklı puntolu `font_size_pairs` kurallarında izin dışı baskın fontlu (`Verdana 14 pt`) birleşik `font_family_error`/`font_family_ok` kartı `['body_font_family', 'body_font_size']` olarak çözümlenirken, yalnız `body_font_size` veya yalnız `body_font_family` seçimleri birbirini bozmadan sıkı biçimde yalıtılır.
    * `total_words_range_diff`, `heading_l1_missing_warn`, `heading_l2..4_info`, `table_caption_missing_warn`, `figure_caption_missing_warn`, `footnote_none_info`, `blockquote_none_info` ve yalnızca eksik başlık metninden kaynaklanan (`wrongAbove + wrongBelow === 0`) başlık konumu uyarıları otomatik düzeltilemez (`canAutoFixIssue === false`) olarak elenir.
  * **Auto-Fixer İzolasyon Korumaları (`src/core/autofixer/docxAutoFixer.ts`):**
    * `hasAnyBodyTypographyTarget` koruması aktif gövde tipografisi hedefi yokken gövde paragraflarında boş `<w:pPr>` oluşturmayı ve `bodyParagraphsFixedCount` artışını önler.
    * `hasActiveHeadingRuleFields` koruması `styles.xml` ve `document.xml` üzerinde tüm alanları `null` olan başlık düzeylerinde boş `<w:rPr>`/`<w:pPr>` oluşturmayı, `headingsFixedCount` artışını ve başlıkların gövde paragrafına düşmesini önler.
  * **Orijinal Kaynaktan Deklaratif Yeniden Yansıtma (`src/store/useDocumentStore.ts`):**
    * RAM-only `appliedFixKeys: FixTargetKey[]` ve `pendingFixTarget: string | null` alanları (`persist` dışında, `resetDocument`/`resetRuleForm`/`handleFileUpload` ile sıfırlanan), ardışık tıklamalar için monotonik `fixOperationSeq` yarış koruması ve `handleFixSingleIssue`, `handleUndoSingleIssue`, `handleUndoAllFixes` eylemleri eklendi.
    * Her tekil `Düzelt` / `Geri Al` işlemi el değmemiş orijinal `docxSource` üzerine `buildScopedRulesForFixKeys` ile yeniden yansıtılır (sıfır bellek şişmesi, %100 kayıpsız sıra bağımsız geri alma); son düzeltme geri alındığında **0 ms sıfır-Worker** anında sıfırlama yapılır. `handleAutoFix` tüm onarılabilir anahtarları `appliedFixKeys` içine kaydederek *"Kurallara Göre Düzelt"* sonrası bile her maddenin tek tek geri alınabilmesini sağlar.
  * **Rapor Kartı, Filtre Sabitleme ve Üst Aksiyon Çubuğu (`AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):**
    * `AuditIssueCard.tsx`: `IssueCardFixAction` prop'u ile `#1E3A5F` **`Düzelt`** (`Wrench`/`Loader2`) ve zümrüt **`Düzeltildi`** rozeti + çerçeveli **`Geri Al`** (`RotateCcw`/`Loader2`) butonları eklendi; `e.stopPropagation()` ile akordeon açma/kapama tıklamasından yalıtıldı.
    * `AuditIssuesList.tsx`: `issueActions` ve `pinnedOriginalSeverities` desteği ile `Kritik`, `Uyarı` ve `Manuel` filtrelerinde düzeltilen kartlar kaybolmadan bulunduğu satırda **`Düzeltildi`** + **`Geri Al`** olarak sabit tutulur.
    * `DocumentAuditView.tsx`: `originalAuditReport`, `issueActions`, `pinnedOriginalSeverities` ve `remainingFixableCount` doğrudan `issueFixMapper` üzerinden hesaplanır (`docxAutoFixer` ana pakete çekilmez); üst aksiyon çubuğu kısmi düzeltmelerde **`Kalanları Düzelt (N)`** / **`Yeniden Düzelt`** ve **`Tümünü Geri Al`** kontrollerini sunar.
* **Doğrulama Sonuçları:**
  * `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0)
  * `npm test` (`node --import tsx --test src/test/*.spec.ts`): **95/95** başarılı (`22` paket, `0` başarısız, `0` atlanan, `664.09ms`; yeni `perIssueFixAndUndo.spec.ts`: **8/8**, `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.75s` (`2194` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; `dist/index.html`: `3.22 kB`, `index`: `499.39 kB` / gzip `137.39 kB` `< 500 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `motion`: `96.82 kB` / gzip `32.34 kB`, `xmlParserShim`: `86.27 kB` / gzip `31.34 kB`, `AiGuideRuleImporter`: `56.53 kB` / gzip `18.33 kB`, `docxAutoFixer`: `41.72 kB` / gzip `13.75 kB`, `DocxDocumentViewer`: `36.50 kB` / gzip `12.18 kB`, `index.css`: `72.04 kB` / gzip `12.24 kB`)
* Canlı tarayıcı görsel/etkileşim doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Tekil Sorun Düzeltme ve Bağımsız Geri Alma Çekirdeği (`src/core/autofixer/`, `src/store/`)
- **`src/core/autofixer/issueFixMapper.ts` (YENİ) & `index.ts`:** 59 atomik `FixTargetKey`, `getCanonicalSlotKeyForIssue`, `resolveFixTargetKeysForIssue`, `canAutoFixIssue`, `buildScopedRulesForFixKeys` ve `collectAllFixableKeys` eklendi.
- **`src/core/autofixer/docxAutoFixer.ts`:** `hasAnyBodyTypographyTarget` ve `hasActiveHeadingRuleFields` izolasyon korumaları eklenerek kapsam dışı XML mutasyonu ve yanıltıcı `appliedFixes` kayıtları engellendi.
- **`src/store/useDocumentStore.ts`:** RAM-only `appliedFixKeys` / `pendingFixTarget`, `fixOperationSeq`, `handleFixSingleIssue`, `handleUndoSingleIssue` (son anahtarda 0 ms sıfır-Worker sıfırlama), `handleUndoAllFixes` ve `collectAllFixableKeys` destekli `handleAutoFix` eklendi.

### 2. Rapor Kartı, Filtre Sabitleme & Üst Çubuk (`src/features/audit/`)
- **`AuditIssueCard.tsx`:** `IssueCardFixAction`, `#1E3A5F` `Düzelt` ve zümrüt `Düzeltildi` + `Geri Al` kontrolleri (`e.stopPropagation()` korumalı) eklendi.
- **`AuditIssuesList.tsx`:** `critical`/`warning`/`info` sekmelerinde düzeltilen kartları yerinde tutan `pinnedOriginalSeverities` filtre sabitlemesi eklendi.
- **`DocumentAuditView.tsx`:** `originalAuditReport`, `issueActions`, `pinnedOriginalSeverities`, `remainingFixableCount` ve kısmi düzeltme üst çubuğu (`Kalanları Düzelt (N)` / `Yeniden Düzelt` / `Tümünü Geri Al`) eklendi.

### 3. Regresyon Testleri (`src/test/`)
- **`src/test/perIssueFixAndUndo.spec.ts` (YENİ, 8/8, 6 paket):** Çoklu ihlal `margin_left_error` izolasyonu, yalnız font ailesi izolasyonu, sıra bağımsız geri alma (`#1` geri alınıp `#2`/`#3` korunması), Fix All sonrası tekil `heading_l1_alignment` geri alma, otomatik düzeltilemeyen maddeler / boş küme koruması, APA 7 eşleşik font–punto tekil düzeltme/geri alma ve `useDocumentStore` tam entegrasyon testleri eklendi.

---

## Aktif Kararlar ve İlkeler
1. **Deklaratif Yeniden Yansıtma (Zero Memory Bloat):** `Undo Stack` ile bellek içi çoklu `.docx` `Blob` kopyaları biriktirmek yerine her zaman en fazla 1 `docxSource` + 1 `fixedDocxBlob` tutulur; `appliedFixKeys` değişiklikleri el değmemiş `docxSource` üzerine `buildScopedRulesForFixKeys` ile yeniden yansıtılır.
2. **Varsayılan Kapalı Akordeonlar & Tek-Çift Tutarlılığı:** `RuleBuilderPanel` tüm 8 kategoriyi (`presets`, `aiGuide`, `01`–`06`) başlangıçta kapalı (`false`) açar; eşleşik `fontSizePairs` ve eski `allowedFonts`/`fontSizePt` alanları geriye dönük uyumlu kalır.
3. **Sıfır Gömülü Sır & `< 500 kB` Ana Paket:** Kod tabanında ve `dist/` çıktısında gömülü API anahtarı bulunmaz; doğrudan `issueFixMapper` ithalatı ve `React.lazy` / dinamik `import()` kod bölmesiyle `dist/assets/index-*.js` `499.39 kB` (`< 500 kB`, 0 Vite uyarısı) seviyesinde tutulur.
4. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı tekil düzeltme/geri alma, filtre sabitleme, şablon, BYOK ve pinch-zoom kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
