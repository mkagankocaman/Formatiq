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
    lastUpdated: '2026',
    content: [
      '### 1. Veri Sorumlusunun Kimliği ve Kapsam',
      '6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca, **Formatiq Word Biçimlendirme ve Denetleme Platformu** ("Formatiq") olarak kullanıcılarımızın gizliliğine ve belge güvenliğine azami özen göstermekteyiz.',
      '',
      '---',
      '',
      '### 2. %100 Yerel İstemci Analizi ve Sıfır Sunucu Depolaması',
      'Platformumuzda yürütülen işlemler tamamen istemci taraflı (client-side) olarak gerçekleşir:',
      '- **Word Belgeleri (.docx):** Yüklenen belgelerin biçimsel denetimi (kenar boşlukları, yazı tipleri, satır aralıkları, başlık seviyeleri vb.) doğrudan tarayıcınızın yerel Web Worker oturumunda gerçekleştirilir. Dosyalarınız hiçbir uzak sunucuya yüklenmez, depolanmaz ve üçüncü şahıslarla paylaşılmaz.',
      '- **Kural Tercihleri:** Girdiğiniz biçimlendirme kuralları yalnızca kendi tarayıcınızın yerel depolama alanında (`localStorage`) tutulur ve istediğiniz zaman temizlenebilir.',
      '',
      '---',
      '',
      '### 3. Veri Güvenliği ve Haklarınız',
      'Verileriniz üzerinde tam kontrol sahibisiniz. Tarayıcınızı kapattığınızda veya belgeyi değiştirdiğinizde işlenen geçici veriler bellekten anında silinir.'
    ].join('\n')
  },

  privacy: {
    id: 'privacy',
    title: 'Gizlilik ve Fikri Mülkiyet Politikası',
    shortDescription: 'Yüklenen belgelerin telif hakları, fikri mülkiyet koruması ve veri güvenliği taahhüdümüz.',
    lastUpdated: '2026',
    content: [
      '### 1. Fikri Mülkiyet ve Belge Hakları',
      'Formatiq platformuna yüklenen her türlü Word belgesinin tüm telif ve mülkiyet hakları münhasıran belge sahibine aittir. Formatiq hiçbir belge içeriği üzerinde hak iddia etmez.',
      '',
      '### 2. Sıfır Veri Toplama',
      'Uygulamamız saf istemci tarafında çalışır. Belgeniz internete aktarılmaz, analizler ve otomatik düzeltmeler tarayıcınızın donanım kaynakları kullanılarak yerel olarak tamamlanır.'
    ].join('\n')
  },

  terms: {
    id: 'terms',
    title: 'Kullanım Koşulları',
    shortDescription: 'Formatiq platformunun kullanımına ilişkin temel kurallar ve şartlar.',
    lastUpdated: '2026',
    content: [
      '### 1. Kabul ve Koşullar',
      'Formatiq platformunu kullanarak, tarayıcı tabanlı Word biçim denetimi ve otomatik düzeltme hizmetlerinden bu koşullar çerçevesinde faydalanmayı kabul etmiş sayılırsınız.',
      '',
      '### 2. Hizmet Kapsamı',
      'Formatiq, kullanıcı tarafından girilen kurallara göre Word belgelerinin OpenXML yapısını analiz eder ve otomatik biçimlendirme önerileri sunar.'
    ].join('\n')
  },

  disclaimer: {
    id: 'disclaimer',
    title: 'Yasal Uyarı ve Sorumluluk Reddi',
    shortDescription: 'Biçim denetimi sonuçları ve otomatik düzeltme işlemlerine dair bilgilendirme.',
    lastUpdated: '2026',
    content: [
      '### 1. Tavsiye Niteliği',
      'Formatiq tarafından sunulan denetim raporları ve otomatik düzeltmeler bilgilendirme ve kolaylık sağlama amaçlıdır. Kullanıcıların belgelerini resmi kurumlara teslim etmeden önce son kontrollerini yapmaları önerilir.'
    ].join('\n')
  }
};
