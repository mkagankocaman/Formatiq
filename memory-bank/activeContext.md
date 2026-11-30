# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* Kullanıcı geri bildirimleri doğrultusunda arayüz sadeleştirmesi, PDF/Markdown özelliklerinin kaldırılması, masaüstünde daraltılabilir / mobilde tam ekran kural paneli yapısı, `@extend-ai/react-docx` (MIT, Rust/WASM) açık kaynaklı Word önizleyici entegrasyonu ve paragraf bazlı hassas OpenXML algılama + tam kapsamlı onarım motoru tamamlandı.
* Tüm tip denetimi (`tsc --noEmit`), 16 birim testi (`npm test`) ve Vite üretim derlemesi (`npm run build`) 0 hata ile doğrulandı.

---

## Son Değişiklikler ve Geliştirmeler (Recent Changes)

### 1. Arayüz Sadeleştirmesi & Masaüstü/Mobil Studio Düzeni
- **Aşağı Kaydırılınca Görünür Footer (`App.tsx`, `Footer.tsx`, `DocumentAuditView.tsx`):** `DocumentAuditView` içindeki fazladan kaydırma kaldırıldı; sağ panel içeriğine minimum tam ekran yüksekliği (`min-h-[calc(100dvh-3.5rem)] sm:min-h-[calc(100dvh-4rem)]`) verilerek Footer barının yalnızca sağ panel aşağı kaydırıldığında görünmesi sağlandı.
- **Tekil Kural Durumu (`Navbar.tsx`):** Üst bardaki tekrar eden `"Kural Girilmedi"` göstergesi kaldırıldı; bu bilgi yalnızca `RuleBuilderPanel` başlığında tek sefer yer alıyor.
- **İkon Odaklı Üst Bar (`Navbar.tsx`, `ThemeToggle.tsx`):** Gizlilik butonu metinsiz yalnızca `<Shield />` ikonuna dönüştürüldü; `ThemeToggle` üzerindeki `Açık / Koyu / Oto` metinleri kaldırılarak büyük sol ikon + sağda sadece açılır menü oku bırakıldı.
- **Daraltılabilir Masaüstü / Tam Ekran Mobil Kural Paneli (`App.tsx`, `RuleBuilderPanel.tsx`, `useDocumentStore.ts`):**
  - Masaüstünde sol kural paneli başlığındaki `PanelLeftClose` butonuyla tamamen küçültülebilir; küçültüldüğünde sol üst kenarda açma butonu (`PanelLeftOpen`) belirir.
  - Mobilde sağ/sol ayrımı olmadan ekranı %100 kaplayan tam sayfa kural görünümü ve en altta sabit **"Kuralları Uygula ve Belgeye Dön"** butonu eklendi.

### 2. PDF & Markdown Raporlama Özelliklerinin Kaldırılması
- `src/core/exporter/` dizini (`pdfReportExporter.ts`, `markdownReportExporter.ts`), `AuditService` içindeki dışa aktarma metotları, `DocumentAuditView` butonları ve `jspdf` / `jspdf-autotable` bağımlılıkları kod tabanından tamamen kaldırıldı.

### 3. `@extend-ai/react-docx` Açık Kaynak Önizleyici & Sekme Yalınlaştırması
- Eski özel `docx-preview` sarmalayıcısı (`src/features/viewer/components/`) ve yapay `Sayfa Simülatörü` sekmesi (`src/features/simulator/`) tamamen silindi.
- MIT lisanslı Rust/WASM tabanlı `@extend-ai/react-docx` (`useDocxEditor`, `DocxEditorViewer`, `setWasmSource`) entegre edildi; `vite.config.ts` içinde ES Worker ve `optimizeDeps.exclude` yapılandırıldı.
- Çalışma alanı 3 net sekmeye (`Denetim Raporu`, `Değerler & Ölçümler`, `Belge Önizleme (.docx)`) indirgendi ve `Değerler & Ölçümler` tablosu kural girilmemişken bile belgenin tüm algılanan özelliklerini gösterecek şekilde genişletildi.

### 4. Hassas OpenXML Algılama ve Tam Kapsamlı AutoFixer
- **Ortak Sınıflandırıcı (`src/core/parser/headingClassifier.ts`):** Parser ve AutoFixer artık birebir aynı başlık tespiti (`detectHeadingLevel`), görünür run toplama (`<w:del>` hariç tutma), korumalı run kontrolü ve Türkçe bağlaç duyarlı `classifyHeadingCase` mantığını paylaşıyor.
- **Paragraf/Run Bazlı Tutarlılık (`openXmlParser.ts`, `typographyChecker.ts`):** Çoğunluk doğru olsa dahi araya kopyala-yapıştırla karışan farklı font, punto, satır aralığı, girinti veya hizalamaya sahip gövde paragrafları `typographyConsistency` ile yakalanıyor ve örnek metinle raporlanıyor.
- **Dipnot & Kural Derleyici Düzeltmeleri (`ruleCompiler.ts`, `HeadingRules.tsx`, `NumberingRules.tsx`, `VisualsRules.tsx`):** Dipnot kuralları `visualsEnabled` bağımsız derleniyor; 3 durumlu kurallar açık `<select>` kontrollerine dönüştürüldü ve `HeadingRules`/`VisualsRules` içindeki italik/boşluk/sayfa sonu/başlık puntosu/blok alıntı alanları tam bağlandı.
- **Tam Kapsamlı AutoFixer (`docxAutoFixer.ts`, `xmlHelpers.ts`):** Karışık font temizliği, Türkçe `toTurkishTitleCase`, cilt payı (`w:gutter`), normal stil girintisi, hücre bazlı tablo dikey kenarlık temizliği (`w:tcBorders`) ve sayfa numaralandırma XML onarımı (`w:pgNumType`, `w:titlePg`, `header_formatiq.xml`/`footer_formatiq.xml`, `rels`, `[Content_Types].xml`) eklendi.

---

## Aktif Kararlar ve İlkeler
1. **Tam Doğrulama (Round-Trip Verification):** AutoFixer sonrası üretilen `.docx` belgesi tekrar `parseDocxFile` + `runDocumentAuditEngine` ile denetlendiğinde 0 kritik ve 0 uyarı vermelidir.
2. **Ekran Alanı Verimliliği:** Sağ çalışma alanı ilk açılışta gereksiz bar ve alt boşluklardan arındırılır; ikincil bilgiler yalnızca kaydırma veya talep üzerine açılır.
