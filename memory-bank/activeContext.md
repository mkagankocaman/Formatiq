# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* Tamamen mobil odaklı (mobile-first) boyut/konumlandırma dönüşümü, mükerrer `"Kurallar"` butonlarının temizlenmesi, elle yazılmış önizleme kabuğunun silinip hazır **`react-docxodus-viewer`** (`<DocumentViewer />`, `react-docxodus-viewer/viewer`) paketine geçilmesi ve `React.lazy` ile ana JS paketinin ~454 kB (`gzip: ~129 kB`) seviyesine hafifletilmesi tamamlandı.
* `npm run lint` (`tsc --noEmit`), `npm test` (16/16 test) ve `npm run build` (`vite build`) 0 hata ile doğrulandı; canlı tarayıcı görsel testi kullanıcıya bırakıldı.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Hazır `react-docxodus-viewer` Entegrasyonu & Sayfalama Düzeltmesi
- **Özel Kabuğun Silinmesi:** `@extend-ai/react-docx` bağımlılığı ve elle yazılmış 415 satırlık `src/components/extend/docx-viewer.tsx` kabuğu tamamen kaldırıldı.
- **Hazır Bileşen (`src/features/viewer/DocxDocumentViewer.tsx`):** `react-docxodus-viewer/viewer` paketinden `<DocumentViewer />` ve `<DocxodusProvider />` doğrudan bağlandı. Sayfa ileri/geri ve sayfa numarasına atlama işlemleri artık kütüphanenin kendi yerleşik `[data-page-number]` motoruyla çalışıyor; indirme aksiyonu `toolbarActions` aracılığıyla yerleşik araç çubuğuna eklendi.
- **Tembel Yükleme & Statik WASM:** `DocxDocumentViewer`, `DocumentAuditView.tsx` içinde `React.lazy()` + `<Suspense>` ile ayrıldı (`DocxDocumentViewer` chunk'ı: `431.34 kB` / `gzip: 125.96 kB`, yalnızca **Önizleme** açıldığında yüklenir). `package.json` `predev`/`prebuild` betikleriyle `rdv-copy-runtime public/docxodus` çalıştırılıyor ve `public/docxodus/` `.gitignore` içine alındı.
- **Keep-Alive + Beyaz Kağıt:** `hasOpenedPreview` ve `.rdv-pages` kaydırma pozisyonu koruma mantığı korundu; `src/index.css` içinde `.formatiq-docxodus-host` ile araç çubuğu `zinc` açık/koyu temaya uyarlanırken kâğıt yüzeyi `color-scheme: light` ile sabitlendi.

### 2. %100 Mobil Odaklı (Mobile-First) Arayüz & Ergonomi
- **Tekil Kurallar Butonu & Üst Bar (`Navbar.tsx`, `ThemeToggle.tsx`):** Üst bar `h-14`, mobil `"Kurallar"` butonu `h-10`, Gizlilik ikonu `w-10 h-10`, Tema seçici `h-10` ve açılır menü satırları `min-h-11` yapıldı. Belge kartı ve boş kural durumundaki mükerrer `"Kurallar"` butonları kaldırıldı.
- **Mobil Kural Formları (`RuleBuilderPanel.tsx`, `SwitchToggle.tsx`, tüm kural formları):** Tüm `<input>` ve `<select>` elemanları **`h-11 px-3 text-base`** (`44px` yükseklik, `16px` font — iOS otomatik yakınlaştırma engeli) boyutuna çekildi; sıkışan 3 sütunlu sayı ızgaraları `grid-cols-2 sm:grid-cols-3` oldu; `SwitchToggle` büyütüldü (`h-6 w-11`); mobil alt barda `env(safe-area-inset-bottom)` destekli `h-11` `"Belgeye Dön"` butonu eklendi.
- **Mobil Çalışma Alanı (`DocumentAuditView.tsx`, `AuditTabsNav.tsx`, `AuditIssuesList.tsx`, `AuditIssueCard.tsx`, `MetricsComparison.tsx`, `DocumentUploadArea.tsx`):** `AuditTabsNav` ekran genişliğini kaplayan 3 eşit sütuna (`grid-cols-3`, `h-11`) çevrildi; belge kartında ana aksiyon tam genişlikli (`w-full h-11`) hale getirildi; hata rozetleri mobilde alta kırılacak (`flex-wrap break-all`) şekilde düzenlendi; `Ölçümler` yatay kaydırılabilir tablo olarak korundu ve `Karşılaştır` modu mobilde alt alta iki önizleyici (`grid-cols-1 lg:grid-cols-2`) olarak ayarlandı.

### 3. Çekirdek OpenXML Algılama ve Tam Kapsamlı AutoFixer
- Ortak başlık/run sınıflandırıcı (`headingClassifier.ts`), paragraf tutarlılığı (`openXmlParser.ts`, `typographyChecker.ts`) ve `docxAutoFixer.ts` 16/16 testle korundu.

---

## Aktif Kararlar ve İlkeler
1. **Tam Doğrulama (Round-Trip Verification):** AutoFixer sonrası üretilen `.docx` belgesi tekrar `parseDocxFile` + `runDocumentAuditEngine` ile denetlendiğinde 0 kritik ve 0 uyarı vermelidir.
2. **Önce Mobil & Hafiflik:** Dokunma hedefleri minimum `40–44px`, form fontları `16px` tutulur; ağır önizleyici bağımlılıkları `React.lazy` ile ana paketten ayrı tutulur.
3. **Kağıt Doğruluğu:** Word önizleme kâğıdı arayüz temasından bağımsız olarak daima beyaz A4 kalır.
