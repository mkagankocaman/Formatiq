# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **Yüksek Sayfalı Belgelerde Kayıpsız Önizleme Performans Optimizasyonu (`viewerDomUtils.ts`, `DocxPreviewProvider.tsx`, `DocxDocumentViewer.tsx`, `DocumentAuditView.tsx`, `RuleBuilderPanel.tsx`):**
  * **`O(N²)` `MutationObserver` Reflow Fırtınasının Kaldırılması & `O(1)` Tembel Bağlantı Yaması (`DocxDocumentViewer.tsx`, `viewerDomUtils.ts`):**
    * Sayfalama boyunca her 8 ms'lik dilimde çalışan `{ childList: true, subtree: true }` `shadowObserver`, `rootObserver`, toplu `patchScrollTargets()` ve 4 yakalama dinleyicisi tamamen kaldırıldı.
    * `<MemoizedPaginatedDocument>` `onRootChange` geri çağrısıyla `.rdv-document-body` üzerine tek bir `O(1)` capture-phase `click` dinleyicisi ve `patchHashTargetOnClick` yardımcısı bağlandı (normal tıklamalarda `0` DOM sorgusu; `a[href^="#"]` tıklamasında tekil `[id]`/`[name]` hedefini `CSS.escape` + `[inert]` koruması + `WeakSet` ile yamalar).
  * **Mükerrer `getDocumentMetadata` WASM Ayrıştırmasının Kaldırılması (`viewerDomUtils.ts`, `DocxDocumentViewer.tsx`, `DocumentAuditView.tsx`):**
    * `runtime.getDocumentMetadata` çağrısı tamamen kaldırılarak `runtime.convertToHtml` (`PaginationMode.Paginated`, `paginationScale: 1`, `renderFootnotesAndEndnotes: true`, `renderHeadersAndFooters: true`, `stampAnchors: false`) tekil WASM Worker görevi haline getirildi.
    * `resolveHintPageDimensionsPt` (`A4`/`Letter`/`Legal`/`A5`/`B5` + `landscape`) ve `estimatePageCountFromWords` yardımcıları ile `DocumentAuditView.tsx` içinden memoize `documentHint` geçirildi.
  * **Arka Plan WASM Ön-Isıtma, Idle Ön-Sayfalama & Hızlı Düzeltme Koruması (`DocxPreviewProvider.tsx`, `DocumentAuditView.tsx`):**
    * `DocxPreviewProvider` varsayılanı `warmup = true` yapıldı.
    * `DocumentAuditView.tsx` içinde `isPreviewMounted` (`Önizleme` sekmesinde anında; aksi halde `!store.isUploading` sonrası `requestIdleCallback(..., { timeout: 1200 })` / `350 ms` `setTimeout` yedeği) ve arka planda `1500 ms` `debouncedFixedBlob` (hızlı tekil `Düzelt`/`Geri Al` koruması, aktif sekmede anında senkron) eklendi.
    * Pasif önizleme kapsayıcısı ve `Orijinal`/`Düzeltilmiş` yuvalarında `display: none` (`hidden`) ve `visibility: hidden` (`invisible`) yerine `h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none` + `aria-hidden` kullanıldı; `ViewerToolbar` pasifken `disabled={!isPaginatedReady || !isActive}` ile kilitlendi.
  * **`[inert]` GPU VRAM Koruması, Sayfalama Sonrası `content-visibility: auto` & `< 500 kB` Paket Bölmesi (`viewerDomUtils.ts`, `DocxDocumentViewer.tsx`, `RuleBuilderPanel.tsx`):**
    * `ensureShadowZoomLayoutStyle` içindeki `will-change: auto !important` kuralı `[inert]` sayfalama aşamasını da kapsayacak şekilde genişletildi (sınırlı rAF enjeksiyonuyla ilk gölge kökü oluşumunda uygulanır).
    * `content-visibility: auto; contain: layout style paint;` kuralı yalnızca `onPaginationComplete` içinde `markPaginatedDocumentReady(..., true)` ile damgalanan `.rdv-document-body[data-formatiq-ready="true"]` arkasına kilitlendi.
    * `RuleBuilderPanel.tsx` içinde `AcademicPresetsPanel` `React.lazy` + `<Suspense>` ile ayrıldı (`detectMatchingAcademicPreset` gösterge noktası için doğrudan kaldı).
