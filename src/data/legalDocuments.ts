import type { ResolvedLanguage } from '../i18n/languageDetection';

export type LegalDocId = 'kvkk' | 'privacy' | 'terms' | 'disclaimer';

export interface LegalDocument {
  id: LegalDocId;
  title: string;
  shortDescription: string;
  lastUpdated: string;
  content: string;
}

const LEGAL_DOCUMENTS_TR: Record<LegalDocId, LegalDocument> = {
  kvkk: {
    id: 'kvkk',
    title: 'KVKK ve Kişisel Verilerin Korunması Aydınlatma Metni',
    shortDescription:
      '6698 sayılı KVKK kapsamında veri işleme ilkelerimiz, haklarınız ve veri güvenliği taahhütlerimiz.',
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
      'Verileriniz üzerinde tam kontrol sahibisiniz. Tarayıcınızı kapattığınızda veya belgeyi değiştirdiğinizde işlenen geçici veriler bellekten anında silinir.',
    ].join('\n'),
  },

  privacy: {
    id: 'privacy',
    title: 'Gizlilik ve Fikri Mülkiyet Politikası',
    shortDescription:
      'Yüklenen belgelerin telif hakları, fikri mülkiyet koruması ve veri güvenliği taahhüdümüz.',
    lastUpdated: '2026',
    content: [
      '### 1. Fikri Mülkiyet ve Belge Hakları',
      'Formatiq platformuna yüklenen her türlü Word belgesinin tüm telif ve mülkiyet hakları münhasıran belge sahibine aittir. Formatiq hiçbir belge içeriği üzerinde hak iddia etmez.',
      '',
      '### 2. Sıfır Veri Toplama ve İsteğe Bağlı AI Şeffaflığı',
      'Denetlenen Word belgeleriniz (`.docx`) %100 yerel olarak tarayıcınızda işlenir, internete aktarılmaz ve analizler/düzeltmeler cihazınızın donanım kaynaklarıyla tamamlanır.',
      '',
      'İsteğe bağlı **AI Yazım Kılavuzu Okuyucu** kullanıldığında ise yalnızca kılavuz dosyası/metni doğrudan tarayıcınızdan seçtiğiniz sağlayıcıya (**Google Gemini** veya **OpenAI**) kendi API anahtarınızla gönderilir. Formatiq API anahtarınızı veya kılavuzunuzu hiçbir sunucuda saklamaz ya da aracı (proxy) olarak işlemez.',
    ].join('\n'),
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
      'Formatiq, kullanıcı tarafından girilen kurallara göre Word belgelerinin OpenXML yapısını analiz eder ve otomatik biçimlendirme önerileri sunar.',
    ].join('\n'),
  },

  disclaimer: {
    id: 'disclaimer',
    title: 'Yasal Uyarı ve Sorumluluk Reddi',
    shortDescription: 'Biçim denetimi sonuçları ve otomatik düzeltme işlemlerine dair bilgilendirme.',
    lastUpdated: '2026',
    content: [
      '### 1. Tavsiye Niteliği',
      'Formatiq tarafından sunulan denetim raporları ve otomatik düzeltmeler bilgilendirme ve kolaylık sağlama amaçlıdır. Kullanıcıların belgelerini resmi kurumlara teslim etmeden önce son kontrollerini yapmaları önerilir.',
    ].join('\n'),
  },
};

