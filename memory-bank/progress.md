# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; mobil odaklı (mobile-first) arayüzü, hazır `react-docxodus-viewer` önizleyicisi, `React.lazy` ile hafifletilmiş ana paketi (~454 kB / gzip ~129 kB), keep-alive sekme kalıcılığı ve OpenXML algılama + tam kapsamlı AutoFixer motoruyla derlenmiş ve doğrulanmıştır.

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Doğrulama
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`).
- [x] `npm test`: **16/16 birim testi %100 başarılı** (`0` hata, tam döngü round-trip doğrulaması dahil).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: `copy:docxodus` (Docxodus 17.0.0, 45 doğrulanmış varlık) + Vite üretim derlemesi **0 hata**; başlangıç JS paketi `index` `454.62 kB` (`gzip: 129.53 kB`), `DocxDocumentViewer` lazy chunk `431.34 kB` (`gzip: 125.96 kB`).

### 2. Mobil Odaklı Kullanıcı Arayüzü & Studio Düzeni
- [x] Nötr `zinc` (`#FAFAFA`/`#09090B`) tasarım dili; `touch-action: manipulation` ve `env(safe-area-inset-bottom)` güvenli alan desteği.
- [x] Mükerrer `"Kurallar"` butonları temizlendi: mobilde yalnızca üst bardaki `h-10` `"Kurallar"` butonu bulunur.
- [x] Tüm kural formları (`PageSetupRules`, `TypographyRules`, `HeadingRules`, `NumberingRules`, `VisualsRules`, `WordLimitRules`, `SwitchToggle`) `h-11` (`44px`) yükseklik ve `16px` (`text-base`) girdi fontuyla mobilde yakınlaştırma olmadan kullanıma hazır.
- [x] Belge kartında mobilde tam genişlikli `h-11` ana aksiyon butonu, eşit 3 sütunlu `grid-cols-3` sekme çubuğu (`AuditTabsNav`), taşmasız hata satırları (`AuditIssueCard`) ve kaydırılabilir ölçüm tablosu (`MetricsComparison`).
- [x] Masaüstünde sol kenara akıcı genişlik geçişiyle küçültülüp açılabilen panel + kaydırınca açılan kompakt `Footer`.

### 3. Açık Kaynak Hazır Önizleme (`react-docxodus-viewer/viewer` & Lazy Keep-Alive)
- [x] Özel yazılmış önizleyici kabuğu (`src/components/extend/docx-viewer.tsx`) ve `@extend-ai/react-docx` tamamen kaldırıldı.
- [x] Hazır `react-docxodus-viewer/viewer` (`<DocumentViewer />`, `<DocxodusProvider />`) yerleşik araç çubuğu, `[data-page-number]` sayfalama ve `fitMode="page-width"` entegre edildi.
- [x] `React.lazy()` tembel yükleme + keep-alive montaj (`hasOpenedPreview` + `.rdv-pages` kaydırma konumu koruma) ve koyu modda beyaz A4 kâğıt uyumu (`color-scheme: light`).
- [x] Orijinal, Düzeltilmiş ve mobilde alt alta / masaüstünde yan yana (`Karşılaştır`) önizleme modları.

### 4. Çekirdek Algılama ve Otomatik Düzeltme Motoru
- [x] Ortak başlık/run/kısaltma sınıflandırıcı (`headingClassifier.ts`), silinmiş değişikliklerin (`<w:del>`) elenmesi.
- [x] Paragraf ve run bazlı tutarlılık denetimi (`typographyConsistency`): karışık font/punto/satır aralığı/girinti/hizalama tespiti ve raporlaması.
- [x] Doğru sayfa numarası tespiti (`word/_rels/document.xml.rels`, `PAGE` alan kodu, sekme durakları, `style` ve `hasNumberOnFirstPage`).
- [x] Tam kapsamlı `docxAutoFixer.ts`: marj + cilt payı (`gutter`), karışık font temizliği, Türkçe `Title Case` + `BÜYÜK HARF`, başlık boşlukları/sayfa sonu, hücre bazlı tablo kenarlık onarımı, dipnot, blok alıntı girintisi ve sayfa numaralandırma XML onarımı.
- [x] Kapak sayfası dokunulmazlığı (`protectFirstPage`) ve kısa/ortalanmış imza-tarih satırlarının korunması.

---

## Gelecek İyileştirmeler (Roadmap)
- [ ] Kural profillerini JSON olarak dışa/içe aktarma (Preset Export/Import).
- [ ] Hazır standart şablonlar (APA 7, IEEE, MLA vb.) için tek tıkla kural doldurma opsiyonu.
