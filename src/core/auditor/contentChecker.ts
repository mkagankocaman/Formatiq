import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkContentConstraints(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const meta = rules.institute_metadata;
  const constraints = rules.content_constraints;
  const fileInfo = state.fileInfo;

  // Turkish Abstract Word Count
  const abstractWords = fileInfo.abstractWordCount || 0;
  const maxAbstractWords = constraints?.abstract_words?.max;
  const minAbstractWords = constraints?.abstract_words?.min;

  if (abstractWords === 0 && (maxAbstractWords !== null || minAbstractWords !== null)) {
    issues.push({
      id: 'abstract_missing_error',
      category: 'content',
      severity: 'critical',
      title: 'Türkçe Özet Bölümü Tespit Edilemedi',
      description: `${meta.university} ${meta.institute} tez formatına göre tezin ön kısmında 'ÖZET' bölümü zorunludur.`,
      ruleExpected: 'Özet Bölümü Mevcut',
      actualValue: 'Özet Bulunamadı',
      location: 'Ön Kısım',
      fixInstructions: "Word'de: 1. Düzey 'ÖZET' başlığı açarak tez özetinizi ekleyin."
    });
  } else if (
    maxAbstractWords !== null &&
    maxAbstractWords !== undefined &&
    abstractWords > maxAbstractWords
  ) {
    issues.push({
      id: 'abstract_word_max_exceeded',
      category: 'content',
      severity: 'critical',
      title: 'Özet Kelime Sayısı Üst Sınırı Aşıldı',
      description: `${meta.university} ${meta.institute} Özet bölümünün en fazla ${maxAbstractWords} kelime olmasını şart koşmaktadır. Mevcut özet ${abstractWords} kelimedir.`,
      ruleExpected: `Maksimum ${maxAbstractWords} kelime`,
      actualValue: `${abstractWords} kelime`,
      location: 'Türkçe Özet Bölümü',
      fixInstructions: `Özet bölümünüzdeki detayları sadeleştirerek toplam kelime sayısını ${maxAbstractWords} kelimenin altına düşürün.`
    });
  } else if (
    minAbstractWords !== null &&
    minAbstractWords !== undefined &&
    abstractWords > 0 &&
    abstractWords < minAbstractWords
  ) {
    issues.push({
      id: 'abstract_word_min_insufficient',
      category: 'content',
      severity: 'warning',
      title: 'Özet Kelime Sayısı Yetersiz',
      description: `Özet bölümü en az ${minAbstractWords} kelime içermelidir. Mevcut özet ${abstractWords} kelimedir.`,
      ruleExpected: `Minimum ${minAbstractWords} kelime`,
      actualValue: `${abstractWords} kelime`,
      location: 'Türkçe Özet Bölümü',
      fixInstructions:
        'Özet bölümüne araştırmanın yöntemi ve temel sonuçları hakkında ek açıklamalar ekleyin.'
    });
  } else if (abstractWords > 0) {
    issues.push({
      id: 'abstract_word_ok',
      category: 'content',
      severity: 'success',
      title: 'Özet Kelime Sayısı Kurala Uygun',
      description: `Özet kelime sayısı (${abstractWords} kelime) enstitü limitleri (${
        maxAbstractWords ? `en fazla ${maxAbstractWords}` : 'standart'
      }) dahilindedir.`,
      ruleExpected: maxAbstractWords
        ? `Maksimum ${maxAbstractWords} kelime`
        : 'Standart özet uzunluğu',
      actualValue: `${abstractWords} kelime`,
      fixInstructions: 'Değişiklik gerekmiyor.'
    });
  }

  // English Abstract Word Count
  const foreignAbstractWords = fileInfo.foreignAbstractWordCount || 0;
  const maxForeignWords = constraints?.abstract_foreign_words?.max;

  if (foreignAbstractWords === 0 && maxForeignWords !== null && maxForeignWords !== undefined) {
    issues.push({
      id: 'abstract_foreign_missing_warn',
      category: 'content',
      severity: 'warning',
      title: 'İngilizce Abstract Bölümü Tespit Edilemedi',
      description: `${meta.university} ${meta.institute} tez formatına göre İngilizce 'ABSTRACT' bölümü zorunludur.`,
      ruleExpected: 'Abstract Bölümü Mevcut',
      actualValue: 'Abstract Bulunamadı',
      location: 'Ön Kısım',
      fixInstructions: "Word'de: 1. Düzey 'ABSTRACT' başlığı açarak İngilizce özeti ekleyin."
    });
  } else if (
    maxForeignWords !== null &&
    maxForeignWords !== undefined &&
    foreignAbstractWords > maxForeignWords
  ) {
    issues.push({
      id: 'abstract_foreign_word_max_exceeded',
      category: 'content',
      severity: 'warning',
      title: 'İngilizce Abstract Kelime Sınırı Aşıldı',
      description: `İngilizce Abstract bölümü en fazla ${maxForeignWords} kelime olmalıdır. Mevcut metin ${foreignAbstractWords} kelimedir.`,
      ruleExpected: `Maksimum ${maxForeignWords} kelime`,
      actualValue: `${foreignAbstractWords} kelime`,
      location: 'Abstract Bölümü',
      fixInstructions: `İngilizce abstract kısmını kısaltarak ${maxForeignWords} kelimenin altına getirin.`
    });
  } else if (foreignAbstractWords > 0 && maxForeignWords) {
    issues.push({
      id: 'abstract_foreign_word_ok',
      category: 'content',
      severity: 'success',
      title: 'İngilizce Abstract Kelime Sayısı Uygun',
      description: `Abstract kelime sayısı (${foreignAbstractWords} kelime) ${maxForeignWords} kelime sınırına uygundur.`,
      ruleExpected: `Maksimum ${maxForeignWords} kelime`,
      actualValue: `${foreignAbstractWords} kelime`,
      fixInstructions: 'Değişiklik gerekmiyor.'
    });
  }

  // Keywords Count
  const keywordsCount = fileInfo.keywordsCount || 0;
  const minKeywords = constraints?.keywords_count?.min;
  const maxKeywords = constraints?.keywords_count?.max;

  if (keywordsCount === 0 && (minKeywords !== null || maxKeywords !== null)) {
    issues.push({
      id: 'keywords_missing_warn',
      category: 'content',
      severity: 'warning',
      title: 'Anahtar Kelimeler Tespit Edilemedi',
      description: `Özet bölümünün altında 'Anahtar Kelimeler: ...' biçiminde ${minKeywords || 3}-${maxKeywords || 6} adet anahtar kelime yer almalıdır.`,
      ruleExpected: `${minKeywords || 3} - ${maxKeywords || 6} Anahtar Kelime`,
      actualValue: 'Anahtar Kelime Yok',
      location: 'Özet Altı',
      fixInstructions: "Word'de: Özet metninin sonuna 'Anahtar Kelimeler: kelime1, kelime2, ...' satırı ekleyin."
    });
  } else if (
    minKeywords !== null &&
    minKeywords !== undefined &&
    keywordsCount > 0 &&
    keywordsCount < minKeywords
  ) {
    issues.push({
      id: 'keywords_min_error',
      category: 'content',
      severity: 'warning',
      title: 'Anahtar Kelime Sayısı Yetersiz',
      description: `${meta.university} en az ${minKeywords} adet anahtar kelime yazılmasını şart koşmaktadır. Mevcut sayı: ${keywordsCount}.`,
      ruleExpected: `En az ${minKeywords} anahtar kelime`,
      actualValue: `${keywordsCount} anahtar kelime`,
      location: 'Özet Bölümü Altı',
      fixInstructions: 'Tezinizin ana konularını temsil eden ek anahtar kelimeler ekleyin.'
    });
  } else if (
    maxKeywords !== null &&
    maxKeywords !== undefined &&
    keywordsCount > maxKeywords
  ) {
    issues.push({
      id: 'keywords_max_error',
      category: 'content',
      severity: 'warning',
      title: 'Anahtar Kelime Sayısı Üst Sınırı Aşıyor',
      description: `Kılavuza göre en fazla ${maxKeywords} adet anahtar kelime yazılmalıdır. Mevcut sayı: ${keywordsCount}.`,
      ruleExpected: `En fazla ${maxKeywords} anahtar kelime`,
      actualValue: `${keywordsCount} anahtar kelime`,
      location: 'Özet Bölümü Altı',
      fixInstructions: `Anahtar kelime listenizi en fazla ${maxKeywords} adede düşürün.`
    });
  } else if (keywordsCount > 0) {
    issues.push({
      id: 'keywords_ok',
      category: 'content',
      severity: 'success',
      title: 'Anahtar Kelime Sayısı Kurala Uygun',
      description: `Belirlenen anahtar kelime sayısı (${keywordsCount} adet) enstitü kuralları ile uyumludur.`,
      ruleExpected: `${minKeywords || 3} - ${maxKeywords || 6} adet`,
      actualValue: `${keywordsCount} adet`,
      fixInstructions: 'Değişiklik gerekmiyor.'
    });
  }

  // Master & Doctorate Thesis Word Limits
  const totalWords = fileInfo.totalWordCount || 0;
  const masterMin = constraints?.master_thesis_words?.min;
  const masterMax = constraints?.master_thesis_words?.max;
  if (
    masterMin !== null &&
    masterMin !== undefined &&
    masterMax !== null &&
    masterMax !== undefined &&
    totalWords > 0
  ) {
    if (totalWords < masterMin || totalWords > masterMax) {
      issues.push({
        id: 'master_words_range_diff',
        category: 'content',
        severity: 'warning',
        title: 'Yüksek Lisans Tezi Toplam Kelime Hacmi Uyuşmazlığı',
        description: `Yüksek Lisans tezleri ekler hariç ${masterMin.toLocaleString(
          'tr-TR'
        )} ile ${masterMax.toLocaleString(
          'tr-TR'
        )} kelime arasında olmalıdır. Algılanan metin: ${totalWords.toLocaleString(
          'tr-TR'
        )} kelime.`,
        ruleExpected: `${masterMin.toLocaleString(
          'tr-TR'
        )} - ${masterMax.toLocaleString('tr-TR')} kelime`,
        actualValue: `${totalWords.toLocaleString('tr-TR')} kelime`,
        fixInstructions:
          'Tezinizin ana gövde kelime hacmini kılavuzdaki aralığa göre düzenleyin.'
      });
    } else {
      issues.push({
        id: 'master_words_range_ok',
        category: 'content',
        severity: 'success',
        title: 'Tez Kelime Hacmi Kurala Uygun',
        description: `Tezin toplam kelime hacmi (${totalWords.toLocaleString(
          'tr-TR'
        )} kelime) enstitü limitleri dahilindedir.`,
        ruleExpected: `${masterMin.toLocaleString(
          'tr-TR'
        )} - ${masterMax.toLocaleString('tr-TR')} kelime`,
        actualValue: `${totalWords.toLocaleString('tr-TR')} kelime`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
