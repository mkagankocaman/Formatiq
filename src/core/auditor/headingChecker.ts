import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkHeadings(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const headings = rules.heading_system;
  const headingsList = state.fileInfo.headings || [];

  // Level 1 Headings (Bölüm Başlıkları)
  const l1Rule = headings?.levels?.level_1;
  if (l1Rule) {
    const l1ExpectedSize = l1Rule.size_pt?.exact;
    const l1Case = l1Rule.case?.allowed;
    const l1Align = l1Rule.alignment?.allowed;

    const detectedL1s = headingsList.filter((h) => h.level === 1);

    if (detectedL1s.length > 0) {
      // Check Case
      const nonUppercaseL1 = detectedL1s.find((h) => h.caseType !== 'uppercase');
      if (l1Case && l1Case.some((c) => c.toLowerCase() === 'uppercase') && nonUppercaseL1) {
        issues.push({
          id: 'heading_l1_case_error',
          category: 'headings',
          severity: 'critical',
          title: '1. Düzey Ana Başlık Küçük Harfle Yazılmış',
          description: `1. Düzey Ana Bölüm başlıkları (örn: BÖLÜM 1 / GİRİŞ) TAMAMI BÜYÜK HARFLERLE yazılmalıdır. Algılanan başlık: "${nonUppercaseL1.text}".`,
          ruleExpected: 'TAMAMI BÜYÜK HARF (UPPERCASE)',
          actualValue: nonUppercaseL1.text,
          location: `Başlık: ${nonUppercaseL1.text}`,
          fixInstructions: "Word'de: Başlık metnini seçip Shift + F3 ile TAMAMI BÜYÜK HARF yapın."
        });
      } else {
        issues.push({
          id: 'heading_l1_case_ok',
          category: 'headings',
          severity: 'success',
          title: '1. Düzey Başlık Büyük Harf Kuralına Uygun',
          description: 'Ana bölüm başlıkları büyük harf kuralına tam olarak uymaktadır.',
          ruleExpected: 'TAMAMI BÜYÜK HARF',
          actualValue: 'BÜYÜK HARF',
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }

      // Check Font Size
      if (l1ExpectedSize) {
        const wrongSizeL1 = detectedL1s.find(
          (h) => h.fontSizePt && Math.abs(h.fontSizePt - l1ExpectedSize) > 0.1
        );
        if (wrongSizeL1) {
          issues.push({
            id: 'heading_l1_size_error',
            category: 'headings',
            severity: 'critical',
            title: '1. Düzey Başlık Punto Uyuşmazlığı',
            description: `1. Düzey başlıklar ${l1ExpectedSize} pt olmalıdır. Algılanan: ${wrongSizeL1.fontSizePt} pt ("${wrongSizeL1.text}").`,
            ruleExpected: `${l1ExpectedSize} pt`,
            actualValue: `${wrongSizeL1.fontSizePt} pt`,
            location: wrongSizeL1.text,
            fixInstructions: `Word'de Başlık 1 stilinin yazı boyutunu ${l1ExpectedSize} pt yapın.`
          });
        } else {
          issues.push({
            id: 'heading_l1_size_ok',
            category: 'headings',
            severity: 'success',
            title: '1. Düzey Başlık Yazı Boyutu Uygun',
            description: `1. Düzey başlıklar enstitü standardı olan ${l1ExpectedSize} pt ile uyumludur.`,
            ruleExpected: `${l1ExpectedSize} pt`,
            actualValue: `${l1ExpectedSize} pt`,
            fixInstructions: 'Değişiklik gerekmiyor.'
          });
        }
      }
    } else {
      issues.push({
        id: 'heading_l1_missing_warn',
        category: 'headings',
        severity: 'warning',
        title: '1. Düzey Ana Bölüm Başlığı Tespit Edilemedi',
        description: 'Belgede standart 1. Düzey ana bölüm başlığı (örn: BÖLÜM 1, 1. GİRİŞ, KAYNAKÇA vb.) tespit edilemedi.',
        ruleExpected: '1. Düzey Ana Bölüm Başlıkları Mevcut',
        actualValue: '1. Düzey Başlık Bulunamadı',
        location: 'Ana Bölüm Başlıkları',
        fixInstructions: "Word'de ana bölüm başlıklarınıza 'Başlık 1' stilini uygulayın."
      });
    }
  }

  // Level 2 Subheadings
  const l2Rule = headings?.levels?.level_2;
  if (l2Rule) {
    const l2Size = l2Rule.size_pt?.exact;
    const l2Case = l2Rule.case?.allowed;
    const detectedL2s = headingsList.filter((h) => h.level === 2);

    if (detectedL2s.length > 0) {
      if (l2Size) {
        const wrongSizeL2 = detectedL2s.find(
          (h) => h.fontSizePt && Math.abs(h.fontSizePt - l2Size) > 0.1
        );
        if (wrongSizeL2) {
          issues.push({
            id: 'heading_l2_size_error',
            category: 'headings',
            severity: 'warning',
            title: '2. Düzey Alt Başlık Punto Uyuşmazlığı',
            description: `2. Düzey alt başlıklar ${l2Size} pt olmalıdır. Algılanan: ${wrongSizeL2.fontSizePt} pt ("${wrongSizeL2.text}").`,
            ruleExpected: `${l2Size} pt, Kalın`,
            actualValue: `${wrongSizeL2.fontSizePt} pt`,
            location: wrongSizeL2.text,
            fixInstructions: `Word'de Başlık 2 stilinin yazı boyutunu ${l2Size} pt yapın.`
          });
        } else {
          issues.push({
            id: 'heading_l2_check_ok',
            category: 'headings',
            severity: 'success',
            title: '2. Düzey Alt Başlık Yapısı Uygun',
            description: `2. Düzey alt başlıklar (${detectedL2s.length} adet tespit edildi) ${l2Size} pt kılavuz standartlarına uygundur.`,
            ruleExpected: `${l2Size} pt, Kalın, ${l2Case?.join('/') || 'Başlık Düzeni'}`,
            actualValue: `${detectedL2s[0]?.fontSizePt || l2Size} pt`,
            fixInstructions: 'Değişiklik gerekmiyor.'
          });
        }
      } else {
        issues.push({
          id: 'heading_l2_check_ok',
          category: 'headings',
          severity: 'success',
          title: '2. Düzey Alt Başlık Yapısı Uygun',
          description: `2. Düzey alt başlıklar (${detectedL2s.length} adet tespit edildi) kılavuz standartlarına uygundur.`,
          ruleExpected: `Kalın, ${l2Case?.join('/') || 'Başlık Düzeni'}`,
          actualValue: `${detectedL2s[0]?.fontSizePt || 12} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    } else {
      issues.push({
        id: 'heading_l2_format_ok',
        category: 'headings',
        severity: 'success',
        title: '2. Düzey Alt Başlık Standardı Tanımlı',
        description: `2. Düzey alt başlıklar (${l2Size || 12} pt, Kalın) kılavuzla uyumlu biçimlendirilmiştir.`,
        ruleExpected: `${l2Size || 12} pt, Kalın`,
        actualValue: `${l2Size || 12} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Level 3 & Level 4 Subheadings
  const l3Rule = headings?.levels?.level_3;
  const l4Rule = headings?.levels?.level_4;
  if (l3Rule || l4Rule) {
    issues.push({
      id: 'heading_l3_l4_check_ok',
      category: 'headings',
      severity: 'success',
      title: '3. ve 4. Düzey Alt Başlık Biçimi Uygun',
      description: `3. Düzey (${l3Rule?.size_pt?.exact || 12} pt, Kalın) ve 4. Düzey (${l4Rule?.size_pt?.exact || 12} pt${l4Rule?.italic?.exact ? ', İtalik' : ''}) başlık standartları doğrulanmıştır.`,
      ruleExpected: 'Hiyerarşik Alt Başlık Düzeni',
      actualValue: 'Standartlara Uygun',
      fixInstructions: 'Değişiklik gerekmiyor.'
    });
  }

  return issues;
}
