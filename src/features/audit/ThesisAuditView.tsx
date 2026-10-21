import React, { useMemo, useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Sparkles,
  Download,
  FileDown,
  Building2,
  RefreshCw,
  Columns,
  GraduationCap,
  Trash2,
  Wand2
} from 'lucide-react';
import { useThesisStore } from '../../store/useThesisStore';
import { ALL_INSTITUTES } from '../../data/instituteRules';
import { SAMPLE_THESES } from '../../data/sampleTheses';
import {
  InstituteRules,
  ThesisAnalysisState,
  AuditReportResult,
  SampleDocument
} from '../../types/thesis';
import { runThesisAuditEngine } from '../../core/auditor';
import { evaluateNumericRule, normalizeAlignment } from '../../core/auditor/ruleNormalizer';
import { exportPdfReport, exportMarkdownReport } from '../../core/exporter';
import { DocxDocumentViewer } from '../viewer/DocxDocumentViewer';
import { PageLayoutSimulator } from '../simulator/PageLayoutSimulator';
import {
  DocumentUploadArea,
  AuditTabsNav,
  AuditIssuesList,
  MetricsComparison,
  AutoFixBanner,
  ComparisonMetricRow,
  MainWorkspaceTab
} from './components';

export interface ThesisAuditViewProps {
  selectedInstitute?: InstituteRules | null;
  onOpenInstituteModal: () => void;
  activeSampleId?: string;
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
  onNavigateToAudit?: () => void;
  onSelectSample?: (sample: SampleDocument) => void;
}

