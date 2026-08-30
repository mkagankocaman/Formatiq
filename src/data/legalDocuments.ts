export interface LegalDocument {
  id: 'kvkk' | 'privacy' | 'terms' | 'disclaimer';
  title: string;
  shortDescription: string;
  lastUpdated: string;
  content: string;
}

export const LEGAL_DOCUMENTS: Record<string, LegalDocument> = {
  kvkk: {
    id: 'kvkk',
    title: 'KVKK ve Kişisel Verilerin Korunması Aydınlatma Metni',
    shortDescription: '6698 sayılı KVKK kapsamında veri işleme ilkelerimiz, haklarınız ve veri güvenliği taahhütlerimiz.',
    lastUpdated: '20 Ağustos 2026',
    content: [
      '### 1. Veri Sorumlusunun Kimliği ve Kapsam',
      '6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca, **Formatiq Akademik Tez Biçimlendirme ve Denetleme Platformu** ("Formatiq") olarak kullanıcılarımızın gizliliğine ve kişisel verilerinin korunmasına azami özen göstermekteyiz. Bu Aydınlatma Metni, platformumuz üzerinden sunulan tez denetimi, kılavuz kütüphanesi ve öneri modüllerindeki veri işleme süreçlerini şeffaf ve dürüst bir şekilde açıklamaktadır.',
      '',
      '---',
      '',
      '### 2. İşlenen Veriler ve Gerçekleşen İşlem Süreçleri',
      'Platformumuzda yürütülen işlemlerin teknik işleyişi şu şekildedir:',
      '- **Tez Dosyaları (.docx, .pdf):** Yüklenen tez belgelerinin biçimsel ve yapısal denetimi (kenar boşlukları, yazı tipleri, satır aralıkları, başlık seviyeleri, sayfa numaraları vb.) tarayıcınızın yerel oturum belleğinde gerçekleştirilir. Tez belgeleriniz kalıcı bir sunucu veritabanına kaydedilmez ve üçüncü taraf veri havuzlarına aktarılmaz.',
      '- **Yapay Zeka (Gemini AI) İncelemesi:** Kullanıcı tarafından isteğe bağlı olarak "Yapay Zeka Tez İncelemesi" başlatıldığında, tezin yapısal özeti ve ilgili metin kesitleri güvenli API üzerinden Gemini yapay zeka modeline iletilerek akademik değerlendirme raporu üretilir.',
      '- **Kılavuz ve Şablon Öneri Formu:** Kullanıcıların yeni üniversite kılavuzu veya şablonu eklenmesi amacıyla doldurduğu formdaki bilgiler (üniversite, enstitü, web bağlantısı ve varsa iletişim e-postası), platform geliştirici ekibine incelenmek ve kütüphaneye eklenmek üzere iletilir.',
      '- **Kullanıcı Tercihleri:** Arayüz tema seçimi (açık/koyu mod) ve aktif enstitü seçimi gibi tercihler yalnızca kullanıcının kendi tarayıcısındaki yerel depolama alanında (`localStorage`) tutulur.',
      '',
      '---',
      '',
      '### 3. Kişisel Verilerin İşlenme Amaçları ve Hukuki Sebepleri',
      'Kişisel verileriniz ve belge meta verileriniz, KVKK\'nın 5. maddesi kapsamında aşağıdaki hukuki sebeplerle işlenmektedir:',
      '- **Hizmetin İfası (KVKK m.5/2-c):** Üniversite ve enstitü yazım kuralları ile tez arasındaki biçimsel uyumsuzlukların tespiti, hata raporunun sunulması ve düzeltilmiş Word belgesinin üretilmesi.',
      '- **Meşru Menfaat (KVKK m.5/2-f):** Enstitü kılavuz kütüphanesinin güncellenmesi ve platformun teknik kararlılığının sağlanması.',
      '',
      '---',
      '',
      '### 4. Veri Saklama ve Sıfır Kalıcı Depolama İlkesi',
      '- **Kalıcı Depolama Yoktur:** Tez denetimi amacıyla yüklenen veya incelenen tez dosyaları sunucularda kalıcı olarak depolanmaz. Tarayıcı sekmesi kapatıldığında veya sayfa yenilendiğinde geçici oturum verileri bellekten temizlenir.',
      '- **Ticari Satış ve Pazarlama Yasağı:** Verileriniz hiçbir ticari reklamverene, veri komisyoncusuna veya üçüncü şahsa satılmaz veya ticari amaçla devredilmez.',
      '',
      '---',
      '',
      '### 5. KVKK\'nın 11. Maddesi Kapsamındaki Haklarınız',
      'Veri sahibi olarak 6698 sayılı KVKK\'nın 11. maddesi uyarınca:',
      '1. Kişisel verilerinizin işlenip işlenmediğini öğrenme,',
      '2. İşlenmişse buna ilişkin bilgi talep etme,',
      '3. İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,',
      '4. Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme,',
      '5. Eksik veya yanlış işlenmişse düzeltilmesini isteme,',
      '6. Kanun ve ilgili mevzuat uyarınca silinmesini veya yok edilmesini talep etme haklarına sahipsiniz.',
      '',
      'Taleplerinizi platformun iletişim ve geri bildirim kanalları üzerinden veri sorumlusuna iletebilirsiniz.'
    ].join('\n')
  },

  privacy: {
    id: 'privacy',
    title: 'Gizlilik ve Akademik Fikri Mülkiyet Politikası',
    shortDescription: 'Yüklenen tezlerin telif hakları, fikri mülkiyet koruması ve veri güvenliği taahhüdümüz.',
    lastUpdated: '20 Ağustos 2026',
    content: [
      '### 1. Akademik Fikri Mülkiyet ve Eser Sahipliği',
      'Formatiq platformuna yüklenen her türlü yüksek lisans, doktora veya lisans tezinin, bitirme projesinin ve akademik araştırmanın tüm **fikri mülkiyet ve telif hakları 5846 sayılı FSEK kapsamında tamamen eser sahibine (yazara/öğrenciye) ve ilgili akademik kuruma aittir**.',
      '',
      '- **Hak İddiası Yoktur:** Formatiq, yüklenen tezler veya araştırma metinleri üzerinde hiçbir mülkiyet, lisans veya kullanım hakkı iddia etmez.',
      '- **Açık Havuz İzolasyonu:** Yüklenen tez metinleri hiçbir kamuya açık veri tabanına kopyalanmaz, arama motorlarına indeksletilmez veya diğer kullanıcıların erişimine açılmaz.',
      '',
      '---',
      '',
      '### 2. Güvenli Ayrıştırma ve İndirme Mimarisi',
      '- **İstemci Odaklı Denetim:** Word (.docx) ve PDF belgelerinizin kenar boşluğu, yazı tipi ve sayfa yapısı analizi doğrudan tarayıcınızın korumalı oturum belleğinde gerçekleştirilir.',
      '- **Kalıcı Sunucu Kaydı Yoktur:** Denetim oturumu tamamlandığında veya sayfa kapatıldığında geçici bellek otomatik olarak boşaltılır.',
      '- **Yerel Belge Üretimi:** "Otomatik Düzeltilmiş .docx" ve denetim raporları doğrudan tarayıcınız tarafından oluşturulup kişisel cihazınıza indirilir.',
      '',
      '---',
      '',
      '### 3. Çerezler ve Yerel Depolama',
      '- Platformumuzda üçüncü taraf reklam ve takip çerezleri kullanılmaz.',
      '- Yalnızca kullanıcı deneyimini kolaylaştırmak amacıyla (seçili enstitü ve tema tercihi gibi) tarayıcınızın yerel depolama alanı (`localStorage`) kullanılır.'
    ].join('\n')
  },

  terms: {
    id: 'terms',
    title: 'Kullanım Koşulları ve Hizmet Şartları',
    shortDescription: 'Platform kullanım kuralları, akademik format danışmanlığı çerçevesi ve yasal sorumluluk sınırları.',
    lastUpdated: '20 Ağustos 2026',
    content: [
      '### 1. Hizmetin Niteliği ve Kapsamı',
      'Formatiq, Türkiye\'deki üniversitelerin enstitüleri tarafından yayınlanan resmi tez yazım kılavuzlarına dayalı olarak geliştirilmiş bir **akademik biçim, düzen ve format denetleme yazılımıdır**.',
      '',
      'Platformun temel işlevleri:',
      '- **Format Denetimi:** Kenar boşlukları, yazı tipleri, satır aralıkları, başlık hiyerarşisi, sayfalama ve kaynakça yapısının enstitü kural setine göre taranması.',
      '- **Sayfa Simülasyonu:** A4 standartlarında milimetrik marj ve sayfa yerleşiminin görselleştirilmesi.',
      '- **Enstitü Kılavuz Kütüphanesi:** Sistemde kayıtlı enstitü kurallarının incelenmesi ve karşılaştırılması.',
      '- **Biçimlendirme Düzeltme Aracı:** Uyumsuzlukların kılavuz kurallarına uyarlanarak yeni Word belgesi halinde sunulması.',
      '',
      '---',
      '',
      '### 2. Sorumluluk Sınırları ve Nihai Enstitü Onayı',
      '- **Teknik Rehberlik:** Formatiq tarafından üretilen denetim raporları ve düzeltilmiş belgeler, tez hazırlama sürecini kolaylaştırmak üzere tasarlanmış **teknik bir destek ve rehberlik aracıdır**.',
      '- **Nihai Onay Yetkisi:** Üniversitelerin tez teslim ve savunma süreçlerindeki nihai format onayı, ilgili Enstitü Tez Yazım Kontrol Birimi ve Tez Jürisine aittir.',
      '- **Kullanıcı Kontrolü:** Kullanıcı, resmi tez tesliminden önce üniversitesinin ilgili enstitü sayfasında yayınlanan en güncel resmi yazım kılavuzunu teyit etmekle yükümlüdür.',
      '',
      '---',
      '',
      '### 3. Kullanıcı Yükümlülükleri',
      '- Platform altyapısına yönelik tersine mühendislik, yetkisiz erişim, hizmeti engelleme (DDoS) veya zararlı yazılım yükleme girişimleri yasaktır.',
      '- Kılavuz ve şablon öneri formları üzerinden yanıltıcı veya zararlı içeriklerin iletilmemesi esastır.'
    ].join('\n')
  },

  disclaimer: {
    id: 'disclaimer',
    title: 'Akademik Doğruluk, Yasal Uyarı ve Feragatname',
    shortDescription: 'Format kuralları, enstitü güncellemeleri, intihal sınırları ve hukuki feragatname.',
    lastUpdated: '20 Ağustos 2026',
    content: [
      '### 1. Kurumsal Bağımsızlık',
      'Formatiq, Yükseköğretim Kurulu (YÖK) veya platformda adı geçen üniversitelerin resmi bir idari birimi veya temsilcisi değildir. Üniversitelerin kamuya açık resmi tez yazım kılavuzlarını kaynak alarak araştırmacılara biçimlendirme desteği sunan **bağımsız bir akademik yazılım aracıdır**.',
      '',
      '---',
      '',
      '### 2. Kılavuz Güncellemeleri ve Teyit',
      '- Üniversite ve enstitüler dönemlik olarak tez yazım kılavuzlarında güncellemeye gidebilir. Sistemimizdeki kurallar güncel tutulmaya çalışılmakla birlikte, resmi duyuruların takibi nihai olarak araştırmacının sorumluluğundadır.',
      '',
      '---',
      '',
      '### 3. Bilimsel İçerik ve Akademik Etik',
      '- **Yalnızca Biçimsel Kontrol:** Formatiq yalnızca şekilsel, tipografik ve yapısal format kurallarını denetler.',
      '- **Bilimsel Sorumluluk:** Tezin bilimsel içeriği, araştırma etiği izinleri ve intihal benzerlik oranı (Turnitin, iThenticate vb.) tamamen yazarın ve danışmanının sorumluluğundadır.',
      '',
      '---',
      '',
      '### 4. Hukuki Feragat',
      'Formatiq ve geliştiricileri; platformun kullanımından veya tezin ilgili enstitü jürisi tarafından biçimsel olarak düzeltme almasından kaynaklanabilecek doğrudan veya dolaylı hiçbir maddi veya manevi zarardan hukuken sorumlu tutulamaz.'
    ].join('\n')
  }
};


