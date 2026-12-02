# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* **"Mürekkep Laciverti & Sıcak Arduvaz"** kurumsal tasarım sistemi (`#1E3A5F` mat mürekkep laciverti, `#F7F8FA` / `#0C1017` sıcak arduvaz yüzeyleri, `@theme` `--color-ink-*` tokenları, mat mürekkep marka ikonu), **aşamalı Türkçe yükleme/önizleme yaşam döngüsü** (`uploadPhase: 'idle' | 'reading' | 'analyzing'`, anında rAF önizleme ön-ısıtması) ve **yeniden inşa edilen Formatiq önizleyici UX'i** (tek satır mobil `ViewerToolbar`, serbest düzenlenebilir sayfa girişi, 60fps odak noktalı `useSmoothZoom`, Türkçe A4 iskelet yükleme ekranı, `useDocxodusRuntime` + `PaginatedDocument` çekirdeği, View Transitions tam ekran geçişi) tamamlandı.
* Doğrulama sonuçları:
  * `npm run lint` (`tsc --noEmit`): **0 hata**
  * `npm test`: **38/38 test başarılı** (`7` paket, `0` başarısız, `0` atlanan; `viewerDomUtils.spec.ts` `9/9`)
  * `npm run build` (`copy:docxodus` + `vite build`): **0 hata**, `9.93s` (45 doğrulanmış Docxodus 17.0.0 runtime varlığı; `index`: `420.80 kB` / gzip `117.52 kB`, `index.css`: `64.60 kB` / gzip `11.28 kB`, `DocxPreviewProvider`: `394.01 kB` / gzip `114.71 kB`, `DocxDocumentViewer`: `32.02 kB` / gzip `10.55 kB`)
* Canlı tarayıcı (görsel/etkileşimli) UI doğrulaması için kullanıcının `npm run dev` ile manuel kontrolü beklenmektedir.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Mürekkep Laciverti & Sıcak Arduvaz Tasarım Sistemi (17 Dosya)
- **Mat Mürekkep Marka İkonu & Üst Bar (`public/favicon.svg`, `src/components/layout/Navbar.tsx`):** Eski `#1d4ed8` mavi gradyan kaldırılarak mat `#1E3A5F` (`public/favicon.svg` içinde `stroke-opacity="0.14"`; `Navbar.tsx` içinde `bg-[#1E3A5F] dark:bg-[#264A78] ring-1 ring-inset ring-white/15`) görünümüne geçildi; Navbar çerçevesi, mobil `Kurallar` aktif durumu/rozeti ve yasal modal tetikleyicisi güncellendi.
- **Tasarım Tokenları, Yüzeyler & View Transitions CSS (`index.html`, `src/index.css`):**
  - `index.html`: `theme-color` (`#f7f8fa` / `#0c1017`) ve mürekkep metin seçim sınıfları (`#1E3A5F` / `#284B7A`) uygulandı.
  - `src/index.css`: `@theme` `--color-ink-*` tokenları, `#F7F8FA`/`#141A23` ve `#0C1017`/`#E6ECF5` sayfa yüzeyleri, `prefers-reduced-motion` korumalı `.formatiq-viewer-transition` + `::view-transition-old/new(formatiq-viewer)` kuralları, `--rdv-background` (`#eceff4` / `#151b26`) ve daima beyaz `.rdv-paginated-document` kâğıt semantiği tanımlandı; eski `.rdv-toolbar-*` geçersiz kılmaları ve tüm `zinc-*` / `#fafafa` / `#09090b` kalıntıları temizlendi.
- **Uygulama Kabuğu & Kural Formları (`src/App.tsx`, `Footer.tsx`, `ThemeToggle.tsx`, `Button.tsx`, `LegalTabsNav.tsx`, `RuleBuilderPanel.tsx`, `SwitchToggle.tsx`, `PageSetupRules.tsx`, `TypographyRules.tsx`, `HeadingRules.tsx`, `NumberingRules.tsx`, `VisualsRules.tsx`, `WordLimitRules.tsx`):** Tüm yüzeyler, kenarlıklar, aktif sekme/bölüm göstergeleri (`#1E3A5F`/`#7BA3D6`), anahtar geçişleri (`#1E3A5F`/`#35639B` + beyaz düğme), yazı tipi hapları ve giriş odak kenarlıkları (`#1E3A5F`/`#6B93C6`) sıcak arduvaz/mürekkep paletine hizalandı.

