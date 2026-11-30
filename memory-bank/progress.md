# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq Studio; sadeleştirilmiş kullanıcı arayüzü, daraltılabilir masaüstü / tam ekran mobil kural paneli, `@extend-ai/react-docx` açık kaynaklı Rust/WASM önizleyici entegrasyonu ve paragraf düzeyinde hassas OpenXML algılama + tam kapsamlı AutoFixer motoruyla %100 çalışır ve üretime hazır durumdadır.

---

## Ne Çalışıyor? (What Works)

### 1. Test Altyapısı ve Doğrulama
- [x] In-memory DOCX fixture üretimi (`src/test/docxTestUtils.ts`).
- [x] `npm test`: **16/16 birim testi %100 başarılı** (`0` hata, tam döngü round-trip doğrulaması dahil).
- [x] `npm run lint`: `tsc --noEmit` ile **0 hata**.
- [x] `npm run build`: Vite üretim derlemesi (`@extend-ai/react-docx` WASM & ES Worker chunk'ları dahil) **0 hata**.

### 2. Kullanıcı Arayüzü & Studio Düzeni
- [x] Sağ çalışma alanında kaydırınca açılan kompakt `Footer` (ilk ekranda yer kaplamaz).
- [x] Üst `Navbar` sadeleştirmesi: tekrarlayan `"Kural Girilmedi"` kaldırıldı, Gizlilik yalnızca ikon (`Shield`), Tema seçici yazısız büyük ikon + sağ açılır menü oku (`ChevronDown`).
- [x] Masaüstünde sol kenara tamamen küçültülüp geri açılabilen `RuleBuilderPanel`.
- [x] Mobilde sağ/sol ayrımı olmadan %100 tam ekran açılan kural tanımlama sayfası.
- [x] PDF ve Markdown dışa aktarma kodları ile yapay Sayfa Simülatörü tamamen temizlendi.

### 3. Açık Kaynak Belge Önizleme (`@extend-ai/react-docx`)
- [x] Rust/WASM + Web Worker tabanlı `@extend-ai/react-docx` (`DocxEditorViewer`, `useDocxEditor`, `setWasmSource`) entegrasyonu.
- [x] Orijinal, Düzeltilmiş ve Yan Yana (Split-Screen) karşılaştırma modları, tema senkronizasyonu, yakınlaştırma ve tam ekran modu.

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
