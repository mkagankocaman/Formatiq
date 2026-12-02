# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; **"Mürekkep Laciverti & Sıcak Arduvaz"** tasarım sistemi, çok aşamalı Türkçe yükleme/önizleme yaşam döngüsü (`idle` → `reading` → `analyzing`), tek satır mobil araç çubuğuna ve serbest sayfa girişine sahip yeniden tasarlanmış `PaginatedDocument` önizleyicisi, 60fps odak noktalı zoom (`useSmoothZoom`), View Transitions tam ekran geçişi, kayıpsız OpenXML onarım motoru, `05` modülünde 29 alanlık tam uyum ve **34/34** birim testiyle doğrulanmıştır. *(Not: Canlı tarayıcı görsel doğrulaması kullanıcının `npm run dev` ile manuel kontrolünü beklemektedir.)*

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Üretim Derlemesi
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`), doğruluk testleri (`accuracyImprovements.spec.ts`), viewer DOM/sayfa girişi/kaydırma testleri (`viewerDomUtils.spec.ts`: **5/5**) ve kayıpsız motor/geçiş testleri (`engineAndPerfImprovements.spec.ts`).
- [x] `npm test`: **34/34 birim testi başarılı (7 paket)** (`0` başarısız, `0` atlanan, `1115.90ms`).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: `copy:docxodus` (Docxodus 17.0.0, `public/docxodus/` içinde 45 doğrulanmış varlık) + Vite üretim derlemesi `9.74s` sürede **0 hata** ile tamamlandı:
  - `index`: `420.79 kB` (gzip `117.52 kB`)
  - `index.css`: `66.09 kB` (gzip `11.52 kB`)
  - `DocxPreviewProvider`: `394.01 kB` (gzip `114.71 kB`)
  - `DocxDocumentViewer`: `25.54 kB` (gzip `8.57 kB`)

### 2. Mürekkep Laciverti & Sıcak Arduvaz Tasarım Sistemi, Yükleme Akışı & `01–06` Studio Arayüzü
- [x] **Tasarım Sistemi & Marka İkonu (17 dosya):** `public/favicon.svg`, `index.html`, `src/index.css` (`@theme` `--color-ink-*` tokenları, `#F7F8FA`/`#0C1017` yüzeyler, View Transitions CSS + `prefers-reduced-motion`, daima beyaz `.rdv-paginated-document`, eski `.rdv-toolbar-*` override'ları temizlendi), `Navbar.tsx` (mat `#1E3A5F` logo), `App.tsx`, `Footer.tsx`, `ThemeToggle.tsx`, `Button.tsx`, `LegalTabsNav.tsx`, `RuleBuilderPanel.tsx`, `SwitchToggle.tsx` ve 6 kural formu tamamen sıcak arduvaz/mürekkep paletine geçirildi (`0` kalan `zinc-*` veya `#1d4ed8` gradyan).
- [x] **Aşamalı Yükleme & Denetim Akışı (5 dosya):** `useDocumentStore.ts` içinde `uploadPhase: 'idle' | 'reading' | 'analyzing'` (`file.arrayBuffer()` + 1 rAF yield + `AuditService.parseDocx(buffer)`, `file.name` koruma, `finally`/`resetDocument` sıfırlama); `DocumentUploadArea.tsx` içinde `"Belge yükleniyor..."` → `"Belge işleniyor..."` aşamalı Türkçe geri bildirim ve yükleme sırasında tıklama/sürükle/input kilidi; `DocumentAuditView.tsx` içinde anında rAF önizleme ön-ısıtması ve otomatik düzeltmede `"Belge işleniyor..."` etiketi; `AuditTabsNav.tsx` ve `AuditIssuesList.tsx` palet uyumu.
- [x] `LegalModal.tsx` & `App.tsx`: `activeDocId` + `onSelectDocId` ile senkron kontrollü sekme yönetimi (1 karelik `KVKK` sıçraması giderildi).
- [x] Yalnızca `.docx` kabulü, `.doc`/bozuk dosyalarda `errorMessage` + kapatılabilir Türkçe uygulama içi uyarı banner'ı (`0` `alert()` çağrısı).
- [x] `AuditIssueCard.tsx`, `MetricsComparison.tsx` & `DocumentAuditView.tsx`: `01–06` kategori başlıkları, `MetricsComparison` altında `01–06` gruplu **29 kural alanı** ve tek turlu Worker `reparsed` verisiyle canlı `Orijinal` / `Düzeltilmiş` rapor ve ölçüm geçişi.