### 2. Aşamalı Türkçe Yükleme & Denetim Akışı (5 Dosya)
- **Çok Aşamalı Yükleme Durumu (`src/store/useDocumentStore.ts`):** `UploadPhase` (`'idle' | 'reading' | 'analyzing'`) tipi ve `uploadPhase` durumu eklendi (varsayılan ve `resetDocument` / `finally` sıfırlaması `'idle'`). `handleFileUpload` sırasıyla `'reading'` aşamasına geçip `file.arrayBuffer()` okur, UI boyaması için bir `requestAnimationFrame` bekler, `'analyzing'` aşamasına geçip `AuditService.parseDocx(buffer)` çağrısını yapar (`file.name` bilgisi `fileDetails` içinde korunur); `migratePersistedRuleForm` ve `result.reparsed` akışı korundu.
- **Yükleme Alanı & Denetim Bileşenleri (`DocumentUploadArea.tsx`, `AuditTabsNav.tsx`, `AuditIssuesList.tsx`, `DocumentAuditView.tsx`):**
  - `DocumentUploadArea.tsx`: `uploadPhase` prop'u ile aşamaya özgü Türkçe başlık/alt metinler (`"Belge yükleniyor..."` → `"Belge işleniyor..."`) gösterilir; `isUploading` süresince tıklama, sürükle-bırak ve dosya girişi kilitlenir.
  - `AuditTabsNav.tsx` & `AuditIssuesList.tsx`: `#1E3A5F` / `#7BA3D6` aktif sekme ve filtre çipi, `#111620` koyu kart yüzeyi ve `#F3F5F8` / `#161D2B` başlık şeridi uygulandı.
  - `DocumentAuditView.tsx`: `uploadPhase={store.uploadPhase}` bağlandı; önizleme ön-ısıtması anında `requestAnimationFrame` ile tetiklenecek şekilde güncellendi; `PreviewLoadingFallback` arduvaz-mürekkep paletine uyarlandı ve otomatik düzeltme durum etiketi `"Belge işleniyor..."` yapıldı.

