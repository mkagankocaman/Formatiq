# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* Projenin kurumsal hafıza ve ajan kurallarının sisteme entegrasyonu tamamlandı:
  - `.agents/rules/` altında kıdemli web geliştirici personası ve Memory Bank protokolü aktif edildi.
  - `memory-bank/` dizininde 6 temel çekirdek dosya oluşturularak projenin mevcut tüm mimarisi kayıt altına alındı.

## Son Geliştirmeler (Recent Changes)
1. **Çekirdek Denetim Motoru (Modular Auditor):**
   - Tipografi, sayfa kenar boşlukları, başlık hiyerarşisi, sayfa numaraları, tablolar/şekiller ve kaynakça denetleyicileri ayrıştırıldı.
   - Puanlama algoritması ciddiyet katsayılarına göre normalize edildi.
2. **OpenXML Otomatik Düzeltici (docxAutoFixer):**
   - Word dosyasının iç XML'ini açıp doğrudan doğru marj ve stil etiketlerini enjekte eden motor geliştirildi.
3. **Zengin Dışa Aktarma:**
   - PDF raporu (`jspdf-autotable`) ve düzeltilmiş `.docx` indirme özellikleri bağlandı.
4. **Çoklu Enstitü Desteği:**
   - İstanbul Üniversitesi, Ankara Üniversitesi, Marmara Üniversitesi, Gazi Üniversitesi ve Selçuk Üniversitesi Enstitü kuralları JSON formatında sisteme entegre edildi.
5. **Yapay Zeka Destekli Hibrit Analiz:**
   - Express backend üzerinde Google Gemini API entegrasyonu sağlandı.

## Aktif Kararlar ve Değerlendirmeler
* **İstemci Odaklı Güvenlik Yaklaşımı:** Tez metinleri ve dosyalar tarayıcıda bellekte (`ArrayBuffer` / `Blob`) işlenir; sunucuya yalnızca kullanıcının isteğiyle Gemini AI akademik kontrolü için metin parçaları iletilir.
* **OpenXML Düzeltme Stratejisi:** Belgeyi sıfırdan yeniden oluşturmak yerine (ki bu Word biçimlendirmesini, denklem ve grafiklerini bozabilir), orijinal `.docx` içindeki XML düğümleri cerrahi müdahale ile güncellenir.
* **Hafıza Devamlılığı Kuralı:** Ajanın her yeni görevde `memory-bank/` dosyalarını baştan okuması ve önemli değişikliklerin ardından hafızayı güncellemesi kuralı devreye alındı.

## Sıradaki Adımlar (Next Steps)
1. Daha fazla üniversitenin (İTÜ, ODTÜ, Boğaziçi, Ege vb.) tez yazım kılavuzlarının JSON kural kütüphanesine eklenmesi.
2. Çoklu bölüm (`w:sectPr`) içeren karmaşık belgelerde bölüm bazlı marj farklılıklarının (örn. yatay ek sayfalar) otomatik düzelticisi tarafından daha hassas yönetilmesi.
3. Otomatik test kapsamının (OpenXML parsing & unit tests) artırılması.