* **Doğrulama Sonuçları:**
  * `npm run lint` (`tsc --noEmit`): **0 hata** (exit 0)
  * `npm test` (`node --import tsx --test src/test/*.spec.ts`): **100/100** başarılı (`22` paket, `0` başarısız, `0` atlanan, `565.06ms`; `viewerDomUtils.spec.ts`: **19/19**, `perIssueFixAndUndo.spec.ts`: **8/8**, `academicPresetsAndFontPairs.spec.ts`: **12/12**, `aiRuleExtractor.spec.ts`: **20/20**)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, **0 chunk uyarısı**, `3.31s` (`2194` modül; Docxodus 17.0.0 — 45 doğrulanmış varlık; `dist/index.html`: `3.22 kB`, `index`: **`497.12 kB`** / gzip `137.07 kB` `< 500 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `motion`: `96.82 kB` / gzip `32.34 kB`, `xmlParserShim`: `86.27 kB` / gzip `31.34 kB`, `AiGuideRuleImporter`: `56.53 kB` / gzip `18.33 kB`, `docxAutoFixer`: `41.72 kB` / gzip `13.75 kB`, `DocxDocumentViewer`: `38.72 kB` / gzip `12.96 kB`, `AcademicPresetsPanel`: `4.39 kB` / gzip `1.56 kB`, `index.css`: `72.09 kB` / gzip `12.25 kB`, `DocxDocumentViewer.css`: `36.87 kB` / gzip `7.98 kB`)
* Canlı tarayıcı görsel/etkileşim doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Yüksek Sayfalı Belge Kayıpsız Önizleme Performansı (`src/features/viewer/`, `src/features/audit/`, `src/features/rules/`, `src/test/`)
- **`src/features/viewer/viewerDomUtils.ts`:** `PAGINATED_READY_ATTR`, `PageDimensionsPt`, `resolveHintPageDimensionsPt`, `estimatePageCountFromWords`, `markPaginatedDocumentReady` ve `O(1)` `patchHashTargetOnClick` eklendi; `ensureShadowZoomLayoutStyle` içinde `will-change: auto !important` `[inert]` sayfalama aşamasına genişletildi ve `content-visibility: auto; contain: layout style paint;` yalnızca `[data-formatiq-ready="true"]` üzerine kilitlendi.
- **`src/features/viewer/DocxPreviewProvider.tsx` & `DocxDocumentViewer.tsx`:** `warmup = true` varsayılanı, `DocumentPreviewHint` (`documentHint`), `runtime.getDocumentMetadata` kaldırması, sıfır `{ subtree: true }` `MutationObserver`, `onRootChange` capture-phase `patchHashTargetOnClick`, tek geçişli `handlePaginationComplete` (`markPaginatedDocumentReady` + `applyGeometricPageScale` + `page1` `ResizeObserver` + `measureSinglePageHeight`) ve `ViewerToolbar` `disabled={!isPaginatedReady || !isActive}` eklendi.
- **`src/features/audit/DocumentAuditView.tsx` & `src/features/rules/RuleBuilderPanel.tsx`:** `requestIdleCallback` (`timeout: 1200`) / `350 ms` yedeği ile arka plan `isPreviewMounted`, `1500 ms` `debouncedFixedBlob`, sıfır-yükseklikli saydam kap (`h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none`, asla `hidden`/`invisible` değil), `<DocxPreviewProvider warmup>`, memoize `documentHint` ve `React.lazy` `AcademicPresetsPanel` eklendi.
- **`src/test/viewerDomUtils.spec.ts` (+5 test, 19/19):** `[inert]` `will-change` + `[data-formatiq-ready="true"]` paint sanallaştırma, `markPaginatedDocumentReady`, `patchHashTargetOnClick` (`0` sorgu erken çıkış, `[id]`/`[name]`/URL-encoded/özel karakter/bozuk kodlama/`[inert]`/`WeakSet`/`CSS.escape`), `resolveHintPageDimensionsPt` ve `estimatePageCountFromWords` kapsandı.

### 2. Önceki Kilometre Taşı: Tekil Sorun Düzeltme ve Bağımsız Geri Alma (`src/core/autofixer/`, `src/store/`, `src/features/audit/`)
- **`issueFixMapper.ts`, `docxAutoFixer.ts`, `useDocumentStore.ts`, `AuditIssueCard.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`, `perIssueFixAndUndo.spec.ts` (8/8):** 59 atomik `FixTargetKey`, XML izolasyon korumaları, orijinal kaynaktan deklaratif yeniden yansıtma, filtre içi sabitleme ve üst aksiyon çubuğu tamamlandı.

---

## Aktif Kararlar ve İlkeler
1. **Deklaratif Yeniden Yansıtma (Zero Memory Bloat):** `Undo Stack` ile bellek içi çoklu `.docx` `Blob` kopyaları biriktirmek yerine her zaman en fazla 1 `docxSource` + 1 `fixedDocxBlob` tutulur; `appliedFixKeys` değişiklikleri el değmemiş `docxSource` üzerine `buildScopedRulesForFixKeys` ile yeniden yansıtılır.
2. **Varsayılan Kapalı Akordeonlar & Tek-Çift Tutarlılığı:** `RuleBuilderPanel` tüm 8 kategoriyi (`presets`, `aiGuide`, `01`–`06`) başlangıçta kapalı (`false`) açar; eşleşik `fontSizePairs` ve eski `allowedFonts`/`fontSizePt` alanları geriye dönük uyumlu kalır.
3. **Sıfır Gömülü Sır & `< 500 kB` Ana Paket:** Kod tabanında ve `dist/` çıktısında gömülü API anahtarı bulunmaz; doğrudan `issueFixMapper` ithalatı ve `React.lazy` (`AcademicPresetsPanel`, `AiGuideRuleImporter`, `DocxPreviewProvider`, `DocxDocumentViewer`) / dinamik `import()` kod bölmesiyle `dist/assets/index-*.js` **`497.12 kB`** (`< 500 kB`, 0 Vite uyarısı) seviyesinde tutulur.
4. **Kayıpsız Arka Plan Ön-Sayfalama İlkeleri:** Docxodus `ResizeObserver` (`width > 0`) ve `normalizeVisiblePageFragments` (`visibility !== 'hidden'`) gereksinimleri nedeniyle pasif önizleme kaplarında asla `display: none` (`hidden`) veya `visibility: hidden` (`invisible`) kullanılmaz; `content-visibility: auto; contain: layout style paint;` kesinlikle `onPaginationComplete` sonrası `[data-formatiq-ready="true"]` ile etkinleştirilir.
5. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı yüksek sayfalı önizleme, tekil düzeltme/geri alma, filtre sabitleme, şablon, BYOK ve pinch-zoom kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
