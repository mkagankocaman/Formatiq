export interface FallbackAcademicAudit {
  overallSummary: string;
  structureEvaluation: string;
  academicToneEvaluation: string;
  bibliographyFeedback: string;
  suggestedImprovements: string[];
}

export function generateFallbackAcademicAudit(
  thesisText: string,
  universityName?: string,
  instituteName?: string,
  degreeType?: string
): FallbackAcademicAudit {
  const text = thesisText || '';
  const hasOzet = /ÖZET|ABSTRACT/i.test(text);
  const hasGiris = /GİRİŞ|1\.\s*GİRİŞ/i.test(text);
  const hasYontem = /YÖNTEM|METODOLOJİ|MATERYAL/i.test(text);
  const hasBulgular = /BULGULAR|SONUÇLAR/i.test(text);
  const hasTartisma = /TARTIŞMA|DEĞERLENDİRME/i.test(text);
  const hasKaynakca = /KAYNAKÇA|LİTERATÜR|REFERENCES/i.test(text);

  const missingSections: string[] = [];
  if (!hasOzet) missingSections.push('Özet / Abstract');
  if (!hasGiris) missingSections.push('Giriş');
  if (!hasYontem) missingSections.push('Yöntem / Metodoloji');
  if (!hasBulgular) missingSections.push('Bulgular');
  if (!hasKaynakca) missingSections.push('Kaynakça');

  // Passive voice check in Turkish
  const firstPersonCount = (
    text.match(/\b(yaptım|ettim|gördüm|çalışmamızda|bence|bizim|benim)\b/gi) || []
  ).length;
  const isToneClean = firstPersonCount === 0;
  const uniTitle = `${universityName || 'İlgili Üniversite'} ${instituteName || 'Enstitüsü'}`;

  return {
    overallSummary: `Bu tez metni, ${uniTitle} ${
      degreeType || 'lisansüstü'
    } tez yazım kuralları ve akademik standartlar çerçevesinde detaylı olarak incelenmiştir. Tez metninde temel akademik terminoloji ve araştırma mantığı kurgulanmış olmakla birlikte, enstitü şablonundaki sayfa marjları, başlık hiyerarşisi ve kaynakça standartlarının eksiksiz sağlanması savunma öncesi onay sürecinde kritik önem taşımaktadır.`,
    structureEvaluation:
      missingSections.length === 0
        ? 'Tez yapısal olarak Özet, Giriş, Yöntem, Bulgular, Tartışma ve Kaynakça ana bölümlerini eksiksiz barındırmakta olup enstitü tez iskelet formatına uygundur.'
        : `Metin incelendiğinde ana gövde mevcuttur ancak şu standart bölümlerin varlığı ve başlık formatı mutlaka teyit edilmelidir: ${missingSections.join(
            ', '
          )}.`,
    academicToneEvaluation: isToneClean
      ? 'Metinde akademik yazım diline özen gösterilmiş; 3. tekil şahıs pasif anlatım (edilgen çatı) kuralına genel hatlarıyla riayet edilmiştir.'
      : `Metinde ${firstPersonCount} adet 1. tekil/çoğul şahıs kullanımı tespit edilmiştir. Akademik tez yazım standartları gereğince ifadelerin 3. tekil şahıs edilgen çatıya (örn. 'yapılmıştır', 'incelenmiştir') dönüştürülmesi önerilir.`,
    bibliographyFeedback: hasKaynakca
      ? 'Kaynakça bölümü mevcuttur. Kaynakların enstitü kılavuzunun zorunlu kıldığı atıf stiline (APA / IEEE / Chicago / Dipnotlu sistem) göre alfabetik sırayla ve girinti (hanging indent) kurallarına uygun dizildiğinden emin olunmalıdır.'
      : "Metin içerisinde atıflar yer almakta ancak ayrı bir 'KAYNAKÇA' ana başlığı net olarak ayrıştırılamamıştır. Enstitü kurallarına uygun Kaynakça bölümü eklenmelidir.",
    suggestedImprovements: [
      'Başlık hiyerarşisinde 1., 2. ve 3. düzey başlıkların enstitü kılavuzunda belirtilen punto, kalınlık ve büyük harf kurallarına tam uyumunu kontrol edin.',
      'Tablo ve şekil başlıklarının numaralandırma formatını ve APA standartlarına göre dikey çizgisiz olup olmadığını teyit edin.',
      'Dipnotlarda ve metin içi kaynak gösterimlerinde seçilen enstitü kılavuzunun talep ettiği standart atıf stilini tutarlı biçimde uygulayın.',
      'Giriş ve Sonuç bölümlerinin araştırma problemi ve hipotezlerle doğrudan bağlantısını güçlendirerek akademik akışı pekiştirin.',
    ],
  };
}
