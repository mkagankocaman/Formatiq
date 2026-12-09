import { DocumentRules, AuditIssue, DocumentAnalysisState } from '../../types/document';
import { isPageNumStyleAllowed, normalizePageNumStyle } from './ruleNormalizer';
import { AuditLocale } from './distributionFormatter';

function formatPositionLabel(pos?: string, locale: AuditLocale = 'tr'): string {
  const isEn = locale === 'en';
  switch (pos) {
    case 'bottom_center':
      return isEn ? 'Bottom Center' : 'Sayfa Altı Ortalı';
    case 'bottom_right':
      return isEn ? 'Bottom Right' : 'Sayfa Altı Sağ';
    case 'bottom_left':
      return isEn ? 'Bottom Left' : 'Sayfa Altı Sol';
    case 'top_center':
      return isEn ? 'Top Center' : 'Sayfa Üstü Ortalı';
    case 'top_right':
      return isEn ? 'Top Right' : 'Sayfa Üstü Sağ';
    case 'top_left':
      return isEn ? 'Top Left' : 'Sayfa Üstü Sol';
    default:
      return pos || (isEn ? 'Unspecified' : 'Belirsiz');
  }
}

function formatStyleLabel(style: string, locale: AuditLocale = 'tr'): string {
  if (locale !== 'en') return style;
  const norm = normalizePageNumStyle(style);
  switch (norm) {
    case 'arabic':
      return 'Arabic (1, 2, 3)';
    case 'roman_lowercase':
      return 'Lowercase Roman (i, ii, iii)';
    case 'roman_uppercase':
      return 'Uppercase Roman (I, II, III)';
    case 'roman_any':
      return 'Roman (i, ii / I, II)';
    default:
      return style;
  }
}

