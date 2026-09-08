# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq, temel işlevleri eksiksiz çalışan; yüksek lisans ve doktora tezleri için istemci taraflı OpenXML ayrıştırması, Web Worker tabanlı arka plan işleme, modüler denetim, tek tıkla otomatik onarım (auto-fix), sayfa simülatörü, belge önizleme ve topluluk katkı sistemini başarıyla gerçekleştiren stabil bir aşamadadır.

---

## Ne Çalışıyor? (What Works)

### 1. Dosya Yükleme ve Ayrıştırma (Parser Katmanı)
- [x] `.docx` dosyalarını tarayıcıda JSZip ve fflate ile açma ve OpenXML AST oluşturma.
- [x] Web Worker (`docx.worker.ts`) ve Comlink ile sıfır kopya `ArrayBuffer` transferiyle arayüzü dondurmadan işleme.
- [x] Worker desteklenmeyen ortamlarda ana iş parçacığına otomatik şeffaf geri dönüş (fallback).
- [x] Paragraf stilleri, yazı tipleri, boyutları ve satır aralıklarını doğru tespit etme.
- [x] Sayfa marjları (`w:pgMar`) ve birim dönüşümleri (twip -> mm/cm).
- [x] Başlık hiyerarşisi (1., 2., 3., 4. seviyeler), büyük/küçük harf tespiti ve paragraf öncesi/sonrası boşluklar (`spaceBeforePt`/`spaceAfterPt`).
- [x] Tablo, şekil, dipnot ve gerçek kaynakça bloklarının (asılı girinti, satır aralığı, hizalama) ayrıştırılması.

### 2. Kural Denetleyicileri (Auditor Engine)
- [x] Kenar boşluğu denetleyicisi (`marginChecker.ts`, sol/sağ/üst/alt, üstbilgi/altbilgi ve cilt payı/gutter denetimi).
- [x] Tipografi denetleyicisi (`typographyChecker.ts`).
- [x] Başlık hiyerarşisi denetleyicisi (`headingChecker.ts`).
- [x] Sayfa numaralandırma düzeni denetleyicisi (`numberingChecker.ts`).
- [x] İçerik ve özet limitleri denetleyicisi (`contentChecker.ts`).
- [x] Görsel ve tablo formatı denetleyicisi (`visualsChecker.ts`, min/max punto aralık denetimleri dahil).
- [x] Kaynakça formatı denetleyicisi (`bibliographyChecker.ts`, gerçek asılı girinti ve satır aralığı kıyaslaması).
- [x] Kılavuz seçilmediğinde analizi kilitleyip doğrudan kılavuz seçme ekranına yönlendirme koruması.
- [x] Ciddiyet dereceli sağlık skoru hesaplayıcı (`scoreCalculator.ts`).

### 3. Otomatik Düzeltme (Auto-Fixer)
- [x] Belgenin iç XML yapısını bozmadan stilleri ve marjları enstitü standartlarına uyarlayan `docxAutoFixer.ts`.
- [x] Web Worker üzerinde sıfır donma ile yeni `.docx` dosyasının üretilmesi ve tek tıkla indirilebilmesi.

### 4. Raporlama ve Dışa Aktarma
- [x] jsPDF ve AutoTable ile profesyonel PDF denetim raporu çıktısı.
- [x] Markdown formatında detaylı rapor oluşturma.
- [x] Enstitüye özel boş şablon DOCX üretimi (`docxSampleExporter.ts`).

### 5. Kullanıcı Arayüzü, Görselleştirme ve Deneyim
- [x] Modern, koyu/açık/sistem tema desteği (Tailwind CSS v4 + Motion + View Transitions API).
- [x] Canlı sayfa kenar boşlukları ve kağıt simülatörü (`PageLayoutSimulator`, `SimulatedPaper`).
- [x] Word belgesini tarayıcıda önizleyen ve orijinal/düzeltilmiş sürümleri karşılaştıran `DocxDocumentViewer`.
- [x] Yüksek boyutlu belgeler için dosya boyutu uyarıları (15MB/30MB eşikleri), aşamalı progressive DOM transferi ve A4 skeleton loader.
- [x] `IntersectionObserver` tabanlı sayfa navigasyonu (`[◀] [Sayfa X / Y] [▶]`), doğrudan sayfaya atlama ve sayfa takibi.
- [x] Kapsamlı klavye kısayolları (`Ctrl +/-/0`, `Home/End`, `PageUp/Down`, `F11`) ve evrensel pinch-to-zoom.
- [x] Orijinal ve düzeltilmiş tez belgeleri için opsiyonel çift panelli Yan Yana Karşılaştırma (Split View) modu.
- [x] Enstitü kılavuz kütüphanesi ve teknik şartname kartları (`InstituteGuideLibrary`).
- [x] Hazır örnek tezler simülasyonu (`SampleThesesView`).
- [x] KVKK, gizlilik ve kullanım koşulları yasal modal pencereleri (`LegalModal`).
- [x] Topluluk katkı sistemi ile yeni üniversite kılavuzu önerme (`CommunityContributionModal`).

### 6. Arka Uç ve Dağıtım
- [x] Express sunucusu (`server/`) ile dev/prod çift çalışma desteği.
- [x] Vercel Serverless (`api/`) fonksiyonları entegrasyonu.
- [x] Google Gemini API entegrasyonu (`@google/genai`).
- [x] Deterministik yerel yedek analiz servisi (`fallbackAuditService.ts`).
- [x] Nodemailer ile e-posta gönderim servisi (`mailService.ts`).

### 7. Ajan ve Hafıza Altyapısı
- [x] `.agents/rules/` altında kıdemli web geliştirici ve hafıza bankası kuralları devrede.
- [x] `memory-bank/` dizini 6 temel çekirdek belgeyle güncel kod tabanına %100 uyumlu hale getirildi.

---

## Yapılacaklar (What's Left to Build)
- [ ] `ThesisAuditView.tsx` (35KB) dev bileşeninin mantıksal alt modüllere ayrıştırılması.
- [ ] `useThesisStore.ts` (85+ state alanı) Zustand deposunun alt dilimlere (slices) bölünmesi.
- [ ] URL tabanlı yönlendirme (routing / deep-linking) desteği.
- [ ] `package.json` içindeki proje adının `react-example` yerine `formatiq` olarak güncellenmesi.
- [ ] Yeni enstitü kurallarının (İTÜ, ODTÜ, Boğaziçi, Hacettepe, Ege vb.) kural kütüphanesine eklenmesi.
- [ ] Birim ve entegrasyon testlerinin (`vitest` vb.) kurulması.

---

## Bilinen Hususlar ve Notlar (Known Issues)
- **`package.json` İsimlendirmesi:** Proje adı şablondan kalan `react-example` görünmektedir; paket bağımlılıklarını etkilemez ancak düzeltilmesi önerilir.
- **Rota Çakışması:** `/api/community/contribute` ve `/api/contributions/submit` aynı denetleyiciyi (`handleContributionSubmit`) çağırmaktadır; geriye dönük uyumluluk için korunmuştur.
- **Çoklu Bölüm Marjları:** Birden fazla `w:sectPr` içeren tezlerde (örneğin yalnızca tek bir tablonun olduğu sayfa yatay düzenlenmişse) tekil marj düzeltmesi bu bölümleri homojenleştirebilir. Bölüm bazlı koruma mekanizması geliştirilebilir.
- **Eski Word (.doc) Dosyaları:** Sistem OpenXML (.docx) standardına dayalıdır; eski binary `.doc` formatı desteklenmemektedir (kullanıcıya docx'e dönüştürme önerilmektedir).
