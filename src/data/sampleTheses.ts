import { SampleDocument } from '../types/thesis';

export const SAMPLE_THESES: SampleDocument[] = [
  {
    id: 'sample_istanbul_sbe_official',
    title: 'İstanbul Üniversitesi SBE Resmi Tez Şablonu (.docx)',
    universityId: 'istanbul_sbe',
    degreeType: 'master',
    description: 'İstanbul Üniversitesi Sosyal Bilimler Enstitüsü resmi web sitesinden temin edilmiş, onaylı orijinal Word (.docx) tez şablonu.',
    fileUrl: '/samples/istanbul_sbe_template.docx',
    contentText: `T.C.
İSTANBUL ÜNİVERSİTESİ
SOSYAL BİLİMLER ENSTİTÜSÜ

RESMİ ŞABLON BELGESİ

Yüklediğiniz orijinal /public/samples/istanbul_sbe_template.docx şablon dosyası sisteme bağlanmıştır.

ÖZET
Bu kayıt, İstanbul Üniversitesi Sosyal Bilimler Enstitüsü web sitesinden alınan resmi orijinal Word (.docx) dosyasını doğrudan indirip incelemeniz ve denetim motorunda kullanmanız için eklenmiştir.

Anahtar Kelimeler: İstanbul Üniversitesi, SBE, Tez Şablonu, Word Şablonu, Resmi Kılavuz.`,
    simulatedStats: {
      fontFamily: 'Times New Roman',
      fontSizePt: 12.0,
      marginLeftMm: 40.0,
      marginRightMm: 25.0,
      marginTopMm: 40.0,
      marginBottomMm: 25.0,
      lineSpacing: 1.5,
      abstractWords: 45,
      keywordsCount: 5
    }
  }
];