const LEGAL_DOCUMENTS_EN: Record<LegalDocId, LegalDocument> = {
  kvkk: {
    id: 'kvkk',
    title: 'Data Protection Notice (GDPR / KVKK)',
    shortDescription:
      'Data protection principles, zero-server local processing guarantees, and your rights under GDPR and KVKK.',
    lastUpdated: '2026',
    content: [
      '### 1. Scope & Data Protection Commitment',
      'In accordance with the EU General Data Protection Regulation ("GDPR") and the Turkish Personal Data Protection Law No. 6698 ("KVKK"), **Formatiq Word Formatting & Auditing Studio** ("Formatiq") is architected on privacy-by-design and data minimization principles.',
      '',
      '---',
      '',
      '### 2. 100% Client-Side Processing & Zero Server Storage',
      'Core document processing runs exclusively inside your local browser environment:',
      '- **Audited Word Documents (.docx):** Format inspection, OpenXML AST parsing, live paginated preview, and lossless auto-fixing execute 100% locally inside your browser Web Worker memory. Your `.docx` documents are never uploaded to Formatiq servers, third-party servers, or AI providers.',
      '- **Optional AI Style Guide Reader (BYOK):** If you voluntarily use the *Auto-Fill from Guide (AI)* feature in the Rules panel, **only** the formatting guide file or text you explicitly submit for rule extraction is sent directly from your browser to the AI provider you select (**Google Gemini** or **OpenAI**) using your own API key (Bring Your Own Key). Your API key and guide content never pass through, are proxied by, or stored on any Formatiq server (API keys stay in tab-scoped `sessionStorage` by default, or opt-in `localStorage` if you choose).',
      '- **Local Preferences:** Formatting rules, theme selection, and language preferences are stored solely in your browser `localStorage` and can be cleared at any time.',
      '',
      '---',
      '',
      '### 3. Your Data Rights & Full Local Control',
      'Because Formatiq operates without user accounts, tracking cookies, or backend databases, you retain complete control over all data on your device. Closing the tab, switching documents, or clearing site data immediately removes transient document buffers and stored preferences.',
    ].join('\n'),
  },

  privacy: {
    id: 'privacy',
    title: 'Privacy & Intellectual Property Policy',
    shortDescription:
      'Ownership of your documents, intellectual property protection, and zero-collection privacy guarantees.',
    lastUpdated: '2026',
    content: [
      '### 1. Intellectual Property & Document Ownership',
      'All copyright, authorship, and intellectual property rights in any Word (`.docx`) document opened in Formatiq remain exclusively with the document owner. Formatiq claims no rights, licenses, or access over your content.',
      '',
      '### 2. Zero Data Collection & Optional BYOK Transparency',
      'Audited Word documents (`.docx`) are processed 100% locally in your browser without network transmission; all parsing, verification, and XML repairs execute on your local hardware.',
      '',
      'When you optionally enable the **AI Style Guide Reader**, only the style guide content is transmitted directly from your browser to your selected provider (**Google Gemini** or **OpenAI**) under your own API key and that provider’s terms. Formatiq never logs, proxies, or stores your API key or style guide.',
    ].join('\n'),
  },

  terms: {
    id: 'terms',
    title: 'Terms of Service',
    shortDescription: 'Core terms and conditions governing the use of Formatiq.',
    lastUpdated: '2026',
    content: [
      '### 1. Acceptance of Terms',
      'By using Formatiq, you agree to use its browser-based Word (`.docx`) format auditing, preview, and OpenXML auto-fixing tools in accordance with these terms.',
      '',
      '### 2. Scope of Service',
      'Formatiq analyzes the OpenXML structure of Word documents against user-defined rules or academic presets and generates losslessly repaired `.docx` copies locally in your browser. The software is provided "as is" without warranties of any kind.',
    ].join('\n'),
  },

  disclaimer: {
    id: 'disclaimer',
    title: 'Legal Disclaimer',
    shortDescription:
      'Important notice regarding format audit results, academic presets, and automated document repairs.',
    lastUpdated: '2026',
    content: [
      '### 1. Advisory Notice',
      'Audit reports, preset templates (such as APA 7, IEEE, and MLA 9), AI-extracted rule proposals, and automated OpenXML fixes provided by Formatiq are intended for guidance and productivity assistance. Users remain responsible for performing a final review against their institution’s or publisher’s official submission guidelines before formal submission.',
    ].join('\n'),
  },
};

export const LEGAL_DOCUMENTS: Record<LegalDocId, LegalDocument> = LEGAL_DOCUMENTS_TR;

export function getLegalDocuments(locale: ResolvedLanguage): Record<LegalDocId, LegalDocument> {
  return locale === 'tr' ? LEGAL_DOCUMENTS_TR : LEGAL_DOCUMENTS_EN;
}
