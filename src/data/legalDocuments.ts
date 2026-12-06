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
      '- **Denetlenen Word Belgeleri (.docx):** Yüklenen ve denetlenen Word belgelerinizin biçimsel analizi ve otomatik onarımı %100 yerel olarak tarayıcınızın Web Worker oturumunda gerçekleştirilir. Denetlenen `.docx` dosyalarınız hiçbir koşulda uzak sunuculara veya yapay zekâ sağlayıcılarına aktarılmaz.',
      '- **İsteğe Bağlı AI Yazım Kılavuzu Okuyucu (BYOK):** Kurallar panelindeki isteğe bağlı *AI Yazım Kılavuzu Okuyucu* özelliğini kullanmayı seçerseniz, **yalnızca** kural çıkarımı için yüklediğiniz veya yapıştırdığınız yazım kılavuzu içeriği doğrudan tarayıcınızdan seçtiğiniz yapay zekâ sağlayıcısına (**Google Gemini** veya **OpenAI**) iletilir. Bu işlem kullanıcının kendi API anahtarı (BYOK) ile yapılır; anahtarınız ve kılavuz metniniz hiçbir Formatiq sunucusu üzerinden geçirilmez, saklanmaz veya aracılanmaz (varsayılan olarak yalnızca sekme belleği `sessionStorage` içinde tutulur, isteğe bağlı olarak `localStorage` seçilebilir).',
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
      '### 2. Sıfır Veri Toplama ve İsteğe Bağlı AI Şeffaflığı',
      'Denetlenen Word belgeleriniz (`.docx`) %100 yerel olarak tarayıcınızda işlenir, internete aktarılmaz ve analizler/düzeltmeler cihazınızın donanım kaynaklarıyla tamamlanır.',
      '',
      'İsteğe bağlı **AI Yazım Kılavuzu Okuyucu** kullanıldığında ise yalnızca kılavuz dosyası/metni doğrudan tarayıcınızdan seçtiğiniz sağlayıcıya (**Google Gemini** veya **OpenAI**) kendi API anahtarınızla gönderilir. Formatiq API anahtarınızı veya kılavuzunuzu hiçbir sunucuda saklamaz ya da aracı (proxy) olarak işlemez.'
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
