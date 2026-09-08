# Active Context: Formatiq

## Mevcut Odak (Current Focus)
* Projenin kurumsal hafızası (`memory-bank/`), gerçek ve güncel kod tabanındaki tüm mimari katmanlarla (Web Worker, Vercel Serverless, Topluluk Katkısı, Görsel Simülatör, Tema Yönetimi) tam senkronize hale getirildi.
* `.agents/rules/` altında kıdemli web geliştirici personası ve Memory Bank protokolü aktif; `AGENTS.md` kuralı uyarınca `.agents/` dizini dokunulmaz koruma altındadır.

## Son Geliştirmeler (Recent Changes)
1. **Web Worker ve Eşzamanlı Olmayan İşleme:**
   - Ağır `.docx` ayrıştırma ve XML auto-fix işlemleri `docx.worker.ts` üzerinde Comlink RPC ve sıfır kopya `ArrayBuffer` transferiyle arka plana taşındı.
   - Web Worker desteklenmeyen ortamlarda ana iş parçacığına otomatik geri dönüş (graceful fallback) mekanizması kuruldu.
2. **Topluluk Katkı Ekosistemi (Community Contributions):**
   - Eksik üniversite/enstitü yazım kılavuzlarını kullanıcıların sisteme önerebilmesi için `CommunityContributionModal`, `ContributionFormView` ve `mailService.ts` (Nodemailer) devreye alındı.
3. **Kılavuzsuz Analiz Koruması & Yönlendirme:**
   - Kılavuz seçilmediğinde varsayılan kurallara düşme hatası giderildi; kılavuz seçilmeden herhangi bir analiz gösterilmesi engellendi ve kullanıcı doğrudan kılavuz seçme ekranına yönlendirildi.
4. **Gerçek Kaynakça & Başlık Ayrıştırma:**
   - Kaynakça bölümü gerçek XML paragraflarından taranarak asılı girinti (`w:hanging`), satır aralığı ve hizalama verileri AST'ye dahil edildi; `bibliographyChecker` gerçek değerlerle denetime geçirildi.
   - Başlıkların `spaceBeforePt` ve `spaceAfterPt` değerleri AST'ye dahil edildi.
5. **Gutter (Cilt Payı) ve Tablo Font Boyutu Aralık Denetimleri:**
   - `marginChecker.ts`'e cilt payı (gutter) kural denetimi eklendi.
   - `visualsChecker.ts`'e tablo font boyutu için min/max aralık denetimi eklendi.
6. **AutoFixer & Store Güçlendirmesi:**
   - AutoFixer'da kaynakçadan sonra gelen L1/L2/L3 başlıklarında (Ekler, Özgeçmiş vb.) kaynakça bayrağının (`isInBibliographySection`) sıfırlanması sağlandı.
   - Store'da URL string kaynaklarının AutoFix öncesi Blob'a dönüştürülmesi sağlandı.
7. **Çift Dağıtım Mimarisi (Dual Deployment):**
   - Vercel Serverless (`/api/*`) ve bağımsız Express sunucusu (`server/*`) mimarisi kuruldu.
8. **Görsel Simülatör ve Belge Önizleme:**
   - Canlı sayfa marjı simülasyonu (`PageLayoutSimulator`) ve `docx-preview` kütüphanesiyle orijinal/düzeltilmiş çift sürüm doküman önizleme entegre edildi.
9. **İçerik Denetleyici (`contentChecker.ts`):**
   - Tez kelime sınırları, Türkçe/İngilizce özet kelime sayıları ve anahtar kelime limitleri denetim motoruna dahil edildi.
10. **Tema Altyapısı (`ThemeContext.tsx`):**
   - Light/Dark/System tema desteği; modern tarayıcılarda `document.startViewTransition` ile akıcı geçiş animasyonu ve `localStorage` kalıcılığı sağlandı.
11. **Gelişmiş Belge Önizleme & Yüksek Boyut Mimarisi (`DocxDocumentViewer`):**
   - **Büyük Belge Boyut Uyarıları:** 15MB üzeri sarı, 30MB üzeri kırmızı uyarı kartları; unstarted ve toolbar'da dinamik MB badge'i.
   - **Progressive Aşamalı Yükleme:** Detached DOM ile render sonrası ilk 5 sayfa anında live DOM'a aktarılır, kalan sayfalar `requestIdleCallback`/`setTimeout` ile batch halinde aktarılır; GPU ve layout thrashing önlenir.
   - **Sayfa Gezintisi (Navigation):** `IntersectionObserver` ile gerçek zamanlı aktif sayfa tespiti, `[◀] [Sayfa X / Y] [▶]` ok butonları ve tıklanabilir input ile doğrudan sayfaya atlama (`scrollToPage`).
   - **Kapsamlı Klavye & Dokunmatik Kısayollar:** `Ctrl + / Ctrl -` zoom, `Ctrl + 0` reset, `Home/End/PageUp/PageDown` sayfa atlama, `F11` in-app tam ekran; her iki modda da aktif evrensel pinch-to-zoom ve Ctrl+Wheel zoom.
   - **Split View (Yan Yana Karşılaştırma):** Orijinal ve otomatik onarılmış Word belgelerini büyük ekranlarda yan yana eşzamanlı inceleyebilme modu (`previewMode: 'single' | 'split'`).
   - **Erişilebilirlik ve Bellek Optimizasyonu:** ARIA toolbar/sayfa etiketleri, `AbortController` iptal mekanizması ve CSS `contain: layout paint` güçlendirmesi.

## Aktif Kararlar ve Değerlendirmeler
* **İstemci Odaklı Güvenlik & Performans Yaklaşımı:** Tez metinleri tarayıcı belleğinde işlenir; sunucuya yalnızca kullanıcının isteğiyle Gemini AI akademik kontrolü için metin parçaları iletilir.
* **OpenXML Düzeltme Stratejisi:** Belgeyi sıfırdan yeniden oluşturmak yerine (ki bu Word biçimlendirmesini, denklem ve grafiklerini bozabilir), orijinal `.docx` içindeki XML düğümleri cerrahi müdahale ile güncellenir.
* **AGENTS Kural Sadakati:** `AGENTS.md` gereğince `.agents/` klasöründeki dosyalar kesinlikle değiştirilmez; tüm proje hafızası `memory-bank/` üzerinden sürdürülür.

## Sıradaki Adımlar (Next Steps)
1. **Bileşen Ayrıştırma (Decomposition):** `ThesisAuditView.tsx` (35KB) bileşeninin mantıksal alt parçalara bölünerek yeniden düzenlenmesi.
2. **Durum Yönetimi Optimizasyonu:** `useThesisStore.ts` (85+ state alanı) Zustand deposunun alt dilimlere (slices: documentSlice, overrideSlice, autofixSlice, aiSlice) ayrılması.
3. **Meta Düzeltmeleri:** `package.json` dosyasındaki proje adının `react-example` yerine `formatiq` olarak güncellenmesi.
4. **Kural Kütüphanesinin Genişletilmesi:** İTÜ, ODTÜ, Boğaziçi, Hacettepe ve Ege Üniversitesi kılavuzlarının JSON formatında sisteme eklenmesi.
5. **URL Tabanlı Navigasyon:** Sekme tabanlı durum yönetiminin yanı sıra derin bağlantı (deep-linking) için URL routing entegrasyonu.
