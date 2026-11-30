# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* `@extend/docx-viewer` açık kaynak önizleyici kabuğu entegrasyonu, koyu modda beyaz A4 kağıt kilidi (gri kutucuk hatasının giderilmesi), keep-alive sekme kalıcılığı, masaüstü kural paneli akıcı genişlik animasyonu ve tüm uygulamanın sade/insani nötr `zinc` masaüstü aracı tasarımına dönüştürülmesi tamamlandı.
* Tüm tip denetimi (`tsc --noEmit`), 16 birim testi (`npm test`) ve Vite üretim derlemesi (`npm run build`) 0 hata ile doğrulandı.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Koyu Mod Belge Önizleme Düzeltmesi & `@extend/docx-viewer`
- **Beyaz Kağıt Kilidi (`src/components/extend/docx-viewer.tsx`):** Ana arayüz koyu moddayken `.docx` içeriğini koyu temaya çeviren ayar kaldırıldı (`initialDocumentTheme: 'light'`, `editor.setDocumentTheme('light')`, `pageBackgroundColor="#ffffff"`). Böylece Word belgelerindeki paragraf gölgelendirmelerinin (`w:shd`) koyu gri kutucuklar olarak görünmesi tamamen önlendi.
- **Extend UI Açık Kaynak Kabuğu (`DocxViewer`, `DocxDocumentViewer.tsx`):** Özel yazılmış araç çubuğu yerine `@extend/docx-viewer` mimarisiyle `useDocxPageThumbnails` (sol sayfa küçük önizleme çekmecesi), `useDocxPagination`, zoom (`Sığdır` / `%`), tam ekran ve `.docx` indirme akışları entegre edildi.

### 2. Keep-Alive Önizleme Sekmesi Kalıcılığı (`DocumentAuditView.tsx`)
- `hasOpenedPreview` durumu ile `Belge Önizleme` sekmesi bir kez açıldıktan sonra bileşenler DOM ve WASM belleğinde tutuluyor (`block` / `hidden`). `Denetim Raporu` veya `Değerler & Ölçümler` sekmelerine geçilip tekrar önizlemeye dönüldüğünde belge sıfırdan yüklenmiyor ve `isActive` + `savedScrollTopRef` ile kaydırma konumu korunuyor.

### 3. Akıcı Sol Panel Animasyonu & Sade/İnsani Tasarım Sistemi
- **Akıcı Genişlik Animasyonu (`App.tsx`):** Masaüstünde sol `Kurallar` paneli kapatılıp açılırken `transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]` ile hem sol panel hem sağ `<main>` çalışma alanı eşzamanlı akıcı şekilde küçülüp büyüyor; iç panel sabit genişlikte (`w-80 lg:w-[21.5rem]`) `translateX` ve `opacity` ile hareket ettiği için metin kırılması (reflow) oluşmuyor.
- **Nötr `zinc` Masaüstü Tasarımı:** Yapay mor/indigo gradyanlar, `AutoFixBanner.tsx` pazarlama kartı, abartılı yuvarlak köşeler (`rounded-2xl`/`3xl`) ve yaylı buton animasyonları kaldırıldı; `#FAFAFA` / `#09090B` zemin, ince `1px` `zinc` sınır çizgileri, `6-8px` köşeler, yüksek kontrastlı mürekkep butonlar (`zinc-900`/`zinc-100`), kompakt üst doküman araç çubuğu ve sade genişletilebilir satır tabanlı denetim raporu uygulandı.

### 4. Hassas OpenXML Algılama ve Tam Kapsamlı AutoFixer
- **Ortak Sınıflandırıcı (`src/core/parser/headingClassifier.ts`), Paragraf/Run Tutarlılığı (`openXmlParser.ts`, `typographyChecker.ts`) ve Tam Kapsamlı `docxAutoFixer.ts`:** Tüm kurallar ve onarımlar 16/16 test ile korundu.

---

## Aktif Kararlar ve İlkeler
1. **Tam Doğrulama (Round-Trip Verification):** AutoFixer sonrası üretilen `.docx` belgesi tekrar `parseDocxFile` + `runDocumentAuditEngine` ile denetlendiğinde 0 kritik ve 0 uyarı vermelidir.
2. **Kağıt Doğruluğu:** Word önizleme kağıdı arayüz temasından bağımsız olarak daima beyaz A4 (`#ffffff`) kalmalıdır.
3. **Ekran Alanı & İnsani Sadelik:** Kompakt araç çubukları, düşük gürültülü nötr `zinc` renkler ve gereksiz banner/animasyonlardan arındırılmış profesyonel masaüstü yazılım hissi korunur.