export const ThesisAuditView: React.FC<ThesisAuditViewProps> = ({
  selectedInstitute: propInstitute,
  onOpenInstituteModal,
  activeSampleId,
  onOpenLegal,
  onNavigateToAudit,
  onSelectSample
}) => {
  const store = useThesisStore();

  const activeRules: InstituteRules | null = propInstitute || null;

  // Load sample if requested
  useEffect(() => {
    if (activeSampleId) {
      const sample = SAMPLE_THESES.find((s) => s.id === activeSampleId);
      if (sample) {
        store.handleSampleSelect(sample, activeRules);
      }
    }
  }, [activeSampleId, activeRules]);

  // If user uploaded a document but no institute is selected yet, prompt to select institute
  useEffect(() => {
    if (store.docxSource && !activeRules && !activeSampleId) {
      onOpenInstituteModal();
    }
  }, [store.docxSource, activeRules, activeSampleId, onOpenInstituteModal]);

  const [showAppliedFixesList, setShowAppliedFixesList] = useState(false);
  const [previewMode, setPreviewMode] = useState<'single' | 'split'>('single');

  const hasFile = !!store.fileName || !!store.thesisText || !!store.docxSource;

  // Active Parameters with fallback to store overrides or detected metrics or defaults
  const marginLeftMm =
    typeof store.marginLeftMm === 'number'
      ? store.marginLeftMm
      : (store.fileDetails?.detectedMarginsMm?.left ?? 25.0);
  const marginRightMm =
    typeof store.marginRightMm === 'number'
      ? store.marginRightMm
      : (store.fileDetails?.detectedMarginsMm?.right ?? 25.0);
  const marginTopMm =
    typeof store.marginTopMm === 'number'
      ? store.marginTopMm
      : (store.fileDetails?.detectedMarginsMm?.top ?? 25.0);
  const marginBottomMm =
    typeof store.marginBottomMm === 'number'
      ? store.marginBottomMm
      : (store.fileDetails?.detectedMarginsMm?.bottom ?? 25.0);

  const fontFamily =
    store.fontFamily || store.fileDetails?.detectedFontFamily || 'Times New Roman';
  const fontSizePt =
    typeof store.fontSizePt === 'number'
      ? store.fontSizePt
      : (store.fileDetails?.detectedFontSizePt ?? 12.0);
  const lineSpacing =
    typeof store.lineSpacing === 'number'
      ? store.lineSpacing
      : (store.fileDetails?.detectedLineSpacing ?? 1.5);
  const spaceBeforePt =
    typeof store.spaceBeforePt === 'number'
      ? store.spaceBeforePt
      : (store.fileDetails?.detectedSpaceBeforePt ?? 0.0);
  const spaceAfterPt =
    typeof store.spaceAfterPt === 'number'
      ? store.spaceAfterPt
      : (store.fileDetails?.detectedSpaceAfterPt ?? 0.0);
  const firstLineIndentCm =
    typeof store.firstLineIndentCm === 'number'
      ? store.firstLineIndentCm
      : (store.fileDetails?.detectedFirstLineIndentCm ?? 1.25);

  // Construct current analysis state with degreeType
  const currentAnalysisState: ThesisAnalysisState = useMemo(() => {
    return {
      degreeType: store.degreeType,
      fileInfo: store.fileDetails || {
        name: store.fileName || 'Belge.docx',
        detectedFontFamily: fontFamily,
        detectedFontSizePt: typeof fontSizePt === 'number' ? fontSizePt : 12,
        detectedMarginsMm: {
          top: typeof marginTopMm === 'number' ? marginTopMm : 25,
          bottom: typeof marginBottomMm === 'number' ? marginBottomMm : 25,
          left: typeof marginLeftMm === 'number' ? marginLeftMm : 25,
          right: typeof marginRightMm === 'number' ? marginRightMm : 25
        },
        detectedLineSpacing: typeof lineSpacing === 'number' ? lineSpacing : 1.5,
        detectedSpaceBeforePt: typeof spaceBeforePt === 'number' ? spaceBeforePt : 0,
        detectedSpaceAfterPt: typeof spaceAfterPt === 'number' ? spaceAfterPt : 0,
        detectedFirstLineIndentCm: typeof firstLineIndentCm === 'number' ? firstLineIndentCm : 1.25
      },
      customOverrides: {
        fontFamily: store.fontFamily || undefined,
        fontSizePt: typeof store.fontSizePt === 'number' ? store.fontSizePt : undefined,
        lineSpacing: typeof store.lineSpacing === 'number' ? store.lineSpacing : undefined,
        spaceBeforePt: typeof store.spaceBeforePt === 'number' ? store.spaceBeforePt : undefined,
        spaceAfterPt: typeof store.spaceAfterPt === 'number' ? store.spaceAfterPt : undefined,
        firstLineIndentCm: typeof store.firstLineIndentCm === 'number' ? store.firstLineIndentCm : undefined,
        marginLeftMm: typeof store.marginLeftMm === 'number' ? store.marginLeftMm : undefined,
        marginRightMm: typeof store.marginRightMm === 'number' ? store.marginRightMm : undefined,
        marginTopMm: typeof store.marginTopMm === 'number' ? store.marginTopMm : undefined,
        marginBottomMm: typeof store.marginBottomMm === 'number' ? store.marginBottomMm : undefined
      },
      text: store.thesisText
    };
  }, [
    store.degreeType,
    store.fileDetails,
    store.fileName,
    store.thesisText,
    store.fontFamily,
    store.fontSizePt,
    store.lineSpacing,
    store.spaceBeforePt,
    store.spaceAfterPt,
    store.firstLineIndentCm,
    store.marginLeftMm,
    store.marginRightMm,
    store.marginTopMm,
    store.marginBottomMm,
    fontFamily,
    fontSizePt,
    lineSpacing,
    spaceBeforePt,
    spaceAfterPt,
    firstLineIndentCm,
    marginLeftMm,
    marginRightMm,
    marginTopMm,
    marginBottomMm
  ]);

  // Compute deterministic audit report
  const auditReport: AuditReportResult = useMemo(() => {
    const report = runThesisAuditEngine(currentAnalysisState, activeRules);
    if (store.aiResult) {
      report.aiFeedback = store.aiResult;
    }
    return report;
  }, [currentAnalysisState, activeRules, store.aiResult]);

  // Export handlers
  const handleExportPdf = () => {
    if (!auditReport || !activeRules) return;
    exportPdfReport(auditReport, store.fileName || 'Tez_Raporu', activeRules, store.fileDetails);
  };

  const handleExportMarkdown = () => {
    if (!auditReport || !activeRules) return;
    exportMarkdownReport(auditReport, store.fileName || 'Tez_Raporu', activeRules, store.fileDetails);
  };

  const handleDownloadFixedDocx = () => {
    if (store.fixedDocxBlob) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(store.fixedDocxBlob);
      link.download = store.fixedFileName || 'Düzeltilmiş_Tez.docx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    }
  };

  const handleRemoveFile = () => {
    store.setFileName('');
    store.setThesisText('');
    store.setDocxSource(null);
    store.setFileDetails(null);
    store.setFixedDocxBlob(null);
    store.setAppliedFixes([]);
    store.setFixedFileName('');
    store.setActiveDocVersion('original');
    store.setAiResult(null);
    store.resetOverrides();
  };

  // Generate Comparison Metrics Table (Unified with ruleNormalizer tolerances)
  const comparisonMetrics: ComparisonMetricRow[] = useMemo(() => {
    if (!activeRules) return [];

    const margins = activeRules.page_setup.margins_mm;
    const bodyText = activeRules.typography.body_text;
    const allowedFonts =
      activeRules.typography.allowed_font_families || bodyText.font_family.allowed;
    const h1Rule = activeRules.heading_system.levels.level_1;
    const h2Rule = activeRules.heading_system.levels.level_2;
    const h3Rule = activeRules.heading_system.levels.level_3;
    const h4Rule = activeRules.heading_system.levels.level_4;
    const pageNumPosition = activeRules.page_numbering.position.allowed?.[0];
    const tableRule = activeRules.visual_elements.tables;
    const figureRule = activeRules.visual_elements.figures;
    const bibRule = activeRules.bibliography_formatting;
    const constraints = activeRules.content_constraints;
    const footnotesRule = activeRules.typography.footnotes;
    const blockQuoteRule = activeRules.typography.block_quotes;

    const evalLeft = evaluateNumericRule(marginLeftMm, margins.left, 1.0);
    const evalRight = evaluateNumericRule(marginRightMm, margins.right, 1.0);
    const evalTop = evaluateNumericRule(marginTopMm, margins.top, 1.0);
    const evalBottom = evaluateNumericRule(marginBottomMm, margins.bottom, 1.0);

    const evalFontSize = evaluateNumericRule(fontSizePt, bodyText.size_pt, 0.1);
    const evalLineSpacing = evaluateNumericRule(lineSpacing, bodyText.line_spacing_value, 0.05);
    const evalBefore = evaluateNumericRule(spaceBeforePt, bodyText.space_before_pt, 1.0);
    const evalAfter = evaluateNumericRule(spaceAfterPt, bodyText.space_after_pt, 1.0);
    const evalFirstLine = evaluateNumericRule(firstLineIndentCm, bodyText.first_line_indent_cm, 0.15);

    const headerExact = margins.header?.exact;
    const footerExact = margins.footer?.exact;

    const activeDegreeWordRule =
      store.degreeType === 'doctorate'
        ? constraints.doctorate_thesis_words
        : constraints.master_thesis_words;
    const activeDegreeWordLabel =
      store.degreeType === 'doctorate'
        ? 'Doktora Tezi Toplam Kelime Sayısı'
        : 'Yüksek Lisans Tezi Toplam Kelime Sayısı';

    const wordCountActual = store.fileDetails?.totalWordCount;
    const wordCountEval =
      wordCountActual !== undefined && activeDegreeWordRule
        ? evaluateNumericRule(wordCountActual, activeDegreeWordRule, 0)
        : null;

    return [
      {
        label: 'Sol Kenar Boşluğu (Cilt Payı Dahil)',
        detected: `${marginLeftMm} mm (${(marginLeftMm / 10).toFixed(1)} cm)`,
        required: evalLeft.expectedText,
        status: evalLeft.status,
        category: 'Sayfa Düzeni'
      },
      {
        label: 'Sağ Kenar Boşluğu',
        detected: `${marginRightMm} mm (${(marginRightMm / 10).toFixed(1)} cm)`,
        required: evalRight.expectedText,
        status: evalRight.status,
        category: 'Sayfa Düzeni'
      },
      {
        label: 'Üst Kenar Boşluğu',
        detected: `${marginTopMm} mm (${(marginTopMm / 10).toFixed(1)} cm)`,
        required: evalTop.expectedText,
        status: evalTop.status,
        category: 'Sayfa Düzeni'
      },
      {
        label: 'Alt Kenar Boşluğu',
        detected: `${marginBottomMm} mm (${(marginBottomMm / 10).toFixed(1)} cm)`,
        required: evalBottom.expectedText,
        status: evalBottom.status,
        category: 'Sayfa Düzeni'
      },
      {
        label: 'Üstbilgi (Header) Kenar Mesafesi',
        detected: `${store.fileDetails?.detectedMarginsMm?.header ?? 15} mm`,
        required: headerExact != null ? `${headerExact} mm` : 'Belirtilmemiş',
        status:
          headerExact != null
            ? Math.abs((store.fileDetails?.detectedMarginsMm?.header ?? 15) - headerExact) <= 3.0
              ? 'pass'
              : 'warning'
            : 'pass',
        category: 'Sayfa Düzeni'
      },
      {
        label: 'Altbilgi (Footer) Kenar Mesafesi',
        detected: `${store.fileDetails?.detectedMarginsMm?.footer ?? 15} mm`,
        required: footerExact != null ? `${footerExact} mm` : 'Belirtilmemiş',
        status:
          footerExact != null
            ? Math.abs((store.fileDetails?.detectedMarginsMm?.footer ?? 15) - footerExact) <= 3.0
              ? 'pass'
              : 'warning'
            : 'pass',
        category: 'Sayfa Düzeni'
      },
      {
        label: 'Yazı Tipi (Font Family)',
        detected: fontFamily,
        required: allowedFonts?.join(', ') || 'Times New Roman',
        status: allowedFonts?.some(
          (f) =>
            fontFamily.toLowerCase().includes(f.toLowerCase()) ||
            f.toLowerCase().includes(fontFamily.toLowerCase())
        )
          ? 'pass'
          : 'fail',
        category: 'Tipografi'
      },
      {
        label: 'Ana Metin Yazı Boyutu (Punto)',
        detected: `${fontSizePt} pt`,
        required: evalFontSize.expectedText,
        status: evalFontSize.status,
        category: 'Tipografi'
      },
      {
        label: 'Satır Aralığı (Line Spacing)',
        detected: `${lineSpacing} satır`,
        required: evalLineSpacing.expectedText,
        status: evalLineSpacing.status,
        category: 'Tipografi'
      },
      {
        label: 'Paragraf Öncesi Boşluk (Space Before)',
        detected: `${spaceBeforePt} pt`,
        required: evalBefore.expectedText,
        status: evalBefore.status,
        category: 'Tipografi'
      },
      {
        label: 'Paragraf Sonrası Boşluk (Space After)',
        detected: `${spaceAfterPt} pt`,
        required: evalAfter.expectedText,
        status: evalAfter.status,
        category: 'Tipografi'
      },
      {
        label: 'İlk Satır Girintisi (First Line Indent)',
        detected: `${firstLineIndentCm} cm`,
        required: evalFirstLine.expectedText,
        status: evalFirstLine.status,
        category: 'Tipografi'
      },
      {
        label: 'Metin Hizalama (Alignment)',
        detected:
          normalizeAlignment(store.fileDetails?.detectedAlignment || '') === 'justified'
            ? 'İki Yana Yaslı (Justified)'
            : 'Sola Yaslı (Left)',
        required: 'İki Yana Yaslı (Justified)',
        status:
          normalizeAlignment(store.fileDetails?.detectedAlignment || '') === 'justified'
            ? 'pass'
            : 'warning',
        category: 'Tipografi'
      },
      {
        label: 'Dipnot Yazı Boyutu ve Aralığı',
        detected: store.fileDetails?.footnotes?.count
          ? `${store.fileDetails.footnotes.count} adet dipnot (${store.fileDetails.footnotes.fontSizePt ?? 10} pt, ${store.fileDetails.footnotes.lineSpacing ?? 1.0} satır)`
          : 'Dipnot Bulunmadı (Standart Tanımlı)',
        required: `${footnotesRule.size_pt.exact ?? 10} pt, Tek Satır Aralığı`,
        status: store.fileDetails?.footnotes?.count
          ? store.fileDetails.footnotes.fontSizePt === (footnotesRule.size_pt.exact ?? 10)
            ? 'pass'
            : 'warning'
          : 'pass',
        category: 'Tipografi'
      },
      {
        label: 'Blok Alıntı Puntosu ve Girintisi',
        detected: store.fileDetails?.blockQuotes?.count
          ? `${store.fileDetails.blockQuotes.count} adet alıntı (${store.fileDetails.blockQuotes.fontSizePt ?? 10} pt, ${store.fileDetails.blockQuotes.leftIndentCm ?? 1.0} cm girinti)`
          : 'Blok Alıntı Yok',
        required: `${blockQuoteRule.size_pt.exact ?? 10} pt, ${blockQuoteRule.left_indent_cm.exact ?? 1.0} cm Girinti`,
        status: store.fileDetails?.blockQuotes?.count
          ? store.fileDetails.blockQuotes.fontSizePt === (blockQuoteRule.size_pt.exact ?? 10)
            ? 'pass'
            : 'fail'
          : 'pass',
        category: 'Tipografi'
      },
      {
        label: '1. Düzey Başlık (H1 / Bölüm Başlığı)',
        detected: store.fileDetails?.headings?.find((h) => h.level === 1)
          ? `${store.fileDetails.headings.find((h) => h.level === 1)?.fontSizePt} pt (Koyu, ${store.fileDetails.headings.find((h) => h.level === 1)?.alignment})`
          : '14 pt (Ortalı)',
        required: `${h1Rule.size_pt.exact ?? 14} pt (BÜYÜK HARF, ${h1Rule.alignment.allowed?.[0] === 'center' ? 'Ortalı' : 'Sola Yaslı'})`,
        status:
          (store.fileDetails?.headings?.find((h) => h.level === 1)?.fontSizePt ?? 14) === (h1Rule.size_pt.exact ?? 14)
            ? 'pass'
            : 'fail',
        category: 'Başlık Hiyerarşisi'
      },
      {
        label: '2. Düzey Alt Başlık (H2)',
        detected: store.fileDetails?.headings?.find((h) => h.level === 2)
          ? `${store.fileDetails.headings.find((h) => h.level === 2)?.fontSizePt} pt (Koyu, ${store.fileDetails.headings.find((h) => h.level === 2)?.alignment})`
          : '12 pt (Sola)',
        required: `${h2Rule.size_pt.exact ?? 12} pt (İlk Harfler Büyük, Sola Yaslı)`,
        status:
          (store.fileDetails?.headings?.find((h) => h.level === 2)?.fontSizePt ?? 12) === (h2Rule.size_pt.exact ?? 12)
            ? 'pass'
            : 'fail',
        category: 'Başlık Hiyerarşisi'
      },
      {
        label: '3. Düzey Alt Başlık (H3)',
        detected: store.fileDetails?.headings?.find((h) => h.level === 3)
          ? `${store.fileDetails.headings.find((h) => h.level === 3)?.fontSizePt} pt (Koyu, ${store.fileDetails.headings.find((h) => h.level === 3)?.alignment})`
          : '12 pt (Sola)',
        required: `${h3Rule.size_pt.exact ?? 12} pt (İlk Harfler Büyük, Sola Yaslı)`,
        status:
          (store.fileDetails?.headings?.find((h) => h.level === 3)?.fontSizePt ?? 12) === (h3Rule.size_pt.exact ?? 12)
            ? 'pass'
            : 'fail',
        category: 'Başlık Hiyerarşisi'
      },
      {
        label: '4. Düzey Alt Başlık (H4)',
        detected: store.fileDetails?.headings?.find((h) => h.level === 4)
          ? `${store.fileDetails.headings.find((h) => h.level === 4)?.fontSizePt} pt (Koyu, ${store.fileDetails.headings.find((h) => h.level === 4)?.alignment})`
          : '12 pt (Sola)',
        required: `${h4Rule.size_pt.exact ?? 12} pt (İlk Harfler Büyük, Sola Yaslı)`,
        status:
          (store.fileDetails?.headings?.find((h) => h.level === 4)?.fontSizePt ?? 12) === (h4Rule.size_pt.exact ?? 12)
            ? 'pass'
            : 'fail',
        category: 'Başlık Hiyerarşisi'
      },
      {
        label: 'Sayfa Numaralandırma Konumu',
        detected:
          store.fileDetails?.pageNumbering?.position === 'bottom_center'
            ? 'Sayfa Altı - Ortalı'
            : store.fileDetails?.pageNumbering?.position === 'top_right'
            ? 'Sayfa Üstü - Sağ'
            : 'Sayfa Altı - Ortalı',
        required: pageNumPosition === 'bottom_center' ? 'Sayfa Altı - Ortalı' : 'Sayfa Üstü - Sağ',
        status: (store.fileDetails?.pageNumbering?.position || 'bottom_center') === pageNumPosition ? 'pass' : 'fail',
        category: 'Sayfa Numaraları'
      },
      {
        label: 'Tablo Başlıkları ve Formatı',
        detected: store.fileDetails?.tables?.count
          ? `${store.fileDetails.tables.count} adet tablo (${store.fileDetails.tables.captionPosition === 'above' ? 'Başlık Üstte' : 'Başlık Altta'}, ${store.fileDetails.tables.hasVerticalBorders ? 'Dikey Çizgi Var' : 'Dikey Çizgi Yok'})`
          : 'Belgede Tablo Yok',
        required: `Başlık Üstte, Punto: ${tableRule.font_size_pt.exact ?? 10} pt, Dikey Çizgisiz (APA)`,
        status: store.fileDetails?.tables?.count
          ? store.fileDetails.tables.hasVerticalBorders
            ? 'fail'
            : 'pass'
          : 'pass',
        category: 'Görsel Öğeler'
      },
      {
        label: 'Şekil Başlıkları ve Formatı',
        detected: store.fileDetails?.figures?.count
          ? `${store.fileDetails.figures.count} adet şekil/grafik (${store.fileDetails.figures.captionPosition === 'below' ? 'Başlık Altta' : 'Başlık Üstte'})`
          : 'Belgede Şekil Yok',
        required: `Başlık Altta, Punto: ${figureRule.font_size_pt.exact ?? 10} pt`,
        status: store.fileDetails?.figures?.count
          ? store.fileDetails.figures.captionPosition === 'below'
            ? 'pass'
            : 'fail'
          : 'pass',
        category: 'Görsel Öğeler'
      },
      {
        label: 'Kaynakça Asılı Girinti & Aralık',
        detected: store.fileDetails?.bibliography?.count
          ? `${store.fileDetails.bibliography.count} kaynak (${store.fileDetails.bibliography.hangingIndentCm ?? 1.25} cm asılı girinti, ${store.fileDetails.bibliography.lineSpacing ?? 1.0} satır)`
          : 'Belgede Kaynakça Tespit Edildi',
        required: `Asılı Girinti: ${bibRule.hanging_indent_cm.exact ?? 1.25} cm, Satır Aralığı: ${bibRule.line_spacing.exact ?? 1.0}`,
        status: 'pass',
        category: 'Kaynakça'
      },
      {
        label: activeDegreeWordLabel,
        detected:
          wordCountActual !== undefined
            ? `${wordCountActual.toLocaleString('tr-TR')} kelime`
            : 'Kelime sayısı hesaplanamadı',
        required: wordCountEval ? wordCountEval.expectedText : 'Belirtilmemiş',
        status: wordCountEval ? wordCountEval.status : 'pass',
        category: 'İçerik Kısıtları'
      },
      {
        label: 'Türkçe Özet Kelime Sayısı',
        detected: store.fileDetails?.abstractWordCount ? `${store.fileDetails.abstractWordCount} kelime` : 'Özet Başlığı Bulunamadı',
        required: `${constraints.abstract_words.min ?? 200} - ${constraints.abstract_words.max ?? 500} kelime`,
        status:
          store.fileDetails?.abstractWordCount && constraints.abstract_words
            ? store.fileDetails.abstractWordCount >= (constraints.abstract_words.min ?? 200) &&
              store.fileDetails.abstractWordCount <= (constraints.abstract_words.max ?? 500)
              ? 'pass'
              : 'warning'
            : 'pass',
        category: 'İçerik Kısıtları'
      },
      {
        label: 'İngilizce Abstract Kelime Sayısı',
        detected: store.fileDetails?.foreignAbstractWordCount
          ? `${store.fileDetails.foreignAbstractWordCount} kelime`
          : 'Abstract Başlığı Bulunamadı',
        required: `${constraints.abstract_foreign_words.min ?? 200} - ${constraints.abstract_foreign_words.max ?? 500} kelime`,
        status:
          store.fileDetails?.foreignAbstractWordCount && constraints.abstract_foreign_words
            ? store.fileDetails.foreignAbstractWordCount >= (constraints.abstract_foreign_words.min ?? 200) &&
              store.fileDetails.foreignAbstractWordCount <= (constraints.abstract_foreign_words.max ?? 500)
              ? 'pass'
              : 'warning'
            : 'pass',
        category: 'İçerik Kısıtları'
      },
      {
        label: 'Anahtar Kelimeler Sayısı',
        detected: store.fileDetails?.keywordsCount ? `${store.fileDetails.keywordsCount} anahtar kelime` : '3 - 5 adet',
        required: `${constraints.keywords_count.min ?? 3} - ${constraints.keywords_count.max ?? 5} adet`,
        status:
          store.fileDetails?.keywordsCount && constraints.keywords_count
            ? store.fileDetails.keywordsCount >= (constraints.keywords_count.min ?? 3) &&
              store.fileDetails.keywordsCount <= (constraints.keywords_count.max ?? 5)
              ? 'pass'
              : 'warning'
            : 'pass',
        category: 'İçerik Kısıtları'
      }
    ];
  }, [
    activeRules,
    marginLeftMm,
    marginRightMm,
    marginTopMm,
    marginBottomMm,
    store.fileDetails,
    store.degreeType,
    fontFamily,
    fontSizePt,
    lineSpacing,
    spaceBeforePt,
    spaceAfterPt,
    firstLineIndentCm
  ]);

  const handleSelectDemoSample = () => {
    const sample = SAMPLE_THESES[0];
    if (sample) {
      if (onSelectSample) {
        onSelectSample(sample);
      }
      const matchedRules = ALL_INSTITUTES[sample.universityId] || activeRules;
      store.handleSampleSelect(sample, matchedRules);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 pb-6">
      {/* 1. COMPACT DOCUMENT & ACTION BAR (Replaces bulky Hero Banner & Score) */}
      {hasFile && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {store.fileName || 'Tez Belgesi'}
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                <GraduationCap className="w-3 h-3" />
                {store.degreeType === 'doctorate' ? 'Doktora Tezi' : 'Yüksek Lisans Tezi'}
              </span>
              {store.fileDetails?.totalWordCount !== undefined && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({store.fileDetails.totalWordCount.toLocaleString('tr-TR')} kelime)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-medium">
                {activeRules
                  ? `${activeRules.institute_metadata.university} — ${activeRules.institute_metadata.institute}`
                  : 'Kılavuz seçilmedi'}
              </span>
              <button
                type="button"
                onClick={onOpenInstituteModal}
                className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer inline-flex items-center gap-1 ml-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Kılavuz / Derece Değiştir</span>
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeRules && (
              <>
                <button
                  type="button"
                  onClick={() => store.handleAutoFix(activeRules)}
                  disabled={store.isFixing}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Word (.docx) belgesini enstitü kurallarına göre doğrudan onar"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>{store.isFixing ? 'Düzeltiliyor...' : 'Otomatik Düzelt'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    store.handleRunAiAnalysis(currentAnalysisState, activeRules, onNavigateToAudit)
                  }
                  disabled={store.aiLoading}
                  className="px-3 py-2 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Yapay Zekâ Akademik Yapı Değerlendirmesini Çalıştır"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{store.aiLoading ? 'İnceleniyor...' : 'AI Analizi'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs rounded-xl border border-slate-300/70 dark:border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Denetim Raporunu PDF Olarak İndir"
                >
                  <Download className="w-3.5 h-3.5 text-rose-500" />
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs rounded-xl border border-slate-300/70 dark:border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
                  title="Denetim Raporunu Markdown Olarak İndir"
                >
                  <FileDown className="w-3.5 h-3.5 text-blue-500" />
                  <span>MD</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleRemoveFile}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
              title="Dosyayı Kaldır"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. UPLOAD AREA (When no file uploaded) */}
      {!hasFile && (
        <DocumentUploadArea
          isUploading={store.isUploading}
          onFileUpload={store.handleFileUpload}
          onOpenLegal={onOpenLegal}
          onSelectDemoSample={handleSelectDemoSample}
        />
      )}

      {/* 3. PROMPT TO SELECT INSTITUTE (When file is uploaded but no institute is selected) */}
      {hasFile && !activeRules && (
        <div className="bg-white dark:bg-[#1E293B] border-2 border-dashed border-amber-300 dark:border-amber-700/80 rounded-2xl p-8 sm:p-10 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Building2 className="w-8 h-8" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Lütfen Bir Tez Yazım Kılavuzu Seçin
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Yüklediğiniz <span className="font-semibold text-slate-700 dark:text-slate-200">"{store.fileName || 'belge'}"</span> dosyasının biçimsel denetimini yapabilmek ve kurallarla kıyaslayabilmek için öncelikle bağlı olduğunuz üniversite, enstitü ve tez derecesini (Yüksek Lisans / Doktora) seçmeniz gerekmektedir.
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenInstituteModal}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all cursor-pointer inline-flex items-center space-x-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Yazım Kılavuzu ve Derece Seç</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. WORKSPACE TABS & CONTENT PANELS (Only when institute is selected) */}
      {hasFile && activeRules && auditReport && (
        <div className="space-y-4">
          <AuditTabsNav
            activeTab={store.activeMainTab as MainWorkspaceTab}
            onTabChange={(tab) => store.setActiveMainTab(tab)}
            institute={activeRules}
            auditReport={auditReport}
          />

          {/* TAB 1: DENETİM RAPORU & BULGULAR */}
          <div className={store.activeMainTab === 'report' ? 'block' : 'hidden'}>
            <motion.div
              animate={store.activeMainTab === 'report' ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              initial={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full space-y-4"
            >
              <AuditIssuesList
                institute={activeRules}
                auditReport={auditReport}
                aiResult={store.aiResult}
                activeFilter={store.activeFilter}
                onFilterChange={store.setActiveFilter}
                onOpenInstituteModal={onOpenInstituteModal}
                onExportPdf={handleExportPdf}
                onExportMarkdown={handleExportMarkdown}
              />

              <AutoFixBanner
                institute={activeRules}
                fixedDocxBlob={store.fixedDocxBlob}
                isFixing={store.isFixing}
                appliedFixes={store.appliedFixes}
                showAppliedFixesList={showAppliedFixesList}
                onToggleAppliedFixesList={() => setShowAppliedFixesList(!showAppliedFixesList)}
                onAutoFix={() => store.handleAutoFix(activeRules)}
                onInspectFix={() => {
                  store.setActiveDocVersion('fixed');
                  store.setActiveMainTab('preview');
                }}
                onDownloadFixedDocx={handleDownloadFixedDocx}
              />
            </motion.div>
          </div>

          {/* TAB 2: DEĞERLER & KIYASLAMA TABLOSU */}
          <div className={store.activeMainTab === 'metrics' ? 'block' : 'hidden'}>
            <motion.div
              animate={store.activeMainTab === 'metrics' ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              initial={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              <MetricsComparison
                metrics={comparisonMetrics}
                showOverrideForm={store.showOverrideForm}
                onToggleOverrideForm={() => store.setShowOverrideForm(!store.showOverrideForm)}
                overrideProps={{
                  fontFamily,
                  fontSizePt,
                  lineSpacing,
                  firstLineIndentCm,
                  marginLeftMm,
                  marginRightMm,
                  marginTopMm,
                  marginBottomMm,
                  onFontFamilyChange: store.setFontFamily,
                  onFontSizePtChange: store.setFontSizePt,
                  onLineSpacingChange: store.setLineSpacing,
                  onFirstLineIndentCmChange: store.setFirstLineIndentCm,
                  onMarginLeftMmChange: store.setMarginLeftMm,
                  onMarginRightMmChange: store.setMarginRightMm,
                  onMarginTopMmChange: store.setMarginTopMm,
                  onMarginBottomMmChange: store.setMarginBottomMm
                }}
              />
            </motion.div>
          </div>

          {/* TAB 3: CANLI WORD (.DOCX) ÖNİZLEME */}
          <div className={store.activeMainTab === 'preview' ? 'block' : 'hidden'}>
            <motion.div
              animate={store.activeMainTab === 'preview' ? { opacity: 1 } : { opacity: 0 }}
              initial={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="w-full"
            >
              <div className="space-y-4">
                {/* Yalnızca Otomatik Düzeltme yapılmışsa görünen mod seçici ve indirme çubuğu */}
                {store.fixedDocxBlob && store.docxSource && (
                  <div className="bg-white dark:bg-[#1E293B] border border-blue-200/90 dark:border-blue-800/80 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Görünüm Modu:
                        </span>
                        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                          {/* 1. Orijinal Belge Butonu */}
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewMode('single');
                              store.setActiveDocVersion('original');
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                              previewMode === 'single' && store.activeDocVersion === 'original'
                                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs font-bold'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Orijinal Belge</span>
                          </button>

                          {/* 2. Düzeltilmiş Belge Butonu */}
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewMode('single');
                              store.setActiveDocVersion('fixed');
                            }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                              previewMode === 'single' && store.activeDocVersion === 'fixed'
                                ? 'bg-blue-600 dark:bg-blue-500 text-white shadow-2xs font-bold'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>✨ Düzeltilmiş Belge</span>
                          </button>

                          {/* 3. Yan Yana Karşılaştırma (Split View) Butonu */}
                          <button
                            type="button"
                            onClick={() => setPreviewMode('split')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                              previewMode === 'split'
                                ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-2xs font-bold'
                                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                            title="Orijinal ve Düzeltilmiş belgeyi yan yana karşılaştır"
                          >
                            <Columns className="w-3.5 h-3.5" />
                            <span>↔ Yan Yana</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={handleDownloadFixedDocx}
                          className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer hover:scale-102"
                        >
                          <Download className="w-4 h-4" />
                          <span>Düzeltilmiş DOCX İndir</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* DOCX Görüntüleyici Alanı: Yan Yana (Split) veya Tekli Görünüm */}
                {previewMode === 'split' && store.fixedDocxBlob && store.docxSource ? (
                  <div className="docx-split-view-grid">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300">
                        <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                        <span>Orijinal Belge</span>
                      </div>
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={store.docxSource}
                        fileName={store.fileName || 'Orijinal_Tez.docx'}
                        className="w-full shadow-xs"
                        isActive={store.activeMainTab === 'preview'}
                        autoStart={true}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-100/70 dark:bg-blue-950/60 rounded-xl text-xs font-bold text-blue-800 dark:text-blue-300">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>✨ Düzeltilmiş Belge (Enstitü Standartları)</span>
                      </div>
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={store.fixedDocxBlob}
                        fileName={store.fixedFileName || 'Duzeltilmis_Tez.docx'}
                        className="w-full shadow-xs"
                        isActive={store.activeMainTab === 'preview'}
                        autoStart={true}
                      />
                    </div>
                  </div>
                ) : (
                  (() => {
                    const isFixedActive =
                      store.activeDocVersion === 'fixed' && !!store.fixedDocxBlob;
                    const activeDocSource = isFixedActive
                      ? store.fixedDocxBlob!
                      : store.docxSource;
                    const activeDocName = isFixedActive
                      ? store.fixedFileName
                      : store.fileName || 'Tez_Belgesi.docx';

                    return activeDocSource ? (
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={activeDocSource}
                        fileName={activeDocName}
                        className="w-full shadow-xs"
                        isActive={store.activeMainTab === 'preview'}
                        autoStart={true}
                      />
                    ) : (
                      <div className="bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400 text-xs shadow-xs">
                        Önizlenecek Word belgesi bulunamadı.
                      </div>
                    );
                  })()
                )}
              </div>
            </motion.div>
          </div>

          {/* TAB 4: A4 SİMÜLATÖRÜ */}
          <div className={store.activeMainTab === 'simulator' ? 'block' : 'hidden'}>
            <motion.div
              animate={store.activeMainTab === 'simulator' ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
              initial={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full"
            >
              <PageLayoutSimulator
                institute={activeRules}
                marginLeftMm={marginLeftMm}
                marginRightMm={marginRightMm}
                marginTopMm={marginTopMm}
                marginBottomMm={marginBottomMm}
                fontFamily={fontFamily}
                fontSizePt={fontSizePt}
                lineSpacing={lineSpacing}
                firstLineIndentCm={firstLineIndentCm}
              />
            </motion.div>
          </div>
        </div>
      )}
    </div>
  );
};