### 3. Formatiq Önizleyici UX, 60fps Odak Noktalı Zoom & View Transitions Tam Ekran (6 Dosya)
- **Saf DOM Yardımcıları & Testler (`src/features/viewer/viewerDomUtils.ts`, `src/test/viewerDomUtils.spec.ts`):** Sıfır React/CSS bağımlılıklı saf DOM yardımcıları korundu ve `findPageElement`, `parseAndClampPageInput`, `scrollToPageNumber` (`[inert]` atlayan iç içe `ShadowRoot` araması, sayfa 1 için `top: 0`, sayfa ≥ 2 için inset ofseti, yerel `scrollIntoView` yok) eklendi; `viewerDomUtils.spec.ts` `5/5` testle doğrulandı.
- **Tek Satır Mobil Araç Çubuğu (`src/features/viewer/ViewerToolbar.tsx`):** `flex-nowrap` + `h-11` tek satır tasarım; 480px altında kompakt ölçülerle (`≤ 286px` toplam genişlik, 3 basamaklı sayfa sayısı ve İndir butonu dahil) 320px–360px ekranlara taşmadan sığar. Serbest düzenlenebilir odak dışı senkron sayfa girişi (odaklanınca `select()`, `""` olarak temizlenebilir, `Enter`/`blur` ile onay, `Escape` ile iptal, `16px` mobil font), zoom `−`/`%` (`Genişliğe Sığdır`)/`+`, tam ekran ve opsiyonel `#1E3A5F` indir butonu içerir.
- **İki Aşamalı 60fps GPU Odak Noktalı Zoom (`src/features/viewer/useSmoothZoom.ts`, `src/features/viewer/viewerDomUtils.ts`, `src/features/viewer/DocxDocumentViewer.tsx`):** `%50`–`%250` göreceli zoom (`%100` = Sayfa Genişliğine Sığdır). Hareket fazında `<MemoizedPaginatedDocument scale>` sabit tutularak `.rdv-paginated-document` üzerinde sıfır layout reflow ile GPU `translate3d(...) scale(...)` (`computeZoomPreviewTransform`) uygulanır; tekerlek/pinch/animasyon oturduğunda tek seferlik kesin `committedZoomPercent` güncellemesi yapılır ve `useLayoutEffect` içinde GPU dönüşümü temizlendikten hemen sonra `[data-page-number]` sınır kutusuyla senkron odak kaydırma kilidi (`findAnchorPageElement` + `computePageAnchoredScrollTarget` + ShadowDOM `width: max-content; align-items: safe center`) uygulanır.
- **Özel `PaginatedDocument` Çekirdeği & Tam Ekran (`src/features/viewer/DocxDocumentViewer.tsx`, `src/features/viewer/index.ts`):** `useDocxodusRuntime` + `PaginatedDocument` + `DocxodusProvider` + `PaginationMode.Paginated` üzerine yeniden kuruldu (`layoutToken` yok, paylaşımlı provider korundu, senkron `File`/`Blob`/`ArrayBuffer` başlatma, eski istek iptali). 180ms fade-out Türkçe A4 yükleme iskeleti (`"Önizleme motoru yükleniyor..."` → `"Belge işleniyor..."` + `~N sayfa` → `"Sayfa düzeni hazırlanıyor..."`, 0 İngilizce metin), zoom boyunca kilitli `%100` tek sayfa dış yüksekliği, örnek başına `formatiq-viewer-transition` View Transitions tam ekran (CSS fallback + ESC + orantılı scroll geri yükleme), `#` çapa scroll kilidi ve keep-alive scroll geri yükleme eklendi.

### 4. Önceki Kilometre Taşı (Korunan Çekirdek Kazanımlar)
- Kayıpsız OpenXML onarım motoru (`headerFooterHelpers.ts`, `docxAutoFixer.ts`, `xmlHelpers.ts`, `headingClassifier.ts`), `05` modülünde toplam **29 kural/ölçüm alanı** ve geriye dönük `localStorage` geçişi (`migratePersistedRuleForm`), `jszip` temizliği, tembel main-thread fallback ve tek turlu Worker düzeltme+ayrıştırma akışı (`result.reparsed`) eksiksiz korunmuştur.

---

## Aktif Kararlar ve İlkeler
1. **Marka & Yüzey Tutarlılığı:** Tüm uygulama "Mürekkep Laciverti (`#1E3A5F` / `#284B7A` / `#7BA3D6`) & Sıcak Arduvaz (`#F7F8FA` / `#0C1017`)" paletini kullanır; eski `zinc-*` veya parlak mavi gradyan sınıfları kullanılmaz.
2. **Aşamalı Türkçe Geri Bildirim:** Dosya okuma (`'reading'`), ayrıştırma/onarma (`'analyzing'`) ve önizleme aşamaları 0 İngilizce metinle, kullanıcıyı net aşamalarla bilgilendirerek çalışır.
3. **Doğrudan `PaginatedDocument` Kontrolü & Tekil Worker:** Önizleyici doğrudan `useDocxodusRuntime` + `PaginatedDocument` + `ViewerToolbar` + `useSmoothZoom` kombinasyonuyla yönetilir; tüm önizleme slotları tek bir tembel `<DocxPreviewProvider>` Worker'ını paylaşır.
4. **Kağıt Doğruluğu:** Word önizleme kâğıdı (`.rdv-paginated-document`) arayüz temasından bağımsız olarak daima beyaz A4 kalır.
5. **Görsel Tarayıcı Doğrulaması:** Son canlı tarayıcı görsel/etkileşim kontrolü kullanıcının yerel `npm run dev` oturumuyla yapılacaktır.
