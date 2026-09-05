# Progress: Formatiq

## Mevcut Durum (Current Status)
Formatiq, temel işlevleri çalışan, yüksek lisans ve doktora tezleri için istemci taraflı OpenXML ayrıştırması, denetimi, otomatik düzeltmesi ve raporlamasını başarıyla gerçekleştirebilen stabil bir aşamadadır.

---

## Ne Çalışıyor? (What Works)

### 1. Dosya Yükleme ve Ayrıştırma (Parser)
- [x] `.docx` dosyalarını tarayıcıda JSZip ile açma ve OpenXML AST oluşturma.
- [x] Paragraf stilleri, yazı tipleri, boyutları ve satır aralıklarını doğru tespit etme.
- [x] Sayfa marjları (`w:pgMar`) ve birim dönüşümleri (twip -> mm/cm).
- [x] Başlık hiyerarşisi (1., 2., 3., 4. seviyeler) ve büyük/küçük harf tespiti.
- [x] Tablo, şekil, dipnot ve kaynakça bloklarının ayrıştırılması.

### 2. Kural Denetleyicileri (Auditor Engine)
- [x] Kenar boşluğu denetleyicisi (`marginChecker.ts`).
- [x] Tipografi denetleyicisi (`typographyChecker.ts`).
- [x] Başlık hiyerarşisi denetleyicisi (`headingChecker.ts`).
- [x] Sayfa numaralandırma düzeni denetleyicisi (`numberingChecker.ts`).
- [x] Görsel ve tablo formatı denetleyicisi (`visualsChecker.ts`).
- [x] Kaynakça formatı denetleyicisi (`bibliographyChecker.ts`).
- [x] Ciddiyet dereceli sağlık skoru hesaplayıcı (`scoreCalculator.ts`).

### 3. Otomatik Düzeltme (Auto-Fixer)
- [x] Belgenin iç XML yapısını bozmadan stilleri ve marjları enstitü standartlarına uyarlayan `docxAutoFixer.ts`.
- [x] Düzeltilmiş `.docx` dosyasının istemcide üretilmesi ve tek tıkla indirilebilmesi.

### 4. Raporlama ve Dışa Aktarma
- [x] jsPDF ve autoTable ile profesyonel PDF denetim raporu çıktısı.
- [x] Markdown formatında rapor oluşturma.
- [x] Enstitüye özel boş şablon DOCX üretimi (`docxSampleExporter.ts`).

### 5. Kullanıcı Arayüzü ve Deneyimi
- [x] Modern, koyu/açık mod uyumlu arayüz (Tailwind CSS v4 + Motion).
- [x] Enstitü kılavuz kütüphanesi ve detaylı kural görüntüleme.
- [x] Örnek tezler simülasyonu.
- [x] KVKK, gizlilik ve kullanım koşulları yasal modal pencereleri.
- [x] Denetim sonuçlarını e-posta ile gönderme arayüzü.

### 6. Ajan ve Hafıza Altyapısı
- [x] `.agents/rules/` altında kıdemli web geliştirici ve hafıza bankası kuralları devrede.
- [x] `memory-bank/` dizini 6 temel çekirdek belgeyle tam uyumlu kuruldu.

---

## Yapılacaklar (What's Left to Build)
- [ ] Yeni enstitü kurallarının (İTÜ, ODTÜ, Boğaziçi, Hacettepe vb.) kural kütüphanesine eklenmesi.
- [ ] OCR ve PDF formatındaki tezlerin de doğrudan taranabilmesi için PDF ayrıştırıcı motorunun güçlendirilmesi.
- [ ] Formatiq kural editörü: Kullanıcıların veya enstitü temsilcilerinin kendi tez kurallarını UI üzerinden JSON'a dönüştürüp sisteme yükleyebilmesi.
- [ ] Birim ve entegrasyon testlerinin (`vitest` vb.) kurulması.

---

## Bilinen Hususlar ve Notlar (Known Issues)
- **Çoklu Bölüm Marjları:** Birden fazla `w:sectPr` içeren tezlerde (örneğin yalnızca tek bir tablonun olduğu sayfa yatay düzenlenmişse) tekil marj düzeltmesi bu bölümleri homojenleştirebilir. Bölüm bazlı koruma mekanizması geliştirilebilir.
- **Eski Word (.doc) Dosyaları:** Sistem OpenXML (.docx) standardına dayalıdır; eski binary `.doc` formatı desteklenmemektedir (kullanıcıya docx'e dönüştürme önerilmektedir).