export function checkPageNumbering(
  state: DocumentAnalysisState,
  rules: DocumentRules,
  locale: AuditLocale = 'tr'
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const pageNumbering = rules.page_numbering;
  const fileInfo = state.fileInfo;
  const detectedPn = fileInfo.pageNumbering;
  const isEn = locale === 'en';

  if (!pageNumbering) return issues;

  // 1. Page Number Position Check
  const expectedPos = pageNumbering.position?.allowed;
  if (expectedPos && expectedPos.length > 0) {
    const expectedPosLabel = expectedPos
      .map((p) => formatPositionLabel(p, locale))
      .join(isEn ? ' or ' : ' veya ');
    const detectedPos = detectedPn?.position;

    if (!detectedPos) {
      issues.push({
        id: 'page_number_pos_unverified',
        category: 'page_numbering',
        severity: 'info',
        title: isEn
          ? 'Page Number Position (Manual Check)'
          : 'Sayfa Numarası Konumu (Manuel Kontrol)',
        description: isEn
          ? `Page number position could not be automatically verified from headers/footers. According to the rule, page numbers should be placed at '${expectedPosLabel}'.`
          : `Belgede üstbilgi/altbilgi üzerinden sayfa numarası konumu otomatik doğrulanamadı. Belirlenen kurala göre sayfa numaraları '${expectedPosLabel}' konumunda olmalıdır.`,
        ruleExpected: expectedPosLabel,
        actualValue: isEn
          ? 'Could Not Auto-Verify – Check Manually'
          : 'Otomatik Doğrulanamadı – Manuel Kontrol Edin',
        fixInstructions: isEn
          ? "In Word: go to Insert > Page Number and verify that the page number position matches the rule."
          : "Word'de: Ekle > Sayfa Numarası menüsünden sayfa numarası konumunun kurala uygun olduğunu kontrol edin.",
      });
    } else {
      const isPosMatch = expectedPos.some(
        (p) =>
          p.toLowerCase().includes(detectedPos.toLowerCase()) ||
          detectedPos.toLowerCase().includes(p.toLowerCase())
      );
      const detectedPosLabel = formatPositionLabel(detectedPos, locale);

      if (!isPosMatch) {
        issues.push({
          id: 'page_number_pos_diff',
          category: 'page_numbering',
          severity: 'warning',
          title: isEn
            ? 'Page Number Position Mismatch'
            : 'Sayfa Numarası Konumu Uyuşmazlığı',
          description: isEn
            ? `Page numbers must be positioned at ${expectedPosLabel}. Detected position: ${detectedPosLabel}.`
            : `Sayfa numaraları ${expectedPosLabel} konumunda olmalıdır. Algılanan konum: ${detectedPosLabel}.`,
          ruleExpected: expectedPosLabel,
          actualValue: detectedPosLabel,
          fixInstructions: isEn
            ? "In Word: go to Insert > Page Number > Top / Bottom of Page and select the required position."
            : "Word'de: Ekle > Sayfa Numarası > Sayfanın Altı / Üstü seçeneğinden doğru konumu belirleyin.",
        });
      } else {
        issues.push({
          id: 'page_number_pos_ok',
          category: 'page_numbering',
          severity: 'success',
          title: isEn
            ? 'Page Number Position Compliant'
            : 'Sayfa Numaralandırma Konumu Uygun',
          description: isEn
            ? `Page number position (${detectedPosLabel}) matches the configured rule.`
            : `Sayfa numaraları konumu (${detectedPosLabel}) kural standardına uygundur.`,
          ruleExpected: expectedPosLabel,
          actualValue: detectedPosLabel,
          fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // 2. Page Number Style Check
  const expectedStyle = pageNumbering.style?.allowed;
  if (expectedStyle && expectedStyle.length > 0) {
    const expectedStyleLabel = expectedStyle.map((s) => formatStyleLabel(s, locale)).join(', ');
    const detectedStyle = detectedPn?.style;
    const detectedStyleLabel = detectedStyle ? formatStyleLabel(detectedStyle, locale) : '';

    if (!detectedStyle) {
      issues.push({
        id: 'page_number_style_unverified',
        category: 'page_numbering',
        severity: 'info',
        title: isEn
          ? 'Page Number Style (Manual Check)'
          : 'Sayfa Numarası Biçimi (Manuel Kontrol)',
        description: isEn
          ? `Page number format (${expectedStyleLabel}) could not be automatically verified. Please check in Word.`
          : `Sayfa numarası biçimi (${expectedStyleLabel}) otomatik doğrulanamadı. Lütfen Word üzerinden kontrol edin.`,
        ruleExpected: expectedStyleLabel,
        actualValue: isEn ? 'Could Not Auto-Verify' : 'Otomatik Doğrulanamadı',
        fixInstructions: isEn
          ? "In Word: check Insert > Page Number > Format Page Numbers."
          : "Word'de: Ekle > Sayfa Numarası > Sayfa Numaralarını Biçimlendir adımını kontrol edin.",
      });
    } else if (!isPageNumStyleAllowed(detectedStyle, expectedStyle)) {
      issues.push({
        id: 'page_number_style_diff',
        category: 'page_numbering',
        severity: 'warning',
        title: isEn ? 'Page Number Style Mismatch' : 'Sayfa Numarası Biçimi Uyuşmazlığı',
        description: isEn
          ? `Page number style must be [${expectedStyleLabel}]. Detected: ${detectedStyleLabel}.`
          : `Sayfa numarası biçimi [${expectedStyleLabel}] olmalıdır. Algılanan: ${detectedStyleLabel}.`,
        ruleExpected: expectedStyleLabel,
        actualValue: detectedStyleLabel,
        fixInstructions: isEn
          ? "In Word: open Format Page Numbers and select the required number format."
          : "Word'de: Sayfa Numaralarını Biçimlendir seçeneğinden doğru sayı biçimini seçin.",
      });
    } else {
      issues.push({
        id: 'page_number_style_ok',
        category: 'page_numbering',
        severity: 'success',
        title: isEn ? 'Page Number Style Compliant' : 'Sayfa Numarası Biçimi Uygun',
        description: isEn
          ? `Page number style (${detectedStyleLabel}) complies with the configured rule.`
          : `Sayfa numarası stili (${detectedStyleLabel}) belirlenen kurala uygundur.`,
        ruleExpected: expectedStyleLabel,
        actualValue: detectedStyleLabel,
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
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
        title: isEn
          ? 'Page Number Should Be Hidden on First Page'
          : 'İlk Sayfada Sayfa Numarası Gizlenmeli',
        description: isEn
          ? 'According to the rule, the page number must not appear on the first page.'
          : 'Kural gereğince belgenin ilk sayfasında sayfa numarası görünmemelidir.',
        ruleExpected: isEn
          ? 'Hidden on First Page (Different First Page)'
          : 'İlk Sayfada Farklı (Gizli)',
        actualValue: isEn ? 'Visible on First Page' : 'İlk Sayfada Numara Görünüyor',
        fixInstructions: isEn
          ? "In Word: go to Header & Footer Tools and check 'Different First Page'."
          : "Word'de: Üstbilgi/Altbilgi Araçları > 'İlk Sayfada Farklı' seçeneğini işaretleyin.",
      });
    } else if (detectedPn?.hasNumberOnFirstPage === false) {
      issues.push({
        id: 'page_number_first_page_ok',
        category: 'page_numbering',
        severity: 'success',
        title: isEn
          ? 'Page Number Hidden on First Page'
          : 'İlk Sayfada Sayfa Numarası Gizli',
        description: isEn
          ? 'The page number is hidden on the first page.'
          : 'İlk sayfada sayfa numarası gizlenmiştir.',
        ruleExpected: isEn
          ? 'Hidden on First Page (Different First Page)'
          : 'İlk Sayfada Farklı (Gizli)',
        actualValue: isEn ? 'Hidden on First Page' : 'İlk Sayfada Gizli',
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    }
  } else if (pageNumbering.hide_on_first_page?.exact === false) {
    if (detectedPn?.hasNumberOnFirstPage === false) {
      issues.push({
        id: 'page_number_first_page_hidden_warn',
        category: 'page_numbering',
        severity: 'warning',
        title: isEn
          ? 'Page Number Should Be Shown on First Page'
          : 'İlk Sayfada Sayfa Numarası Gösterilmeli',
        description: isEn
          ? 'According to the rule, the page number must also be visible on the first page.'
          : 'Kural gereğince belgenin ilk sayfasında da sayfa numarası görünmelidir.',
        ruleExpected: isEn ? 'Show on First Page' : 'İlk Sayfada Göster',
        actualValue: isEn ? 'Hidden on First Page' : 'İlk Sayfada Gizli',
        fixInstructions: isEn
          ? "In Word: go to Header & Footer Tools and uncheck 'Different First Page'."
          : "Word'de: Üstbilgi/Altbilgi Araçları > 'İlk Sayfada Farklı' seçeneğinin işaretini kaldırın.",
      });
    } else if (detectedPn?.hasNumberOnFirstPage === true) {
      issues.push({
        id: 'page_number_first_page_shown_ok',
        category: 'page_numbering',
        severity: 'success',
        title: isEn
          ? 'Page Number Visible on First Page'
          : 'İlk Sayfada Sayfa Numarası Görünüyor',
        description: isEn
          ? 'The page number is displayed on the first page.'
          : 'İlk sayfada sayfa numarası gösterilmektedir.',
        ruleExpected: isEn ? 'Show on First Page' : 'İlk Sayfada Göster',
        actualValue: isEn ? 'Visible on First Page' : 'İlk Sayfada Görünüyor',
        fixInstructions: isEn ? 'No changes needed.' : 'Değişiklik gerekmiyor.',
      });
    }
  }

  return issues;
}
