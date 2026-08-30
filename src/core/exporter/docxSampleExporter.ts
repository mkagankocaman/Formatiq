import { Document, Packer, Paragraph, TextRun, AlignmentType, LineRuleType } from 'docx';
import { InstituteRules, SampleDocument } from '../../types/thesis';

export async function generateDocxBlob(
  sample: SampleDocument,
  rules?: InstituteRules
): Promise<Blob> {
  const leftMm =
    rules?.page_setup.margins_mm.left.exact ?? sample.simulatedStats.marginLeftMm ?? 30;
  const rightMm =
    rules?.page_setup.margins_mm.right.exact ?? sample.simulatedStats.marginRightMm ?? 25;
  const topMm =
    rules?.page_setup.margins_mm.top.exact ?? sample.simulatedStats.marginTopMm ?? 30;
  const bottomMm =
    rules?.page_setup.margins_mm.bottom.exact ?? sample.simulatedStats.marginBottomMm ?? 25;

  const leftTwips = Math.round(leftMm * 56.6929);
  const rightTwips = Math.round(rightMm * 56.6929);
  const topTwips = Math.round(topMm * 56.6929);
  const bottomTwips = Math.round(bottomMm * 56.6929);

  const fontName = sample.simulatedStats.fontFamily || 'Times New Roman';
  const fontSizeHalfPts = Math.round((sample.simulatedStats.fontSizePt || 12) * 2);

  const lines = sample.contentText.split('\n');
  const docChildren: Paragraph[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      docChildren.push(
        new Paragraph({
          spacing: { after: 120 }
        })
      );
      continue;
    }

    const isMainTitle =
      line.startsWith('T.C.') ||
      line.includes('ÜNİVERSİTESİ') ||
      line.includes('ENSTİTÜSÜ');
    const isSectionHeader =
      line.startsWith('BÖLÜM') ||
      line.startsWith('1. BÖLÜM') ||
      line.startsWith('2. BÖLÜM') ||
      line.startsWith('3. BÖLÜM') ||
      line === 'ÖZET' ||
      line === 'ABSTRACT' ||
      line === 'KAYNAKÇA' ||
      line === 'İÇİNDEKİLER' ||
      line === 'EKLER';
    const isSubHeader = /^([0-9]+\.[0-9]+)/.test(line);

    if (isMainTitle) {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 180, after: 120 },
          children: [
            new TextRun({
              text: line,
              bold: true,
              font: fontName,
              size: fontSizeHalfPts + 2
            })
          ]
        })
      );
    } else if (isSectionHeader) {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          pageBreakBefore: true,
          spacing: { before: 240, after: 180 },
          children: [
            new TextRun({
              text: line,
              bold: true,
              font: fontName,
              size: fontSizeHalfPts + 2
            })
          ]
        })
      );
    } else if (isSubHeader) {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { before: 180, after: 120 },
          children: [
            new TextRun({
              text: line,
              bold: true,
              font: fontName,
              size: fontSizeHalfPts
            })
          ]
        })
      );
    } else {
      docChildren.push(
        new Paragraph({
          alignment: AlignmentType.BOTH,
          spacing: {
            line: 360,
            lineRule: LineRuleType.AUTO,
            after: 120
          },
          children: [
            new TextRun({
              text: line,
              font: fontName,
              size: fontSizeHalfPts
            })
          ]
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: topTwips,
              bottom: bottomTwips,
              left: leftTwips,
              right: rightTwips
            }
          }
        },
        children: docChildren
      }
    ]
  });

  return await Packer.toBlob(doc);
}

export async function generateAndDownloadDocx(
  sample: SampleDocument,
  rules?: InstituteRules
): Promise<void> {
  const blob = await generateDocxBlob(sample, rules);
  const cleanFilename = sample.title
    .replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ_\- ]/g, '')
    .replace(/\s+/g, '_');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${cleanFilename}_Sablon.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
