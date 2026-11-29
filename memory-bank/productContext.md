# Product Context: Formatiq

## Neden Formatiq Var? (Problem Tanımı)
Kelime işlemcilerde (özellikle Microsoft Word) belge biçimlendirmek zaman alıcı ve hataya açıktır:
- **Manuel Kontrol Zorluğu:** Kenar boşluklarının, yazı tipi boyutlarının, başlık formatlarının ve tablo sınırlarının onlarca veya yüzlerce sayfa boyunca tutarlı olduğunu elle denetlemek saatler sürer.
- **Biçim İhlalleri:** Dergiler, kurumlar ve üniversiteler kendilerine has biçimlendirme kuralları uygular. İhlal edilen en ufak bir marj veya punto farkı belgenin reddedilmesine yol açar.
- **Otomatik Düzeltme İhtiyacı:** Kullanıcılar sadece hataları görmek değil, metin kaybı yaşamadan tek bir tıkla kurallarla eşitlenmiş bir Word belgesi elde etmek isterler.

## Formatiq Bu Problemleri Nasıl Çözer?
Formatiq, Word biçim denetleme ve düzeltme sürecini profesyonel bir canlı studio deneyimine dönüştürür:
1. **Esnek Kural Tanımlama (RuleBuilderPanel):**
   - Kullanıcı dilediği kuralları (Kağıt Boyutu, Marjlar, Yazı Tipi, Punto, Satır Aralığı, Paragraf Boşlukları, H1-H4 Başlık Formatları, Sayfa Numaralandırma, Tablo Sınırları, Kelime Limitleri) sol panelden kolayca belirler.
   - Boş bırakılan alanlar "Belgede ne varsa dokunma ve denetleme" mantığıyla çalışır.
2. **Tek Oturumlu Hafıza Devamlılığı (Auto-Recall):**
   - Kurallar kullanıcının yerel tarayıcı belleğine (`localStorage`) otomatik kaydedilir; sekmeyi kapatsa dahi sonraki gelişinde kuralları hazır bekler.
3. **Anında Reaktif Denetim (<1ms):**
   - Yüklenen belge bir kez Web Worker üzerinde ayrıştırıldıktan sonra, kullanıcının kural formunda yaptığı her değişiklik bellek içi AST üzerinde anında (<1ms) yeniden değerlendirilir.
4. **Kayıpsız ve Akıllı Otomatik Düzeltme (Auto-Fixer):**
   - Belgenin OpenXML yapısını kurallarla eşitlerken kapak sayfasını (`protectFirstPage`) ve tarih/imza gibi kısa ve özel hizalanmış satırları akıllıca korur.
5. **Yan Yana (Split-Screen) Canlı Önizleme:**
   - Orijinal ve düzeltilmiş `.docx` belgelerini doğrudan tarayıcı içinde sayfa sayfa inceler ve yan yana karşılaştırır.
6. **%100 Yerel Güvenlik:**
   - Hiçbir veri veya belge sunucuya yüklenmez, sıfır gizlilik riski taşır.

## Kullanıcı Deneyimi (UX) Prensipleri
- **Canlı Studio Düzeni:** Sol sütunda kurallar, sağ sütunda çalışma alanı; anlık geri bildirim.
- **Akıllı Koruma:** Kapak sayfaları ve kısa satırlar bozulmaz.
- **Basit ve Temiz Başlangıç:** Form boş olarak başlar, kullanıcı kendi belgesini ve kurallarını özgürce tanımlar.
- **Modern Görsellik:** Açık/koyu tema, yumuşak geçişler ve responsive mobil çekmece desteği.