### 3. Formatiq `react-docxodus-viewer` Önizleyici, 60fps Zoom & Tam Ekran
- [x] `DocxPreviewProvider.tsx`: Tekil paylaşımlı WASM Worker (`HasSharedDocxodusProviderContext`) ve `warmDocxodusRuntime()` ön-ısıtması (`DocumentAuditView.tsx` içinde belge yüklenince anında `requestAnimationFrame` ile tetiklenir).
- [x] `DocxDocumentViewer.tsx` & `index.ts`: `useDocxodusRuntime` + `PaginatedDocument` + `DocxodusProvider` + `PaginationMode.Paginated` çekirdeği (`layoutToken` yok, senkron `File`/`Blob`/`ArrayBuffer` başlatma, eski istek iptali).
- [x] `ViewerToolbar.tsx`: Tek satır (`flex-nowrap`, `h-11`), 480px altında `≤ 286px` toplam genişlikle 320px–360px ekranlara taşmadan sığan mobil uyumlu araç çubuğu; serbest düzenlenebilir odak dışı senkron sayfa girişi (`""` temizlenebilir, `Enter`/`blur`/`Escape`, `16px` mobil font), zoom `−`/`%` (`Genişliğe Sığdır`)/`+`, tam ekran ve opsiyonel `#1E3A5F` indir butonu.
- [x] `useSmoothZoom.ts`: `%50`–`%250` göreceli zoom, 160ms rAF `easeOutCubic` interpolasyonu (`prefers-reduced-motion`'da anında), senkron `useLayoutEffect` odak noktalı kaydırma kilidi, `Ctrl/Cmd + Wheel` imleç odak zoom ve iki parmak mobil pinch-to-zoom.
- [x] `viewerDomUtils.ts`: Saf DOM/ShadowRoot yardımcıları (`findPageElement`, `parseAndClampPageInput`, `scrollToPageNumber`, `[inert]` atlama, yerel `scrollIntoView` olmadan `.rdv-pages` içi kaydırma).
- [x] Türkçe A4 iskelet yükleme ekranı (180ms fade-out, `"Önizleme motoru yükleniyor..."` → `"Belge işleniyor..."` + `~N sayfa` → `"Sayfa düzeni hazırlanıyor..."`, 0 İngilizce metin), zoom sırasında kilitli `%100` tek sayfa dış yüksekliği, örnek başına `formatiq-viewer-transition` View Transitions tam ekran (CSS fallback + ESC + orantılı scroll geri yükleme), `#` çapa scroll kilidi, keep-alive scroll geri yükleme ve her zaman beyaz A4 kâğıt (`color-scheme: light`).

### 4. Çekirdek OpenXML Algılama & Otomatik Düzeltme Motoru
- [x] `styleResolver.ts`: `getDirectChildElement` ile `<w:tblStylePr>`, `<w:pPrChange>` ve `<w:rPrChange>` izolasyonu + `styleId` çakışmasında paragraf stili önceliği.
- [x] `openXmlParser.ts`: Punto duyarlı `exact`/`atLeast` satır aralığı (`effectiveFontSizePt * 20`), ağırlıklandırılmış `isHeadingItalic`, ayrı `tableCaptionSizeCharCount`/`figureCaptionSizeCharCount`, tüm blok alıntılar üzerinden baskın değer agregasyonu ve ortak `hasPrecedingPageBreak`.
- [x] `numberingChecker.ts`, `visualsChecker.ts` & `typographyChecker.ts`: `hide_on_first_page: false` ilk sayfa görünürlük kontrolü, ayrı tablo/şekil başlık puntosu denetimi ve blok alıntıların (`lineSpacing` dahil) `'visuals'` kategorisine hizalanması.
- [x] `docxAutoFixer.ts`, `headerFooterHelpers.ts` & `xmlHelpers.ts`: Kapak sayfası dokunulmazlığı (`protectFirstPage`), kurum adı/görsel korumalı kayıpsız üst/altbilgi sayfa numaralandırma, güvenli bitişik başlık taşıma, ECMA-376 çocuk sırası (`RPR_SEQUENCE`/`TBLPR_SEQUENCE`), açık `w:val="0"` ile kalıtsal stil kapatma ve dipnot `w:id <= 0` ayırıcı koruması.

---

## Bekleyen / Gelecek Adımlar
- [ ] Kullanıcının `npm run dev` üzerinden canlı tarayıcı görsel/etkileşim doğrulaması (mobil 320px–360px araç çubuğu, zoom/pinch, View Transitions tam ekran, açık/koyu tema yüzeyleri).
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
