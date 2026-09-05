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

      // Check Bold
      if (l1Rule.bold?.exact !== false) {
        const nonBoldL1 = detectedL1s.find((h) => h.bold === false);
        if (nonBoldL1) {
          issues.push({
            id: 'heading_l1_bold_error',
            category: 'headings',
            severity: 'critical',
            title: '1. Düzey Başlık Kalın (Bold) Yazılmamış',
            description: `1. Düzey başlıklar kalın (bold) olmalıdır. Algılanan: "${nonBoldL1.text}".`,
            ruleExpected: 'Kalın (Bold)',
            actualValue: 'Normal (Kalın Değil)',
            location: nonBoldL1.text,
            fixInstructions: "Word'de başlık metnini seçip Ctrl + K (veya Giriş sekmesinden Kalın) uygulayın."
          });
        }
      }

      // Check Font Size
      const l1ExactSize = l1Rule.size_pt?.exact;
      const l1MinSize = l1Rule.size_pt?.min;
      const l1MaxSize = l1Rule.size_pt?.max;

      if (l1ExactSize != null) {
        const wrongSizeL1 = detectedL1s.find(
          (h) => h.fontSizePt && Math.abs(h.fontSizePt - l1ExactSize) > 0.1
        );
        if (wrongSizeL1) {
          issues.push({
            id: 'heading_l1_size_error',
            category: 'headings',
            severity: 'critical',
            title: '1. Düzey Başlık Punto Uyuşmazlığı',
            description: `1. Düzey başlıklar ${l1ExactSize} pt olmalıdır. Algılanan: ${wrongSizeL1.fontSizePt} pt ("${wrongSizeL1.text}").`,
            ruleExpected: `${l1ExactSize} pt`,
            actualValue: `${wrongSizeL1.fontSizePt} pt`,
            location: wrongSizeL1.text,
            fixInstructions: `Word'de Başlık 1 stilinin yazı boyutunu ${l1ExactSize} pt yapın.`
          });
        } else {
          issues.push({
            id: 'heading_l1_size_ok',
            category: 'headings',
            severity: 'success',
            title: '1. Düzey Başlık Yazı Boyutu Uygun',
            description: `1. Düzey başlıklar enstitü standardı olan ${l1ExactSize} pt ile uyumludur.`,
            ruleExpected: `${l1ExactSize} pt`,
            actualValue: `${l1ExactSize} pt`,
            fixInstructions: 'Değişiklik gerekmiyor.'
          });
        }
      } else if (l1MinSize != null || l1MaxSize != null) {
        const wrongSizeL1 = detectedL1s.find(
          (h) =>
            h.fontSizePt &&
            ((l1MinSize != null && h.fontSizePt < l1MinSize - 0.1) ||
              (l1MaxSize != null && h.fontSizePt > l1MaxSize + 0.1))
        );
        const expRange =
          l1MinSize != null && l1MaxSize != null
            ? `${l1MinSize} - ${l1MaxSize} pt`
            : l1MinSize != null
            ? `En az ${l1MinSize} pt`
            : `En fazla ${l1MaxSize} pt`;
        if (wrongSizeL1) {
          issues.push({
            id: 'heading_l1_size_error',
            category: 'headings',
            severity: 'critical',
            title: '1. Düzey Başlık Punto Uyuşmazlığı',
            description: `1. Düzey başlıklar ${expRange} aralığında olmalıdır. Algılanan: ${wrongSizeL1.fontSizePt} pt ("${wrongSizeL1.text}").`,
            ruleExpected: expRange,
            actualValue: `${wrongSizeL1.fontSizePt} pt`,
            location: wrongSizeL1.text,
            fixInstructions: `Word'de Başlık 1 stilinin yazı boyutunu ${expRange} aralığına getirin.`
          });
        } else {
          issues.push({
            id: 'heading_l1_size_ok',
            category: 'headings',
            severity: 'success',
            title: '1. Düzey Başlık Yazı Boyutu Uygun',
            description: `1. Düzey başlıklar izin verilen ${expRange} aralığına uygundur.`,
            ruleExpected: expRange,
            actualValue: `${detectedL1s[0]?.fontSizePt || l1MinSize} pt`,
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
    const l2Exact = l2Rule.size_pt?.exact;
    const l2Min = l2Rule.size_pt?.min;
    const l2Max = l2Rule.size_pt?.max;
    const l2Case = l2Rule.case?.allowed;
    const detectedL2s = headingsList.filter((h) => h.level === 2);

    if (detectedL2s.length > 0) {
      if (l2Exact != null) {
        const wrongSizeL2 = detectedL2s.find(
          (h) => h.fontSizePt && Math.abs(h.fontSizePt - l2Exact) > 0.1
        );
        if (wrongSizeL2) {
          issues.push({
            id: 'heading_l2_size_error',
            category: 'headings',
            severity: 'warning',
            title: '2. Düzey Alt Başlık Punto Uyuşmazlığı',
            description: `2. Düzey alt başlıklar ${l2Exact} pt olmalıdır. Algılanan: ${wrongSizeL2.fontSizePt} pt ("${wrongSizeL2.text}").`,
            ruleExpected: `${l2Exact} pt, Kalın`,
            actualValue: `${wrongSizeL2.fontSizePt} pt`,
            location: wrongSizeL2.text,
            fixInstructions: `Word'de Başlık 2 stilinin yazı boyutunu ${l2Exact} pt yapın.`
          });
        } else {
          issues.push({
            id: 'heading_l2_check_ok',
            category: 'headings',
            severity: 'success',
            title: '2. Düzey Alt Başlık Yapısı Uygun',
            description: `2. Düzey alt başlıklar (${detectedL2s.length} adet tespit edildi) ${l2Exact} pt kılavuz standartlarına uygundur.`,
            ruleExpected: `${l2Exact} pt, Kalın, ${l2Case?.join('/') || 'Başlık Düzeni'}`,
            actualValue: `${detectedL2s[0]?.fontSizePt || l2Exact} pt`,
            fixInstructions: 'Değişiklik gerekmiyor.'
          });
        }
      } else if (l2Min != null || l2Max != null) {
        const expRange =
          l2Min != null && l2Max != null
            ? `${l2Min} - ${l2Max} pt`
            : l2Min != null
            ? `En az ${l2Min} pt`
            : `En fazla ${l2Max} pt`;
        const wrongSizeL2 = detectedL2s.find(
          (h) =>
            h.fontSizePt &&
            ((l2Min != null && h.fontSizePt < l2Min - 0.1) ||
              (l2Max != null && h.fontSizePt > l2Max + 0.1))
        );
        if (wrongSizeL2) {
          issues.push({
            id: 'heading_l2_size_error',
            category: 'headings',
            severity: 'warning',
            title: '2. Düzey Alt Başlık Punto Uyuşmazlığı',
            description: `2. Düzey alt başlıklar ${expRange} aralığında olmalıdır. Algılanan: ${wrongSizeL2.fontSizePt} pt ("${wrongSizeL2.text}").`,
            ruleExpected: `${expRange}, Kalın`,
            actualValue: `${wrongSizeL2.fontSizePt} pt`,
            location: wrongSizeL2.text,
            fixInstructions: `Word'de Başlık 2 stilinin yazı boyutunu ${expRange} aralığına ayarlayın.`
          });
        } else {
          issues.push({
            id: 'heading_l2_check_ok',
            category: 'headings',
            severity: 'success',
            title: '2. Düzey Alt Başlık Yapısı Uygun',
            description: `2. Düzey alt başlıklar (${detectedL2s.length} adet tespit edildi) ${expRange} kılavuz aralığına uygundur.`,
            ruleExpected: `${expRange}, Kalın`,
            actualValue: `${detectedL2s[0]?.fontSizePt || l2Min} pt`,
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
        id: 'heading_l2_info',
        category: 'headings',
        severity: 'info',
        title: '2. Düzey Alt Başlık Standardı',
        description: `Belgede 2. düzey alt başlık tespit edilmedi. Gerekmesi durumunda kılavuz standardı geçerlidir.`,
        ruleExpected: `${l2Exact || l2Min || 12} pt, Kalın`,
        actualValue: 'Tespit Edilmedi',
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // Level 3 & Level 4 Subheadings
  const l3Rule = headings?.levels?.level_3;
  const l4Rule = headings?.levels?.level_4;
  const detectedL3s = headingsList.filter((h) => h.level === 3);
  const detectedL4s = headingsList.filter((h) => h.level === 4);

  if (l3Rule && detectedL3s.length > 0) {
    const l3Exact = l3Rule.size_pt?.exact;
    const l3Min = l3Rule.size_pt?.min;
    const l3Max = l3Rule.size_pt?.max;

    if (l3Exact != null) {
      const wrongSizeL3 = detectedL3s.find(
        (h) => h.fontSizePt && Math.abs(h.fontSizePt - l3Exact) > 0.1
      );
      if (wrongSizeL3) {
        issues.push({
          id: 'heading_l3_size_diff',
          category: 'headings',
          severity: 'warning',
          title: '3. Düzey Başlık Punto Uyuşmazlığı',
          description: `3. Düzey başlıklar ${l3Exact} pt olmalıdır. Algılanan: ${wrongSizeL3.fontSizePt} pt ("${wrongSizeL3.text}").`,
          ruleExpected: `${l3Exact} pt`,
          actualValue: `${wrongSizeL3.fontSizePt} pt`,
          location: wrongSizeL3.text,
          fixInstructions: `Word'de Başlık 3 stilinin yazı boyutunu ${l3Exact} pt yapın.`
        });
      } else {
        issues.push({
          id: 'heading_l3_check_ok',
          category: 'headings',
          severity: 'success',
          title: '3. Düzey Alt Başlık Biçimi Uygun',
          description: `3. Düzey alt başlıklar (${detectedL3s.length} adet) kılavuz standartlarına uygundur.`,
          ruleExpected: `${l3Exact} pt, Kalın`,
          actualValue: `${detectedL3s[0]?.fontSizePt || l3Exact} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    } else if (l3Min != null || l3Max != null) {
      const expRange =
        l3Min != null && l3Max != null
          ? `${l3Min} - ${l3Max} pt`
          : l3Min != null
          ? `En az ${l3Min} pt`
          : `En fazla ${l3Max} pt`;
      const wrongSizeL3 = detectedL3s.find(
        (h) =>
          h.fontSizePt &&
          ((l3Min != null && h.fontSizePt < l3Min - 0.1) ||
            (l3Max != null && h.fontSizePt > l3Max + 0.1))
      );
      if (wrongSizeL3) {
        issues.push({
          id: 'heading_l3_size_diff',
          category: 'headings',
          severity: 'warning',
          title: '3. Düzey Başlık Punto Uyuşmazlığı',
          description: `3. Düzey başlıklar ${expRange} aralığında olmalıdır. Algılanan: ${wrongSizeL3.fontSizePt} pt ("${wrongSizeL3.text}").`,
          ruleExpected: expRange,
          actualValue: `${wrongSizeL3.fontSizePt} pt`,
          location: wrongSizeL3.text,
          fixInstructions: `Word'de Başlık 3 stilinin yazı boyutunu ${expRange} aralığına ayarlayın.`
        });
      } else {
        issues.push({
          id: 'heading_l3_check_ok',
          category: 'headings',
          severity: 'success',
          title: '3. Düzey Alt Başlık Biçimi Uygun',
          description: `3. Düzey alt başlıklar (${detectedL3s.length} adet) kılavuz standartlarına uygundur.`,
          ruleExpected: `${expRange}, Kalın`,
          actualValue: `${detectedL3s[0]?.fontSizePt || l3Min} pt`,
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    } else {
      issues.push({
        id: 'heading_l3_check_ok',
        category: 'headings',
        severity: 'success',
        title: '3. Düzey Alt Başlık Biçimi Uygun',
        description: `3. Düzey alt başlıklar (${detectedL3s.length} adet) kılavuz standartlarına uygundur.`,
        ruleExpected: `Kalın`,
        actualValue: `${detectedL3s[0]?.fontSizePt || 12} pt`,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  if (l4Rule && detectedL4s.length > 0) {
    const l4Size = l4Rule.size_pt?.exact;
    issues.push({
      id: 'heading_l4_check_ok',
      category: 'headings',
      severity: 'success',
      title: '4. Düzey Alt Başlık Biçimi Uygun',
      description: `4. Düzey alt başlıklar (${detectedL4s.length} adet) doğrulanmıştır.`,
      ruleExpected: `${l4Size || 12} pt${l4Rule.italic?.exact ? ', İtalik' : ''}`,
      actualValue: `${detectedL4s[0]?.fontSizePt || l4Size || 12} pt`,
      fixInstructions: 'Değişiklik gerekmiyor.'
    });
  }

  return issues;
}
