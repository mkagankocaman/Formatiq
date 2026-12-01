import { DocumentRules, AuditIssue, DocumentAnalysisState } from '../../types/document';
import { isPageNumStyleAllowed } from './ruleNormalizer';

function formatPositionLabel(pos?: string): string {
  switch (pos) {
    case 'bottom_center':
      return 'Sayfa Altı Ortalı';
    case 'bottom_right':
      return 'Sayfa Altı Sağ';
    case 'bottom_left':
      return 'Sayfa Altı Sol';
    case 'top_center':
      return 'Sayfa Üstü Ortalı';
    case 'top_right':
      return 'Sayfa Üstü Sağ';
    case 'top_left':
      return 'Sayfa Üstü Sol';
    default:
      return pos || 'Belirsiz';
  }
}

export function checkPageNumbering(
  state: DocumentAnalysisState,
  rules: DocumentRules
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageNumbering = rules.page_numbering;
  const fileInfo = state.fileInfo;
  const detectedPn = fileInfo.pageNumbering;

  if (!pageNumbering) return issues;

  // 1. Page Number Position Check
  const expectedPos = pageNumbering.position?.allowed;
  if (expectedPos && expectedPos.length > 0) {
    const expectedPosLabel = expectedPos.map(formatPositionLabel).join(' veya ');
    const detectedPos = detectedPn?.position;

    if (!detectedPos) {
      issues.push({
        id: 'page_number_pos_unverified',
        category: 'page_numbering',
        severity: 'info',
        title: 'Sayfa Numarası Konumu (Manuel Kontrol)',
        description: `Belgede üstbilgi/altbilgi üzerinden sayfa numarası konumu otomatik doğrulanamadı. Belirlenen kurala göre sayfa numaraları '${expectedPosLabel}' konumunda olmalıdır.`,
        ruleExpected: expectedPosLabel,
        actualValue: 'Otomatik Doğrulanamadı – Manuel Kontrol Edin',
        fixInstructions:
          "Word'de: Ekle > Sayfa Numarası menüsünden sayfa numarası konumunun kurala uygun olduğunu kontrol edin."
      });
    } else {
      const isPosMatch = expectedPos.some(
        (p) =>
          p.toLowerCase().includes(detectedPos.toLowerCase()) ||
          detectedPos.toLowerCase().includes(p.toLowerCase())
      );

      if (!isPosMatch) {
        issues.push({
          id: 'page_number_pos_diff',
          category: 'page_numbering',
          severity: 'warning',
          title: 'Sayfa Numarası Konumu Uyuşmazlığı',
          description: `Sayfa numaraları ${expectedPosLabel} konumunda olmalıdır. Algılanan konum: ${formatPositionLabel(
            detectedPos
          )}.`,
          ruleExpected: expectedPosLabel,
          actualValue: formatPositionLabel(detectedPos),
          fixInstructions:
            "Word'de: Ekle > Sayfa Numarası > Sayfanın Altı / Üstü seçeneğinden doğru konumu belirleyin."
        });
      } else {
        issues.push({
          id: 'page_number_pos_ok',
          category: 'page_numbering',
          severity: 'success',
          title: 'Sayfa Numaralandırma Konumu Uygun',
          description: `Sayfa numaraları konumu (${formatPositionLabel(
            detectedPos
          )}) kural standardına uygundur.`,
          ruleExpected: expectedPosLabel,
          actualValue: formatPositionLabel(detectedPos),
          fixInstructions: 'Değişiklik gerekmiyor.'
        });
      }
    }
  }

  // 2. Page Number Style Check
  const expectedStyle = pageNumbering.style?.allowed;
  if (expectedStyle && expectedStyle.length > 0) {
    const detectedStyle = detectedPn?.style;
    if (!detectedStyle) {
      issues.push({
        id: 'page_number_style_unverified',
        category: 'page_numbering',
        severity: 'info',
        title: 'Sayfa Numarası Biçimi (Manuel Kontrol)',
        description: `Sayfa numarası biçimi (${expectedStyle.join(
          ', '
        )}) otomatik doğrulanamadı. Lütfen Word üzerinden kontrol edin.`,
        ruleExpected: expectedStyle.join(', '),
        actualValue: 'Otomatik Doğrulanamadı',
        fixInstructions: "Word'de: Ekle > Sayfa Numarası > Sayfa Numaralarını Biçimlendir adımını kontrol edin."
      });
    } else if (!isPageNumStyleAllowed(detectedStyle, expectedStyle)) {
      issues.push({
        id: 'page_number_style_diff',
        category: 'page_numbering',
        severity: 'warning',
        title: 'Sayfa Numarası Biçimi Uyuşmazlığı',
        description: `Sayfa numarası biçimi [${expectedStyle.join(
          ', '
        )}] olmalıdır. Algılanan: ${detectedStyle}.`,
        ruleExpected: expectedStyle.join(', '),
        actualValue: detectedStyle,
        fixInstructions: "Word'de: Sayfa Numaralarını Biçimlendir seçeneğinden doğru sayı biçimini seçin."
      });
    } else {
      issues.push({
        id: 'page_number_style_ok',
        category: 'page_numbering',
        severity: 'success',
        title: 'Sayfa Numarası Biçimi Uygun',
        description: `Sayfa numarası stili (${detectedStyle}) belirlenen kurala uygundur.`,
        ruleExpected: expectedStyle.join(', '),
        actualValue: detectedStyle,
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  // 3. Hide on First Page Check
  if (pageNumbering.hide_on_first_page?.exact === true) {
    if (detectedPn?.hasNumberOnFirstPage === true) {
      issues.push({
        id: 'page_number_first_page_warn',
        category: 'page_numbering',
        severity: 'warning',
        title: 'İlk Sayfada Sayfa Numarası Gizlenmeli',
        description:
          'Kural gereğince belgenin ilk sayfasında sayfa numarası görünmemelidir.',
        ruleExpected: 'İlk Sayfada Farklı (Gizli)',
        actualValue: 'İlk Sayfada Numara Görünüyor',
        fixInstructions:
          "Word'de: Üstbilgi/Altbilgi Araçları > 'İlk Sayfada Farklı' seçeneğini işaretleyin."
      });
    } else if (detectedPn?.hasNumberOnFirstPage === false) {
      issues.push({
        id: 'page_number_first_page_ok',
        category: 'page_numbering',
        severity: 'success',
        title: 'İlk Sayfada Sayfa Numarası Gizli',
        description: 'İlk sayfada sayfa numarası gizlenmiştir.',
        ruleExpected: 'İlk Sayfada Farklı (Gizli)',
        actualValue: 'İlk Sayfada Gizli',
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  } else if (pageNumbering.hide_on_first_page?.exact === false) {
    if (detectedPn?.hasNumberOnFirstPage === false) {
      issues.push({
        id: 'page_number_first_page_hidden_warn',
        category: 'page_numbering',
        severity: 'warning',
        title: 'İlk Sayfada Sayfa Numarası Gösterilmeli',
        description:
          'Kural gereğince belgenin ilk sayfasında da sayfa numarası görünmelidir.',
        ruleExpected: 'İlk Sayfada Göster',
        actualValue: 'İlk Sayfada Gizli',
        fixInstructions:
          "Word'de: Üstbilgi/Altbilgi Araçları > 'İlk Sayfada Farklı' seçeneğinin işaretini kaldırın."
      });
    } else if (detectedPn?.hasNumberOnFirstPage === true) {
      issues.push({
        id: 'page_number_first_page_shown_ok',
        category: 'page_numbering',
        severity: 'success',
        title: 'İlk Sayfada Sayfa Numarası Görünüyor',
        description: 'İlk sayfada sayfa numarası gösterilmektedir.',
        ruleExpected: 'İlk Sayfada Göster',
        actualValue: 'İlk Sayfada Görünüyor',
        fixInstructions: 'Değişiklik gerekmiyor.'
      });
    }
  }

  return issues;
}
