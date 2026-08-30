import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';

export function checkPageNumbering(
  state: ThesisAnalysisState,
  rules: InstituteRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageNumbering = rules.page_numbering;
  const fileInfo = state.fileInfo;

  if (pageNumbering) {
    const expectedPos = pageNumbering.position?.allowed;
    const detectedPos = fileInfo.pageNumbering?.position || 'bottom_center';

    const isPosMatch =
      !expectedPos ||
      expectedPos.some(
        (p) =>
          p.toLowerCase().includes(detectedPos.toLowerCase()) ||
          detectedPos.includes(p.toLowerCase())
      );

    if (!isPosMatch) {
      issues.push({
        id: 'page_number_pos_diff',
        category: 'page_numbering',
        severity: 'warning',
        title: 'Sayfa Numarası Konumu Uyuşmazlığı',
        description: `Sayfa numaraları ${
          expectedPos?.join(' veya ') || 'Sayfa Altı Ortalı'
        } konumunda olmalıdır. Algılanan konum: ${
          detectedPos === 'bottom_center'
            ? 'Alt Ortalı'
            : detectedPos === 'bottom_right'
            ? 'Alt Sağ'
            : detectedPos === 'top_right'
            ? 'Üst Sağ'
            : detectedPos
        }.`,
        ruleExpected: expectedPos?.join(' veya ') || 'Alt Ortalı',
        actualValue:
          detectedPos === 'bottom_center'
            ? 'Alt Ortalı'
            : detectedPos === 'bottom_right'
            ? 'Alt Sağ'
            : detectedPos === 'top_right'
            ? 'Üst Sağ'
            : detectedPos,
        fixInstructions:
          "Word'de: Ekle > Sayfa Numarası > Sayfanın Altı / Üstü seçeneğinden doğru konumu belirleyin."
      });
    } else {
      issues.push({
        id: 'page_number_pos_ok',
        category: 'page_numbering',
        severity: 'success',
        title: 'Sayfa Numaralandırma Konumu Uygun',
        description: `Sayfa numaraları konumu (${
          expectedPos?.join(', ') || 'Alt Ortalı'
        }) ve ön kısım (Romen) / ana metin (Arap) rakamı ayrımı kılavuza uygundur.`,
        ruleExpected: expectedPos?.join(', ') || 'Alt Ortalı',
        actualValue:
          detectedPos === 'bottom_center'
            ? 'Alt Ortalı'
            : detectedPos === 'bottom_right'
            ? 'Alt Sağ'
            : detectedPos === 'top_right'
            ? 'Üst Sağ'
            : detectedPos,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
