# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; `@extend/docx-viewer` açık kaynaklı önizleyici kabuğu, koyu modda beyaz kağıt kilidi, keep-alive sekme kalıcılığı, akıcı kenar çubuğu animasyonu, sadeleştirilmiş nötr `zinc` masaüstü aracı tasarımı ve OpenXML algılama + tam kapsamlı AutoFixer motoruyla %100 çalışır ve üretime hazır durumdadır.

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Doğrulama
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`).
- [x] `npm test`: **16/16 birim testi %100 başarılı** (`0` hata, tam döngü round-trip doğrulaması dahil).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: Vite üretim derlemesi (`@extend-ai/react-docx` WASM & ES Worker chunk'ları dahil) **0 hata**.

### 2. Kullanıcı Arayüzü & Studio Düzeni
- [x] Nötr `zinc` (`#FAFAFA`/`#09090B`) masaüstü aracı tasarımı; mor gradyanlar, `AutoFixBanner` pazarlama kartı, emojiler ve yapay büyük kart yığınları temizlendi.
- [x] Belge üst araç çubuğu (`DocumentAuditView`) ile dosya bilgisi, otomatik düzeltme ve indirme tek kompakt satırda birleştirildi; denetim maddeleri ince ayırıcı çizgili satırlara dönüştürüldü.
- [x] Masaüstünde sol kenara akıcı genişlik geçişiyle (`Zero-Reflow` `width` + `translateX`) küçültülüp açılabilen `RuleBuilderPanel`; sağ çalışma alanı eşzamanlı genişleyip daralır.
- [x] Mobilde sağ/sol ayrımı olmadan %100 tam ekran açılan akıcı kural tanımlama sayfası.
- [x] Sağ çalışma alanında kaydırınca açılan kompakt `Footer`, ikon-only Gizlilik (`Shield`), yazısız tema seçici ve tekil kural göstergesi.

### 3. Açık Kaynak Belge Önizleme (`@extend/docx-viewer` & Keep-Alive)
- [x] `@extend/docx-viewer` (`src/components/extend/docx-viewer.tsx`) UI kabuğu: açılır/kapanır sayfa küçük önizleme çekmecesi (`useDocxPageThumbnails`), sayfalama (`useDocxPagination`), yakınlaştırma, tam ekran ve indirme.
- [x] Koyu modda beyaz A4 kağıt kilidi (`initialDocumentTheme: 'light'`, `pageBackgroundColor="#ffffff"`): paragraf gölgelendirmelerinin koyu gri kutucuklara dönüşmesi engellendi.
- [x] Keep-Alive sekme kalıcılığı (`hasOpenedPreview` + `isActive` kaydırma konumu koruma): sekmeler arası geçişte önizleme sıfırdan yüklenmez.
- [x] Orijinal, Düzeltilmiş ve Yan Yana (Split-Screen) karşılaştırma modları.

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
