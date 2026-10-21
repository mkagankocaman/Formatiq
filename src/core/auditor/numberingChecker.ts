import { InstituteRules, AuditIssue, ThesisAnalysisState } from '../../types/thesis';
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
  state: ThesisAnalysisState,
  rules: InstituteRules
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
        description: `Belgede üstbilgi/altbilgi (footer/header) XML kaydı üzerinden sayfa numarası konumu otomatik doğrulanamadı. Kılavuza göre sayfa numaraları '${expectedPosLabel}' konumunda olmalıdır.`,
        ruleExpected: expectedPosLabel,
        actualValue: 'Otomatik Doğrulanamadı – Manuel Kontrol Edin',
        fixInstructions:
          "Word'de: Ekle > Sayfa Numarası menüsünden sayfa numarası konumunun kılavuza uygun olduğunu kontrol edin.",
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
            "Word'de: Ekle > Sayfa Numarası > Sayfanın Altı / Üstü seçeneğinden doğru konumu belirleyin.",
        });
      } else {
        issues.push({
          id: 'page_number_pos_ok',
          category: 'page_numbering',
          severity: 'success',
          title: 'Sayfa Numaralandırma Konumu Uygun',
          description: `Sayfa numaraları konumu (${formatPositionLabel(
            detectedPos
          )}) kılavuz standardına uygundur.`,
          ruleExpected: expectedPosLabel,
          actualValue: formatPositionLabel(detectedPos),
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  // 2. Preliminary Pages & Main Body Style Check (<w:pgNumType>)
  const prelimAllowed = pageNumbering.sections?.preliminary_pages?.style?.allowed;
  const mainAllowed = pageNumbering.sections?.main_body?.style?.allowed;

  if (prelimAllowed && prelimAllowed.length > 0) {
    const detectedPrelim = detectedPn?.preliminaryStyle;
    if (!detectedPrelim) {
      issues.push({
        id: 'page_number_prelim_unverified',
        category: 'page_numbering',
        severity: 'info',
        title: 'Ön Sayfa Numaralandırma Biçimi (Manuel Kontrol)',
        description:
          'Ön sayfalarda (Özet, Önsöz, İçindekiler) Romen rakamı (i, ii, iii) ve ana metinde Arap rakamı (1, 2, 3) ayrımı bölüm kesmeleri (w:pgNumType) üzerinden otomatik doğrulanamadı. Lütfen manuel kontrol edin.',
        ruleExpected: 'Ön Sayfalar: Romen (i, ii, iii) / Ana Metin: 1, 2, 3',
        actualValue: 'Otomatik Doğrulanamadı – Manuel Kontrol Edin',
        fixInstructions:
          "Word'de: Ön sayfalar ile Giriş bölümü arasına 'Düzen > Kesmeler > Sonraki Sayfa' bölüm kesmesi ekleyip sayfa numarası biçimini ayarlayın.",
      });
    } else if (!isPageNumStyleAllowed(detectedPrelim, prelimAllowed)) {
      issues.push({
        id: 'page_number_prelim_style_error',
        category: 'page_numbering',
        severity: 'warning',
        title: 'Ön Sayfa Numarası Biçimi Uyuşmazlığı',
        description: `Kılavuza göre ön sayfalar [${prelimAllowed.join(
          ', '
        )}] biçiminde numaralandırılmalıdır. Algılanan: ${detectedPrelim}.`,
        ruleExpected: prelimAllowed.join(', '),
        actualValue: detectedPrelim,
        fixInstructions:
          "Word'de: Ön bölümde Ekle > Sayfa Numarası > Sayfa Numaralarını Biçimlendir penceresinden küçük Romen rakamını (i, ii, iii) seçin.",
      });
    } else {
      const isMainOk =
        !mainAllowed ||
        !detectedPn?.mainBodyStyle ||
        isPageNumStyleAllowed(detectedPn.mainBodyStyle as any, mainAllowed);

      if (isMainOk) {
        issues.push({
          id: 'page_number_sections_ok',
          category: 'page_numbering',
          severity: 'success',
          title: 'Ön Sayfa ve Ana Metin Numaralandırma Biçimi Uygun',
          description:
            'Bölüm özelliklerinde (w:pgNumType) ön sayfalar için Romen rakamı ve ana metin için Arap rakamı ayrımı doğrulanmıştır.',
          ruleExpected: `${prelimAllowed.join(', ')} / ${mainAllowed?.join(', ') || 'arabic'}`,
          actualValue: `${detectedPrelim}${
            detectedPn?.mainBodyStyle ? ` / ${detectedPn.mainBodyStyle}` : ''
          }`,
          fixInstructions: 'Değişiklik gerekmiyor.',
        });
      }
    }
  }

  return issues;
}
