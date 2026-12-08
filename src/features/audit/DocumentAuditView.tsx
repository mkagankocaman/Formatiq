import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Download,
  Columns,
  Trash2,
  Check,
  Loader2,
  RefreshCw,
  RotateCcw,
  Wrench,
  ChevronDown,
  AlertCircle,
  X,
} from 'lucide-react';
import { useDocumentStore } from '../../store/useDocumentStore';
import { compileManualRules, countActiveRules } from '../../core/rules/ruleCompiler';
import {
  DocumentRules,
  DocumentAnalysisState,
  AuditReportResult,
  DetectedHeadingInfo,
  DetectedValueListItem,
  HeadingLevelDetail,
  IssueSeverity,
  RuleExactMinMax,
  ValueCountItem,
} from '../../types/document';
import { AuditService } from '../../services/auditService';
import {
  FixTargetKey,
  canAutoFixIssue,
  getCanonicalSlotKeyForIssue,
  resolveFixTargetKeysForIssue,
} from '../../core/autofixer/issueFixMapper';
import {
  evaluateNumericRule,
  isPageNumStyleAllowed,
  normalizeAlignment,
  normalizeCaptionPosition,
  normalizeCaseRule,
} from '../../core/auditor/ruleNormalizer';
import {
  fromTypographyDistribution,
  formatCountedValues,
  buildCountedValueItems,
  buildHeadingProfileItems,
  summarizeHeadingProfiles,
} from '../../core/auditor/distributionFormatter';
import {
  DocumentUploadArea,
  AuditTabsNav,
  AuditIssuesList,
  IssueCardFixAction,
  MetricsComparison,
  ComparisonMetricRow,
  CATEGORY_LABELS,
} from './components';

const DocxPreviewProvider = lazy(() => import('../viewer/DocxPreviewProvider'));
const DocxDocumentViewer = lazy(() => import('../viewer/DocxDocumentViewer'));

const PreviewLoadingFallback: React.FC = () => (
  <div className="rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8] dark:bg-[#111620] h-[60dvh] min-h-[380px] flex items-start justify-center pt-8 sm:pt-12 px-4">
    <div className="flex flex-col items-center gap-2.5 rounded-xl bg-white dark:bg-[#161D2B] border border-slate-200/90 dark:border-[#232D3F] px-5 py-4 shadow-sm text-center max-w-[260px]">
      <Loader2 className="w-5 h-5 animate-spin text-[#1E3A5F] dark:text-[#7BA3D6]" />
      <p className="text-xs sm:text-sm font-medium text-[#141A23] dark:text-[#E6ECF5] leading-snug">
        Önizleme motoru yükleniyor...
      </p>
    </div>
  </div>
);

export interface DocumentAuditViewProps {
  onOpenLegal?: (tab?: 'kvkk' | 'privacy' | 'terms' | 'disclaimer') => void;
}

const ALIGN_LABELS: Record<string, string> = {
  both: 'İki Yana Yasla',
  justified: 'İki Yana Yasla',
  left: 'Sola Hizala',
  center: 'Ortala',
  right: 'Sağa Hizala',
};

const CASE_LABELS: Record<string, string> = {
  uppercase: 'TÜMÜ BÜYÜK',
  title_case: 'Baş Harfler Büyük',
  lowercase: 'küçük harf',
  mixed: 'Karma',
};

const PN_POS_LABELS: Record<string, string> = {
  bottom_center: 'Alt Orta',
  bottom_right: 'Alt Sağ',
  bottom_left: 'Alt Sol',
  top_center: 'Üst Orta',
  top_right: 'Üst Sağ',
  top_left: 'Üst Sol',
};

const PN_STYLE_LABELS: Record<string, string> = {
  arabic: 'Arapça (1, 2, 3)',
  roman_lowercase: 'Küçük Roma (i, ii, iii)',
  roman_uppercase: 'Büyük Roma (I, II, III)',
};

function buildNumericMetricRow(
  category: string,
  label: string,
  detectedVal: number | undefined,
  rule: RuleExactMinMax<number> | undefined | null,
  unit: string,
  tolerance: number,
  mismatchStatus: 'fail' | 'warning' = 'fail',
  items?: ValueCountItem<number>[],
  unitNoun = 'adet'
): ComparisonMetricRow {
  const evalRes = evaluateNumericRule(detectedVal, rule, unit, tolerance);
  const validItems = items && items.length > 0 ? items : undefined;

  const violates = (val: number): boolean => {
    if (evalRes.mode === 'exact' && rule?.exact != null) {
      return Math.abs(val - rule.exact) > tolerance;
    }
    return (
      (rule?.min != null && val < rule.min - tolerance) ||
      (rule?.max != null && val > rule.max + tolerance)
    );
  };

  let status: ComparisonMetricRow['status'] = 'unknown';
  if (evalRes.isSpecified) {
    if (validItems) {
      const totalCount = validItems.reduce((acc, it) => acc + it.count, 0);
      const violatingCount = validItems
        .filter((it) => violates(it.value))
        .reduce((acc, it) => acc + it.count, 0);

      if (violatingCount === 0) {
        status = 'pass';
      } else if (totalCount > 0 && violatingCount > totalCount / 2) {
        status = evalRes.mode === 'exact' ? mismatchStatus : 'warning';
      } else {
        status = 'warning';
      }
    } else if (detectedVal === undefined || !evalRes.isMatch) {
      status = evalRes.mode === 'exact' ? mismatchStatus : 'warning';
    } else {
      status = 'pass';
    }
  }

  let detected = '—';
  if (validItems && validItems.length > 1) {
    detected = formatCountedValues(validItems, (v) => `${v} ${unit}`, unitNoun);
  } else if (validItems && validItems.length === 1) {
    detected = `${validItems[0].value} ${unit}`;
  } else if (detectedVal !== undefined) {
    detected = `${detectedVal} ${unit}`;
  }

  const detectedItems = validItems
    ? buildCountedValueItems(validItems, (v) => `${v} ${unit}`, unitNoun, {
        isMatch: evalRes.isSpecified ? (val) => !violates(val) : undefined,
      })
    : undefined;

  return {
    category,
    label,
    detected,
    detectedItems,
    required: evalRes.isSpecified ? evalRes.expectedText : 'Belirtilmedi',
    status,
  };
}

function hasHeadingRule(rule?: HeadingLevelDetail): boolean {
  if (!rule) return false;
  return Boolean(
    rule.size_pt?.exact != null ||
      rule.bold?.exact != null ||
      rule.italic?.exact != null ||
      (rule.case?.allowed && rule.case.allowed.length > 0) ||
      (rule.alignment?.allowed && rule.alignment.allowed.length > 0) ||
      rule.space_before_pt?.exact != null ||
      rule.space_after_pt?.exact != null ||
      rule.page_break_before?.exact != null
  );
}

function buildHeadingLevelRow(
  category: string,
  level: 1 | 2 | 3 | 4,
  levelHeadings: DetectedHeadingInfo[],
  hRule: HeadingLevelDetail | undefined
): ComparisonMetricRow {
  const label = `${level}. Düzey Başlık (H${level})`;

  const detected =
    levelHeadings.length > 0
      ? summarizeHeadingProfiles(levelHeadings, ALIGN_LABELS, CASE_LABELS)
      : '0 adet (Tespit Edilmedi)';

  const ruleActive = hasHeadingRule(hRule);
  if (!ruleActive || !hRule) {
    return {
      category,
      label,
      detected,
      detectedItems:
        levelHeadings.length > 0
          ? buildHeadingProfileItems(levelHeadings, ALIGN_LABELS, CASE_LABELS)
          : undefined,
      required: 'Belirtilmedi',
      status: 'unknown',
    };
  }

  const reqParts: string[] = [];
  if (hRule.size_pt?.exact != null) reqParts.push(`${hRule.size_pt.exact} pt`);
  if (hRule.bold?.exact != null) reqParts.push(hRule.bold.exact ? 'Kalın' : 'Normal');
  if (hRule.italic?.exact != null) reqParts.push(hRule.italic.exact ? 'İtalik' : 'Düz');
  if (hRule.alignment?.allowed?.[0]) {
    const normA = normalizeAlignment(hRule.alignment.allowed[0]);
    reqParts.push((normA && ALIGN_LABELS[normA]) || hRule.alignment.allowed[0]);
  }
  if (hRule.case?.allowed?.[0]) {
    const normC = normalizeCaseRule(hRule.case.allowed[0]);
    reqParts.push((normC && CASE_LABELS[normC]) || hRule.case.allowed[0]);
  }
  if (hRule.space_before_pt?.exact != null) reqParts.push(`Önce: ${hRule.space_before_pt.exact} pt`);
  if (hRule.space_after_pt?.exact != null) reqParts.push(`Sonra: ${hRule.space_after_pt.exact} pt`);
  if (hRule.page_break_before?.exact != null) {
    reqParts.push(hRule.page_break_before.exact ? 'Yeni Sayfa' : 'Aynı Sayfa');
  }

  if (levelHeadings.length === 0) {
    return {
      category,
      label,
      detected,
      required: reqParts.join(' · '),
      status: level === 1 ? 'warning' : 'unknown',
    };
  }

  const allowedCases = (hRule.case?.allowed || [])
    .map((c) => normalizeCaseRule(c))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const targetAlign = hRule.alignment?.allowed?.[0]
    ? normalizeAlignment(hRule.alignment.allowed[0])
    : undefined;

  const caseViolating =
    allowedCases.length > 0
      ? levelHeadings.filter((h) => h.caseType && !allowedCases.includes(h.caseType as any)).length
      : 0;
  const boldViolating =
    hRule.bold?.exact != null
      ? levelHeadings.filter((h) => h.bold !== undefined && h.bold !== hRule.bold!.exact).length
      : 0;
  const italicViolating =
    hRule.italic?.exact != null
      ? levelHeadings.filter((h) => h.italic !== undefined && h.italic !== hRule.italic!.exact).length
      : 0;
  const sizeViolating =
    hRule.size_pt?.exact != null
      ? levelHeadings.filter(
          (h) => h.fontSizePt !== undefined && Math.abs(h.fontSizePt - hRule.size_pt.exact!) > 0.1
        ).length
      : 0;

  const maxCoreViolating = Math.max(caseViolating, boldViolating, italicViolating, sizeViolating);
  const hasMajorityCoreError = maxCoreViolating > levelHeadings.length / 2;
  const hasMinorityCoreError = maxCoreViolating > 0 && !hasMajorityCoreError;

  const hasLayoutWarning =
    (targetAlign !== undefined &&
      levelHeadings.some((h) => h.alignment && normalizeAlignment(h.alignment) !== targetAlign)) ||
    (hRule.space_before_pt?.exact != null &&
      levelHeadings.some(
        (h) =>
          h.spaceBeforePt !== undefined &&
          Math.abs(h.spaceBeforePt - hRule.space_before_pt!.exact!) > 1.0
      )) ||
    (hRule.space_after_pt?.exact != null &&
      levelHeadings.some(
        (h) =>
          h.spaceAfterPt !== undefined &&
          Math.abs(h.spaceAfterPt - hRule.space_after_pt!.exact!) > 1.0
      )) ||
    (hRule.page_break_before?.exact === true &&
      levelHeadings.some((h, idx) => idx > 0 && h.pageBreakBefore === false)) ||
    (hRule.page_break_before?.exact === false &&
      levelHeadings.some((h, idx) => idx > 0 && h.pageBreakBefore === true));

  let status: ComparisonMetricRow['status'] = 'pass';
  if (hasMajorityCoreError) {
    status = level === 1 ? 'fail' : 'warning';
  } else if (hasMinorityCoreError || hasLayoutWarning) {
    status = 'warning';
  }

  const nonFirstHeadings = new Set(levelHeadings.slice(1));
  const isHeadingMatch = (h: DetectedHeadingInfo): boolean => {
    if (allowedCases.length > 0 && h.caseType && !allowedCases.includes(h.caseType as any)) {
      return false;
    }
    if (hRule.bold?.exact != null && h.bold !== undefined && h.bold !== hRule.bold.exact) {
      return false;
    }
    if (hRule.italic?.exact != null && h.italic !== undefined && h.italic !== hRule.italic.exact) {
      return false;
    }
    if (
      hRule.size_pt?.exact != null &&
      h.fontSizePt !== undefined &&
      Math.abs(h.fontSizePt - hRule.size_pt.exact) > 0.1
    ) {
      return false;
    }
    if (
      targetAlign !== undefined &&
      h.alignment &&
      normalizeAlignment(h.alignment) !== targetAlign
    ) {
      return false;
    }
    if (
      hRule.space_before_pt?.exact != null &&
      h.spaceBeforePt !== undefined &&
      Math.abs(h.spaceBeforePt - hRule.space_before_pt.exact) > 1.0
    ) {
      return false;
    }
    if (
      hRule.space_after_pt?.exact != null &&
      h.spaceAfterPt !== undefined &&
      Math.abs(h.spaceAfterPt - hRule.space_after_pt.exact) > 1.0
    ) {
      return false;
    }
    if (
      hRule.page_break_before?.exact === true &&
      nonFirstHeadings.has(h) &&
      h.pageBreakBefore === false
    ) {
      return false;
    }
    if (
      hRule.page_break_before?.exact === false &&
      nonFirstHeadings.has(h) &&
      h.pageBreakBefore === true
    ) {
      return false;
    }
    return true;
  };

  return {
    category,
    label,
    detected,
    detectedItems: buildHeadingProfileItems(
      levelHeadings,
      ALIGN_LABELS,
      CASE_LABELS,
      isHeadingMatch
    ),
    required: reqParts.join(' · '),
    status,
  };
}

function buildCaptionPositionRow({
  category,
  label,
  entityCount,
  emptyLabel,
  aboveLabel,
  belowLabel,
  posCounts,
  detectedPos,
  targetPos,
}: {
  category: string;
  label: string;
  entityCount: number;
  emptyLabel: string;
  aboveLabel: string;
  belowLabel: string;
  posCounts?: { above: number; below: number; missing: number };
  detectedPos?: 'above' | 'below' | 'none';
  targetPos?: 'above' | 'below';
}): ComparisonMetricRow {
  let detected = emptyLabel;
  let detectedItems: ComparisonMetricRow['detectedItems'];
  let status: ComparisonMetricRow['status'] = 'unknown';

  if (entityCount > 0) {
    if (posCounts) {
      const posItems: ValueCountItem<string>[] = [];
      if (posCounts.above > 0) posItems.push({ value: 'Üstte', count: posCounts.above });
      if (posCounts.below > 0) posItems.push({ value: 'Altta', count: posCounts.below });
      if (posCounts.missing > 0) {
        posItems.push({ value: 'Başlık Eksik', count: posCounts.missing });
      }
      posItems.sort((a, b) => b.count - a.count);

      if (posCounts.above === 0 && posCounts.below === 0) {
        detected = 'Başlık Tespit Edilmedi';
        status = targetPos ? 'warning' : 'unknown';
      } else {
        detected =
          posItems.length > 1
            ? formatCountedValues(posItems, (v) => v, 'adet')
            : posItems[0]?.value === 'Üstte'
            ? aboveLabel
            : posItems[0]?.value === 'Altta'
            ? belowLabel
            : 'Başlık Tespit Edilmedi';

        detectedItems = buildCountedValueItems(posItems, (v) => v, 'adet', {
          isMatch: targetPos
            ? (v) => (targetPos === 'above' ? v === 'Üstte' : v === 'Altta')
            : undefined,
        });

        if (targetPos) {
          const hasWrong =
            (targetPos === 'above' && (posCounts.below > 0 || posCounts.missing > 0)) ||
            (targetPos === 'below' && (posCounts.above > 0 || posCounts.missing > 0));
          status = hasWrong ? 'warning' : 'pass';
        }
      }
    } else {
      detected =
        detectedPos === 'above'
          ? aboveLabel
          : detectedPos === 'below'
          ? belowLabel
          : 'Başlık Tespit Edilmedi';
      if (targetPos) {
        status =
          detectedPos && detectedPos !== 'none'
            ? detectedPos === targetPos
              ? 'pass'
              : 'warning'
            : 'warning';
      }
    }
  }

  return {
    category,
    label,
    detected,
    detectedItems,
    required:
      targetPos === 'above'
        ? aboveLabel
        : targetPos === 'below'
        ? belowLabel
        : 'Belirtilmedi',
    status,
  };
}

export const DocumentAuditView: React.FC<DocumentAuditViewProps> = ({
  onOpenLegal,
}) => {
  const store = useDocumentStore();
  const [previewMode, setPreviewMode] = useState<'single' | 'split'>('single');
  const [isPreviewMounted, setIsPreviewMounted] = useState(false);
  const [debouncedFixedBlob, setDebouncedFixedBlob] = useState<Blob | null>(null);

  const compiledRules: DocumentRules | null = useMemo(() => {
    return compileManualRules(store.ruleForm);
  }, [store.ruleForm]);

  const activeRuleCount = countActiveRules(store.ruleForm);
  const hasFile = Boolean(store.fileName || store.documentText || store.docxSource);
  const isPreviewTabActive = store.activeMainTab === 'preview';

  // Reset preview mount cache when document changes or is cleared
  useEffect(() => {
    setIsPreviewMounted(false);
    setPreviewMode('single');
  }, [store.docxSource]);

  // Immediately pre-warm DocxPreviewProvider, DocxDocumentViewer, and WASM runtime on next frame once a document is loaded
  useEffect(() => {
    if (!store.docxSource || typeof window === 'undefined') return;
    let cancelled = false;

    const preloadViewer = () => {
      if (cancelled) return;
      void import('../viewer/DocxPreviewProvider')
        .then((mod) => {
          if (!cancelled) {
            return mod.warmDocxodusRuntime?.();
          }
          return undefined;
        })
        .catch(() => {});
      void import('../viewer/DocxDocumentViewer').catch(() => {});
    };

    if (typeof window.requestAnimationFrame === 'function') {
      const rafId = window.requestAnimationFrame(preloadViewer);
      return () => {
        cancelled = true;
        window.cancelAnimationFrame?.(rafId);
      };
    }

    preloadViewer();
    return () => {
      cancelled = true;
    };
  }, [store.docxSource]);

  // Mount preview immediately when active, or during idle time once upload completes so
  // Denetim Raporu paints first while WASM pre-paginates cooperatively offscreen.
  useEffect(() => {
    if (!store.docxSource) return;

    if (isPreviewTabActive) {
      setIsPreviewMounted(true);
      return;
    }

    if (isPreviewMounted || store.isUploading || typeof window === 'undefined') {
      return;
    }

    const idleWindow = window as Window & {
      requestIdleCallback?: (
        callback: IdleRequestCallback,
        options?: IdleRequestOptions
      ) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    if (typeof idleWindow.requestIdleCallback === 'function') {
      const idleId = idleWindow.requestIdleCallback(
        () => setIsPreviewMounted(true),
        { timeout: 1200 }
      );
      return () => {
        idleWindow.cancelIdleCallback?.(idleId);
      };
    }

    const timerId = window.setTimeout(() => {
      setIsPreviewMounted(true);
    }, 350);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [store.docxSource, isPreviewTabActive, store.isUploading, isPreviewMounted]);

  // Debounce offscreen fixed-document preview updates during rapid per-issue fix/undo clicks
  // while syncing immediately when the user is actively viewing the Preview tab.
  useEffect(() => {
    if (!store.fixedDocxBlob) {
      setDebouncedFixedBlob(null);
      return;
    }

    if (isPreviewTabActive) {
      setDebouncedFixedBlob(store.fixedDocxBlob);
      return;
    }

    if (store.isFixing || store.pendingFixTarget) {
      return;
    }

    const timerId = window.setTimeout(() => {
      setDebouncedFixedBlob(store.fixedDocxBlob);
    }, 1500);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [store.fixedDocxBlob, store.isFixing, store.pendingFixTarget, isPreviewTabActive]);

  const effectiveFixedPreviewBlob = isPreviewTabActive
    ? store.fixedDocxBlob
    : debouncedFixedBlob;

  const originalPaperSize = store.fileDetails?.detectedPaperSize;
  const originalOrientation = store.fileDetails?.detectedOrientation;
  const originalTotalWordCount = store.fileDetails?.totalWordCount;
  const originalDocumentHint = useMemo(
    () =>
      originalPaperSize || originalOrientation || originalTotalWordCount !== undefined
        ? {
            paperSize: originalPaperSize,
            orientation: originalOrientation,
            totalWordCount: originalTotalWordCount,
          }
        : undefined,
    [originalPaperSize, originalOrientation, originalTotalWordCount]
  );

  const fixedPaperSize = store.fixedFileDetails?.detectedPaperSize;
  const fixedOrientation = store.fixedFileDetails?.detectedOrientation;
  const fixedTotalWordCount = store.fixedFileDetails?.totalWordCount;
  const fixedDocumentHint = useMemo(
    () =>
      fixedPaperSize || fixedOrientation || fixedTotalWordCount !== undefined
        ? {
            paperSize: fixedPaperSize,
            orientation: fixedOrientation,
            totalWordCount: fixedTotalWordCount,
          }
        : undefined,
    [fixedPaperSize, fixedOrientation, fixedTotalWordCount]
  );

  const isViewingFixed =
    Boolean(store.fixedDocxBlob && store.fixedFileDetails) &&
    store.activeDocVersion === 'fixed';

  const activeFileDetails = isViewingFixed ? store.fixedFileDetails : store.fileDetails;
  const activeDocumentText = isViewingFixed ? store.fixedDocumentText : store.documentText;

  const originalAnalysisState: DocumentAnalysisState = useMemo(() => {
    return {
      fileInfo: store.fileDetails || { name: store.fileName || 'belge.docx' },
      extractedText: store.documentText,
    };
  }, [store.fileDetails, store.documentText, store.fileName]);

  const originalAuditReport: AuditReportResult = useMemo(() => {
    if (!hasFile || !compiledRules) {
      return {
        timestamp: new Date().toISOString(),
        issues: [],
        summaryStats: { critical: 0, warning: 0, info: 0, success: 0, total: 0 },
      };
    }
    return AuditService.computeAuditReport(originalAnalysisState, compiledRules);
  }, [originalAnalysisState, compiledRules, hasFile]);

  const analysisState: DocumentAnalysisState = useMemo(() => {
    return {
      fileInfo: activeFileDetails || { name: store.fileName || 'belge.docx' },
      extractedText: activeDocumentText,
    };
  }, [activeFileDetails, activeDocumentText, store.fileName]);

  const auditReport: AuditReportResult = useMemo(() => {
    if (!isViewingFixed) return originalAuditReport;
    if (!hasFile || !compiledRules) {
      return {
        timestamp: new Date().toISOString(),
        issues: [],
        summaryStats: { critical: 0, warning: 0, info: 0, success: 0, total: 0 },
      };
    }
    return AuditService.computeAuditReport(analysisState, compiledRules);
  }, [isViewingFixed, originalAuditReport, analysisState, compiledRules, hasFile]);

  const { issueActions, pinnedOriginalSeverities, remainingFixableCount } = useMemo(() => {
    const actions: Record<string, IssueCardFixAction> = {};
    const pinnedSeverities: Record<string, IssueSeverity> = {};

    if (!compiledRules || !hasFile) {
      return {
        issueActions: actions,
        pinnedOriginalSeverities: pinnedSeverities,
        remainingFixableCount: 0,
      };
    }

    const appliedFixSet = new Set<FixTargetKey>(store.appliedFixKeys);

    // Index original issues by canonical slot key so fixed issues preserve undo affordance and filter pinning
    const originalBySlot = new Map<FixTargetKey, AuditReportResult['issues'][number]>();
    for (const origIssue of originalAuditReport.issues) {
      const origSlot = getCanonicalSlotKeyForIssue(origIssue.id);
      if (!origSlot) continue;
      const existing = originalBySlot.get(origSlot);
      if (!existing || (existing.severity === 'success' && origIssue.severity !== 'success')) {
        originalBySlot.set(origSlot, origIssue);
      }
    }

    for (const issue of auditReport.issues) {
      const targetKeys = resolveFixTargetKeysForIssue(issue.id, compiledRules, store.fileDetails);
      const slotKey = getCanonicalSlotKeyForIssue(issue.id);
      const origIssue = slotKey ? originalBySlot.get(slotKey) : undefined;
      const origWasAutoFixable = Boolean(
        origIssue && canAutoFixIssue(origIssue, store.fileDetails, compiledRules)
      );
      const isApplied = targetKeys.length > 0 && targetKeys.every((k) => appliedFixSet.has(k));

      if (isApplied && origWasAutoFixable && origIssue) {
        actions[issue.id] = {
          mode: 'undo',
          isPending: store.pendingFixTarget === issue.id,
          disabled: store.isFixing,
          onTrigger: () => {
            if (!compiledRules) return;
            store.clearError();
            void store.handleUndoSingleIssue(issue.id, compiledRules).catch(() => {});
          },
        };
        pinnedSeverities[issue.id] = origIssue.severity;
      } else if (canAutoFixIssue(issue, store.fileDetails, compiledRules) && !isApplied) {
        actions[issue.id] = {
          mode: 'fix',
          isPending: store.pendingFixTarget === issue.id,
          disabled: store.isFixing,
          onTrigger: () => {
            if (!compiledRules) return;
            store.clearError();
            void store.handleFixSingleIssue(issue.id, compiledRules).catch(() => {});
          },
        };
      }
    }

    let remaining = 0;
    for (const origIssue of originalAuditReport.issues) {
      if (!canAutoFixIssue(origIssue, store.fileDetails, compiledRules)) continue;
      const keys = resolveFixTargetKeysForIssue(origIssue.id, compiledRules, store.fileDetails);
      if (keys.length > 0 && !keys.every((k) => appliedFixSet.has(k))) {
        remaining += 1;
      }
    }

    return {
      issueActions: actions,
      pinnedOriginalSeverities: pinnedSeverities,
      remainingFixableCount: remaining,
    };
  }, [
    compiledRules,
    hasFile,
    store.appliedFixKeys,
    store.fileDetails,
    store.pendingFixTarget,
    store.isFixing,
    store.clearError,
    store.handleFixSingleIssue,
    store.handleUndoSingleIssue,
    originalAuditReport,
    auditReport,
  ]);

  const comparisonMetrics: ComparisonMetricRow[] = useMemo(() => {
    if (!activeFileDetails) return [];
    const rows: ComparisonMetricRow[] = [];
    const details = activeFileDetails;
    const mRule = compiledRules?.page_setup.margins_mm;

    // 01 · Sayfa Yapısı ve Boşluklar (10 alan)
    const cat01 = CATEGORY_LABELS.margins;
    const sectionConsistency = details.sectionSetupConsistency;
    const sectionDist =
      sectionConsistency &&
      compiledRules?.options?.protect_first_page &&
      sectionConsistency.excludingFirstSection &&
      sectionConsistency.excludingFirstSection.sectionCount > 0
        ? sectionConsistency.excludingFirstSection
        : sectionConsistency?.allSections;

    const allowedPapers = compiledRules?.page_setup.paper_size.allowed;
    const targetPaper = allowedPapers?.[0];
    const paperItems =
      sectionDist && sectionDist.paperSizes.length > 0
        ? sectionDist.paperSizes
        : [{ value: details.detectedPaperSize || 'A4', count: 1 }];
    const paperTotal = paperItems.reduce((acc, it) => acc + it.count, 0);
    const paperViolating =
      allowedPapers && allowedPapers.length > 0
        ? paperItems
            .filter((it) => !allowedPapers.some((p) => p.toLowerCase() === it.value.toLowerCase()))
            .reduce((acc, it) => acc + it.count, 0)
        : 0;
    rows.push({
      category: cat01,
      label: 'Kağıt Boyutu',
      detected: formatCountedValues(paperItems, (v) => v, 'bölüm') || details.detectedPaperSize || 'A4',
      detectedItems: buildCountedValueItems(paperItems, (v) => v, 'bölüm', {
        isMatch:
          allowedPapers && allowedPapers.length > 0
            ? (v) => allowedPapers.some((p) => p.toLowerCase() === v.toLowerCase())
            : undefined,
      }),
      required: allowedPapers && allowedPapers.length > 0 ? allowedPapers.join(', ') : 'Belirtilmedi',
      status: targetPaper
        ? paperViolating === 0
          ? 'pass'
          : paperViolating > paperTotal / 2
          ? 'fail'
          : 'warning'
        : 'unknown',
    });

    const allowedOrients = compiledRules?.page_setup.orientation.allowed;
    const targetOrient = allowedOrients?.[0];
    const orientItems =
      sectionDist && sectionDist.orientations.length > 0
        ? sectionDist.orientations
        : [{ value: details.detectedOrientation || 'portrait', count: 1 }];
    const orientTotal = orientItems.reduce((acc, it) => acc + it.count, 0);
    const orientViolating =
      allowedOrients && allowedOrients.length > 0
        ? orientItems
            .filter((it) => !allowedOrients.some((o) => o.toLowerCase() === it.value.toLowerCase()))
            .reduce((acc, it) => acc + it.count, 0)
        : 0;
    const formatOrientShort = (o: string) => (o.toLowerCase() === 'landscape' ? 'Yatay' : 'Dikey');
    rows.push({
      category: cat01,
      label: 'Yönlendirme',
      detected:
        formatCountedValues(orientItems, formatOrientShort, 'bölüm') ||
        formatOrientShort(details.detectedOrientation || 'portrait'),
      detectedItems: buildCountedValueItems(orientItems, formatOrientShort, 'bölüm', {
        isMatch:
          allowedOrients && allowedOrients.length > 0
            ? (v) => allowedOrients.some((o) => o.toLowerCase() === v.toLowerCase())
            : undefined,
      }),
      required: targetOrient ? formatOrientShort(targetOrient) : 'Belirtilmedi',
      status: targetOrient
        ? orientViolating === 0
          ? 'pass'
          : orientViolating > orientTotal / 2
          ? 'fail'
          : 'warning'
        : 'unknown',
    });

    rows.push(
      buildNumericMetricRow(cat01, 'Sol Kenar Boşluğu', details.detectedMarginsMm?.left, mRule?.left, 'mm', 0.5, 'fail', sectionDist?.marginsMm.left, 'bölüm'),
      buildNumericMetricRow(cat01, 'Sağ Kenar Boşluğu', details.detectedMarginsMm?.right, mRule?.right, 'mm', 0.5, 'fail', sectionDist?.marginsMm.right, 'bölüm'),
      buildNumericMetricRow(cat01, 'Üst Kenar Boşluğu', details.detectedMarginsMm?.top, mRule?.top, 'mm', 0.5, 'fail', sectionDist?.marginsMm.top, 'bölüm'),
      buildNumericMetricRow(cat01, 'Alt Kenar Boşluğu', details.detectedMarginsMm?.bottom, mRule?.bottom, 'mm', 0.5, 'fail', sectionDist?.marginsMm.bottom, 'bölüm'),
      buildNumericMetricRow(cat01, 'Cilt Payı (Gutter)', details.detectedMarginsMm?.gutter ?? 0, mRule?.gutter, 'mm', 1.0, 'warning', sectionDist?.marginsMm.gutter, 'bölüm'),
      buildNumericMetricRow(cat01, 'Üstbilgi Mesafesi', details.detectedMarginsMm?.header, mRule?.header, 'mm', 3.0, 'warning', sectionDist?.marginsMm.header, 'bölüm'),
      buildNumericMetricRow(cat01, 'Altbilgi Mesafesi', details.detectedMarginsMm?.footer, mRule?.footer, 'mm', 3.0, 'warning', sectionDist?.marginsMm.footer, 'bölüm')
    );

    rows.push({
      category: cat01,
      label: 'İlk Sayfa (Kapak) Koruması',
      detected: details.typographyConsistency?.hasDistinctFirstPage
        ? 'Farklı Kapak / İlk Sayfa Var'
        : 'Tek Tip İlk Sayfa',
      required: store.ruleForm.protectFirstPage ? 'Korunuyor (Aktif)' : 'Koruma Kapalı',
      status: store.ruleForm.protectFirstPage ? 'pass' : 'unknown',
    });

    // 02 · Gövde Tipografisi ve Dipnot (9 alan)
    const cat02 = CATEGORY_LABELS.typography;
    const consistency = details.typographyConsistency;
    const dist =
      consistency &&
      compiledRules?.options?.protect_first_page &&
      consistency.excludingFirstPage &&
      consistency.excludingFirstPage.bodyParagraphCount > 0
        ? consistency.excludingFirstPage
        : consistency?.allBody;

    const allowedFonts =
      compiledRules?.typography.allowed_font_families ||
      compiledRules?.typography.body_text.font_family.allowed;
    const detectedFont = details.detectedFontFamily || 'Belirlenemedi';
    const fontItems = fromTypographyDistribution(dist?.fontFamilies);

    const compiledPairs = (compiledRules?.typography.font_size_pairs || []).filter(
      (p) => p.font_family.trim() !== ''
    );
    const distinctPairSizes = new Set(
      compiledPairs
        .map((p) => p.size_pt)
        .filter((s): s is number => typeof s === 'number' && !isNaN(s))
    );
    const hasPairedSizeRules =
      compiledPairs.length >= 2 &&
      (distinctPairSizes.size >= 2 ||
        (distinctPairSizes.size >= 1 && compiledPairs.some((p) => p.size_pt == null)));

    if (hasPairedSizeRules) {
      const pairDist = dist?.fontSizePairs && dist.fontSizePairs.length > 0 ? dist.fontSizePairs : [];
      const dominantPair = pairDist[0];
      const dominantFont = dominantPair?.fontFamily || detectedFont;
      const dominantSize = dominantPair?.sizePt ?? details.detectedFontSizePt;
      const chosenPair = compiledPairs.find(
        (p) => p.font_family.trim().toLowerCase() === dominantFont.trim().toLowerCase()
      );
      const pairedRuleText = compiledPairs
        .map((p) => (p.size_pt != null ? `${p.font_family} (${p.size_pt} pt)` : p.font_family))
        .join(', ');

      const sortedPairDist = [...pairDist].sort(
        (a, b) => b.paragraphCount - a.paragraphCount || b.charCount - a.charCount
      );
      const formatPairEntryText = (
        it: { fontFamily: string; sizePt: number; paragraphCount: number },
        totalEntries: number
      ) =>
        totalEntries === 1
          ? `${it.fontFamily} · ${it.sizePt} pt`
          : `${it.fontFamily} · ${it.sizePt} pt (${Math.max(1, it.paragraphCount)} paragraf)`;

      const fallbackPairDetected =
        details.detectedFontSizePt !== undefined
          ? `${detectedFont} · ${details.detectedFontSizePt} pt`
          : detectedFont;

      const hasMixedFonts = Boolean(
        chosenPair &&
          (sortedPairDist.length > 0
            ? sortedPairDist.some(
                (it) =>
                  it.fontFamily.trim().toLowerCase() !==
                  chosenPair.font_family.trim().toLowerCase()
              )
            : fontItems.some(
                (f) =>
                  f.value.trim().toLowerCase() !== chosenPair.font_family.trim().toLowerCase()
              ))
      );

      const fontPairDetectedItems: DetectedValueListItem[] | undefined =
        sortedPairDist.length > 0
          ? sortedPairDist.map((it) => ({
              text: formatPairEntryText(it, sortedPairDist.length),
              matchState: chosenPair
                ? it.fontFamily.trim().toLowerCase() ===
                  chosenPair.font_family.trim().toLowerCase()
                  ? 'match'
                  : 'mismatch'
                : compiledPairs.some(
                    (p) =>
                      p.font_family.trim().toLowerCase() === it.fontFamily.trim().toLowerCase()
                  )
                ? 'match'
                : 'mismatch',
            }))
          : undefined;

      rows.push({
        category: cat02,
        label: 'Yazı Tipi Ailesi',
        detected:
          fontPairDetectedItems && fontPairDetectedItems.length > 0
            ? fontPairDetectedItems.map((i) => i.text).join(', ')
            : fallbackPairDetected,
        detectedItems: fontPairDetectedItems,
        required: pairedRuleText,
        status: !chosenPair ? 'fail' : hasMixedFonts ? 'warning' : 'pass',
      });

      const targetPairSize = chosenPair?.size_pt ?? null;
      let sizeStatus: ComparisonMetricRow['status'] = 'unknown';
      let sizeRequired = `Eşleşik kural (${pairedRuleText})`;
      let sizeDetectedItems: DetectedValueListItem[] | undefined;

      if (chosenPair && targetPairSize != null) {
        const dominantSizeMatches =
          dominantSize !== undefined && Math.abs(dominantSize - targetPairSize) <= 0.1;
        const hasSizeOrPairOutlier =
          sortedPairDist.length > 0
            ? sortedPairDist.some(
                (it) =>
                  Math.abs(it.sizePt - targetPairSize) > 0.1 ||
                  it.fontFamily.trim().toLowerCase() !==
                    chosenPair.font_family.trim().toLowerCase()
              )
            : fromTypographyDistribution(dist?.fontSizesPt).some(
                (s) => Math.abs(s.value - targetPairSize) > 0.1
              );

        sizeStatus = !dominantSizeMatches ? 'fail' : hasSizeOrPairOutlier ? 'warning' : 'pass';
        sizeRequired = `${targetPairSize} pt (${chosenPair.font_family} için)`;
        sizeDetectedItems =
          sortedPairDist.length > 0
            ? sortedPairDist.map((it) => ({
                text: formatPairEntryText(it, sortedPairDist.length),
                matchState:
                  Math.abs(it.sizePt - targetPairSize) <= 0.1 &&
                  it.fontFamily.trim().toLowerCase() ===
                    chosenPair.font_family.trim().toLowerCase()
                    ? 'match'
                    : 'mismatch',
              }))
            : undefined;
      } else if (!chosenPair) {
        sizeStatus = 'fail';
        sizeDetectedItems =
          sortedPairDist.length > 0
            ? sortedPairDist.map((it) => ({
                text: formatPairEntryText(it, sortedPairDist.length),
                matchState: compiledPairs.some(
                  (p) =>
                    p.font_family.trim().toLowerCase() === it.fontFamily.trim().toLowerCase() &&
                    (p.size_pt == null || Math.abs(it.sizePt - p.size_pt) <= 0.1)
                )
                  ? 'match'
                  : 'mismatch',
              }))
            : undefined;
      } else {
        sizeStatus = 'unknown';
        sizeRequired = `Belirtilmedi (${chosenPair.font_family} için)`;
        sizeDetectedItems =
          sortedPairDist.length > 0
            ? sortedPairDist.map((it) => ({
                text: formatPairEntryText(it, sortedPairDist.length),
                matchState: 'neutral',
              }))
            : undefined;
      }

      rows.push({
        category: cat02,
        label: 'Gövde Yazı Boyutu',
        detected:
          sizeDetectedItems && sizeDetectedItems.length > 0
            ? sizeDetectedItems.map((i) => i.text).join(', ')
            : details.detectedFontSizePt !== undefined
            ? `${details.detectedFontSizePt} pt`
            : '—',
        detectedItems: sizeDetectedItems,
        required: sizeRequired,
        status: sizeStatus,
      });
    } else {
      const hasOutlierFont = Boolean(
        allowedFonts &&
          allowedFonts.length > 0 &&
          fontItems.some(
            (f) =>
              !allowedFonts.some((a) => a.trim().toLowerCase() === f.value.trim().toLowerCase())
          )
      );
      rows.push({
        category: cat02,
        label: 'Yazı Tipi Ailesi',
        detected: formatCountedValues(fontItems, (v) => v, 'paragraf') || detectedFont,
        detectedItems:
          fontItems.length > 0
            ? buildCountedValueItems(fontItems, (v) => v, 'paragraf', {
                isMatch:
                  allowedFonts && allowedFonts.length > 0
                    ? (v) =>
                        allowedFonts.some(
                          (a) => a.trim().toLowerCase() === v.trim().toLowerCase()
                        )
                    : undefined,
              })
            : undefined,
        required: allowedFonts && allowedFonts.length > 0 ? allowedFonts.join(', ') : 'Belirtilmedi',
        status:
          allowedFonts && allowedFonts.length > 0
            ? !allowedFonts.some((a) => a.trim().toLowerCase() === detectedFont.trim().toLowerCase())
              ? 'fail'
              : hasOutlierFont
              ? 'warning'
              : 'pass'
            : 'unknown',
      });

      rows.push(
        buildNumericMetricRow(
          cat02,
          'Gövde Yazı Boyutu',
          details.detectedFontSizePt,
          compiledRules?.typography.body_text.size_pt,
          'pt',
          0.1,
          'fail',
          fromTypographyDistribution(dist?.fontSizesPt),
          'paragraf'
        )
      );
    }

    rows.push(
      buildNumericMetricRow(
        cat02,
        'Satır Aralığı',
        details.detectedLineSpacing,
        compiledRules?.typography.body_text.line_spacing_value,
        'satır',
        0.06,
        'fail',
        fromTypographyDistribution(dist?.lineSpacings),
        'paragraf'
      ),
      buildNumericMetricRow(
        cat02,
        'Paragraf Öncesi Boşluk',
        details.detectedSpaceBeforePt,
        compiledRules?.typography.body_text.space_before_pt,
        'pt',
        1.0,
        'warning',
        fromTypographyDistribution(dist?.spaceBeforePts),
        'paragraf'
      ),
      buildNumericMetricRow(
        cat02,
        'Paragraf Sonrası Boşluk',
        details.detectedSpaceAfterPt,
        compiledRules?.typography.body_text.space_after_pt,
        'pt',
        1.0,
        'warning',
        fromTypographyDistribution(dist?.spaceAfterPts),
        'paragraf'
      ),
      buildNumericMetricRow(
        cat02,
        'İlk Satır Girintisi',
        details.detectedFirstLineIndentCm,
        compiledRules?.typography.body_text.first_line_indent_cm,
        'cm',
        0.15,
        'warning',
        fromTypographyDistribution(dist?.firstLineIndentsCm),
        'paragraf'
      )
    );

    const targetAlign = compiledRules?.typography.body_text.alignment.allowed?.[0];
    const detectedAlign = details.detectedAlignment || 'both';
    const normTargetAlign = targetAlign ? normalizeAlignment(targetAlign) : undefined;
    const alignItems = fromTypographyDistribution(dist?.alignments);
    const hasOutlierAlign = Boolean(
      normTargetAlign &&
        alignItems.some((a) => normalizeAlignment(a.value) !== normTargetAlign)
    );
    const formatAlign = (raw: string) =>
      ALIGN_LABELS[raw] || ALIGN_LABELS[normalizeAlignment(raw) || ''] || raw;
    rows.push({
      category: cat02,
      label: 'Paragraf Hizalaması',
      detected:
        alignItems.length > 1
          ? formatCountedValues(alignItems, formatAlign, 'paragraf')
          : formatAlign(detectedAlign),
      detectedItems:
        alignItems.length > 0
          ? buildCountedValueItems(alignItems, formatAlign, 'paragraf', {
              isMatch: normTargetAlign
                ? (v) => normalizeAlignment(v) === normTargetAlign
                : undefined,
            })
          : undefined,
      required: targetAlign ? formatAlign(targetAlign) : 'Belirtilmedi',
      status: targetAlign
        ? normalizeAlignment(detectedAlign) === normTargetAlign
          ? hasOutlierAlign
            ? 'warning'
            : 'pass'
          : 'warning'
        : 'unknown',
    });

    const fnCount = details.footnotes?.count ?? 0;
    const targetFnSize = compiledRules?.typography.footnotes?.size_pt?.exact;
    const fnSizeDist = details.footnotes?.sizeDistribution;
    const fnSizeHasViolation =
      targetFnSize != null &&
      fnCount > 0 &&
      (fnSizeDist && fnSizeDist.length > 0
        ? fnSizeDist.some((it) => Math.abs(it.value - targetFnSize) > 0.1)
        : Math.abs((details.footnotes?.fontSizePt ?? 10.0) - targetFnSize) > 0.1);
    rows.push({
      category: cat02,
      label: 'Dipnot Yazı Boyutu',
      detected:
        fnCount === 0
          ? 'Dipnot Yok'
          : fnSizeDist && fnSizeDist.length > 1
          ? formatCountedValues(fnSizeDist, (v) => `${v} pt`, 'dipnot')
          : details.footnotes?.fontSizePt !== undefined
          ? `${details.footnotes.fontSizePt} pt (${fnCount} dipnot)`
          : `— (${fnCount} dipnot)`,
      detectedItems:
        fnCount > 0 && fnSizeDist && fnSizeDist.length > 0
          ? buildCountedValueItems(fnSizeDist, (v) => `${v} pt`, 'dipnot', {
              isMatch:
                targetFnSize != null
                  ? (v) => Math.abs(v - targetFnSize) <= 0.1
                  : undefined,
            })
          : undefined,
      required: targetFnSize != null ? `${targetFnSize} pt` : 'Belirtilmedi',
      status:
        targetFnSize != null && fnCount > 0
          ? fnSizeHasViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetFnSpacing = compiledRules?.typography.footnotes?.line_spacing_value?.exact;
    const fnSpacingDist = details.footnotes?.lineSpacingDistribution;
    const fnSpacingHasViolation =
      targetFnSpacing != null &&
      fnCount > 0 &&
      (fnSpacingDist && fnSpacingDist.length > 0
        ? fnSpacingDist.some((it) => Math.abs(it.value - targetFnSpacing) > 0.06)
        : Math.abs((details.footnotes?.lineSpacing ?? 1.0) - targetFnSpacing) > 0.06);
    rows.push({
      category: cat02,
      label: 'Dipnot Satır Aralığı',
      detected:
        fnCount === 0
          ? 'Dipnot Yok'
          : fnSpacingDist && fnSpacingDist.length > 1
          ? formatCountedValues(fnSpacingDist, (v) => `${v} satır`, 'dipnot')
          : details.footnotes?.lineSpacing !== undefined
          ? `${details.footnotes.lineSpacing} satır`
          : '—',
      detectedItems:
        fnCount > 0 && fnSpacingDist && fnSpacingDist.length > 0
          ? buildCountedValueItems(fnSpacingDist, (v) => `${v} satır`, 'dipnot', {
              isMatch:
                targetFnSpacing != null
                  ? (v) => Math.abs(v - targetFnSpacing) <= 0.06
                  : undefined,
            })
          : undefined,
      required: targetFnSpacing != null ? `${targetFnSpacing} satır` : 'Belirtilmedi',
      status:
        targetFnSpacing != null && fnCount > 0
          ? fnSpacingHasViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    // 03 · Başlık Formatları (H1–H4)
    const cat03 = CATEGORY_LABELS.headings;
    const allHeadings = details.headings || [];
    ([1, 2, 3, 4] as const).forEach((lvl) => {
      const levelKey = `level_${lvl}` as keyof NonNullable<DocumentRules['heading_system']>['levels'];
      rows.push(
        buildHeadingLevelRow(
          cat03,
          lvl,
          allHeadings.filter((h) => h.level === lvl),
          compiledRules?.heading_system?.levels?.[levelKey]
        )
      );
    });

    // 04 · Sayfa Numaralandırma (3 alan)
    const cat04 = CATEGORY_LABELS.page_numbering;
    const pn = details.pageNumbering;
    const targetPnPos = compiledRules?.page_numbering?.position.allowed?.[0];
    rows.push({
      category: cat04,
      label: 'Sayfa Numarası Konumu',
      detected: pn?.position ? PN_POS_LABELS[pn.position] || pn.position : 'Tespit Edilmedi',
      required: targetPnPos ? PN_POS_LABELS[targetPnPos] || targetPnPos : 'Belirtilmedi',
      status: targetPnPos
        ? pn?.position && targetPnPos.toLowerCase().includes(pn.position.toLowerCase())
          ? 'pass'
          : 'warning'
        : 'unknown',
    });

    const allowedPnStyles = compiledRules?.page_numbering?.style?.allowed;
    const targetPnStyle = allowedPnStyles?.[0];
    rows.push({
      category: cat04,
      label: 'Sayfa Numarası Biçimi',
      detected: pn?.style ? PN_STYLE_LABELS[pn.style] || pn.style : 'Tespit Edilmedi',
      required: targetPnStyle ? PN_STYLE_LABELS[targetPnStyle] || targetPnStyle : 'Belirtilmedi',
      status:
        allowedPnStyles && allowedPnStyles.length > 0
          ? pn?.style && isPageNumStyleAllowed(pn.style, allowedPnStyles)
            ? 'pass'
            : 'warning'
          : 'unknown',
    });

    const hideFirstRule = compiledRules?.page_numbering?.hide_on_first_page?.exact;
    rows.push({
      category: cat04,
      label: 'İlk Sayfada Görünürlük',
      detected:
        pn?.hasNumberOnFirstPage === true
          ? 'İlk Sayfada Görünüyor'
          : pn?.hasNumberOnFirstPage === false
          ? 'İlk Sayfada Gizli'
          : 'Tespit Edilmedi',
      required:
        hideFirstRule === true
          ? 'İlk Sayfada Gizle'
          : hideFirstRule === false
          ? 'İlk Sayfada Göster'
          : 'Belirtilmedi',
      status:
        hideFirstRule === true
          ? pn?.hasNumberOnFirstPage === false
            ? 'pass'
            : pn?.hasNumberOnFirstPage === true
            ? 'warning'
            : 'unknown'
          : hideFirstRule === false
          ? pn?.hasNumberOnFirstPage === true
            ? 'pass'
            : pn?.hasNumberOnFirstPage === false
            ? 'warning'
            : 'unknown'
          : 'unknown',
    });

    // 05 · Tablo, Şekil ve Blok Alıntı (9 alan)
    const cat05 = CATEGORY_LABELS.visuals;
    const tableCount = details.tables?.count ?? 0;
    const figureCount = details.figures?.count ?? 0;

    const vbRule = compiledRules?.visual_elements?.tables?.has_vertical_borders?.exact;
    const tblWithBorders =
      details.tables?.withVerticalBordersCount ??
      (details.tables?.hasVerticalBorders ? tableCount : 0);
    const tblWithoutBorders =
      details.tables?.withoutVerticalBordersCount ?? Math.max(0, tableCount - tblWithBorders);
    const borderItems: ValueCountItem<string>[] = [];
    if (tblWithoutBorders > 0) borderItems.push({ value: 'Dikey Çizgisiz', count: tblWithoutBorders });
    if (tblWithBorders > 0) borderItems.push({ value: 'Dikey Çizgili', count: tblWithBorders });
    borderItems.sort((a, b) => b.count - a.count);

    rows.push({
      category: cat05,
      label: 'Tablo Dikey Kenarlıkları',
      detected:
        tableCount > 0
          ? formatCountedValues(borderItems, (v) => v, 'tablo', true) ||
            (details.tables?.hasVerticalBorders
              ? `Dikey Çizgili (${tableCount} tablo)`
              : `Dikey Çizgisiz (${tableCount} tablo)`)
          : 'Tablo Yok',
      detectedItems:
        tableCount > 0 && borderItems.length > 0
          ? buildCountedValueItems(borderItems, (v) => v, 'tablo', {
              alwaysIncludeCountForSingle: true,
              isMatch:
                vbRule === false
                  ? (v) => v === 'Dikey Çizgisiz'
                  : vbRule === true
                  ? (v) => v === 'Dikey Çizgili'
                  : undefined,
            })
          : undefined,
      required:
        vbRule === false
          ? 'Dikey Çizgisiz (APA)'
          : vbRule === true
          ? 'Tam Kenarlıklı (Dikey Çizgili)'
          : 'Belirtilmedi',
      status:
        vbRule != null && tableCount > 0
          ? (vbRule === false ? tblWithBorders === 0 : tblWithoutBorders === 0)
            ? 'pass'
            : 'warning'
          : 'unknown',
    });

    const targetTablePt = compiledRules?.visual_elements?.tables?.font_size_pt?.exact;
    const tblSizeDist = details.tables?.fontSizeDistribution;
    const tblSizeHasViolation =
      targetTablePt != null &&
      tableCount > 0 &&
      (tblSizeDist && tblSizeDist.length > 0
        ? tblSizeDist.some((it) => Math.abs(it.value - targetTablePt) > 0.1)
        : details.tables?.fontSizePt !== undefined &&
          Math.abs(details.tables.fontSizePt - targetTablePt) > 0.1);
    rows.push({
      category: cat05,
      label: 'Tablo İçi Yazı Boyutu',
      detected:
        tableCount === 0
          ? 'Tablo Yok'
          : tblSizeDist && tblSizeDist.length > 1
          ? formatCountedValues(tblSizeDist, (v) => `${v} pt`, 'tablo')
          : details.tables?.fontSizePt !== undefined
          ? `${details.tables.fontSizePt} pt`
          : '—',
      detectedItems:
        tableCount > 0 && tblSizeDist && tblSizeDist.length > 0
          ? buildCountedValueItems(tblSizeDist, (v) => `${v} pt`, 'tablo', {
              isMatch:
                targetTablePt != null
                  ? (v) => Math.abs(v - targetTablePt) <= 0.1
                  : undefined,
            })
          : undefined,
      required: targetTablePt != null ? `${targetTablePt} pt` : 'Belirtilmedi',
      status:
        targetTablePt != null &&
        tableCount > 0 &&
        ((tblSizeDist && tblSizeDist.length > 0) || details.tables?.fontSizePt !== undefined)
          ? tblSizeHasViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const detectedTblCapPt = details.tables?.captionFontSizePt;
    const tblCapSizeDist = details.tables?.captionSizeDistribution;
    const targetTblCapPt = compiledRules?.visual_elements?.tables?.caption_font_size_pt?.exact;
    const hasTblCaptionSizeData = Boolean(
      (tblCapSizeDist && tblCapSizeDist.length > 0) || detectedTblCapPt !== undefined
    );
    const tblCapSizeViolation =
      targetTblCapPt != null &&
      tableCount > 0 &&
      (!hasTblCaptionSizeData ||
        (tblCapSizeDist && tblCapSizeDist.length > 0
          ? tblCapSizeDist.some((it) => Math.abs(it.value - targetTblCapPt) > 0.1)
          : detectedTblCapPt !== undefined && Math.abs(detectedTblCapPt - targetTblCapPt) > 0.1));
    rows.push({
      category: cat05,
      label: 'Tablo Başlığı Puntosu',
      detected:
        tableCount === 0
          ? 'Tablo Yok'
          : tblCapSizeDist && tblCapSizeDist.length > 1
          ? formatCountedValues(tblCapSizeDist, (v) => `${v} pt`, 'adet')
          : detectedTblCapPt !== undefined
          ? `${detectedTblCapPt} pt`
          : 'Başlık Tespit Edilmedi',
      detectedItems:
        tableCount > 0 && tblCapSizeDist && tblCapSizeDist.length > 0
          ? buildCountedValueItems(tblCapSizeDist, (v) => `${v} pt`, 'adet', {
              isMatch:
                targetTblCapPt != null
                  ? (v) => Math.abs(v - targetTblCapPt) <= 0.1
                  : undefined,
            })
          : undefined,
      required: targetTblCapPt != null ? `${targetTblCapPt} pt` : 'Belirtilmedi',
      status:
        targetTblCapPt != null && tableCount > 0
          ? tblCapSizeViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetTblCap = normalizeCaptionPosition(
      compiledRules?.visual_elements?.tables?.caption_position?.allowed?.[0]
    );
    rows.push(
      buildCaptionPositionRow({
        category: cat05,
        label: 'Tablo Başlığı Konumu',
        entityCount: tableCount,
        emptyLabel: 'Tablo Yok',
        aboveLabel: 'Tablonun Üstünde',
        belowLabel: 'Tablonun Altında',
        posCounts: details.tables?.captionPositionCounts,
        detectedPos: details.tables?.captionPosition,
        targetPos: targetTblCap,
      })
    );

    const detectedFigCapPt = details.figures?.captionFontSizePt;
    const figCapSizeDist = details.figures?.captionSizeDistribution;
    const targetFigCapPt = compiledRules?.visual_elements?.figures?.caption_font_size_pt?.exact;
    const hasFigCaptionSizeData = Boolean(
      (figCapSizeDist && figCapSizeDist.length > 0) || detectedFigCapPt !== undefined
    );
    const figCapSizeViolation =
      targetFigCapPt != null &&
      figureCount > 0 &&
      (!hasFigCaptionSizeData ||
        (figCapSizeDist && figCapSizeDist.length > 0
          ? figCapSizeDist.some((it) => Math.abs(it.value - targetFigCapPt) > 0.1)
          : detectedFigCapPt !== undefined && Math.abs(detectedFigCapPt - targetFigCapPt) > 0.1));
    rows.push({
      category: cat05,
      label: 'Şekil Başlığı Puntosu',
      detected:
        figureCount === 0
          ? 'Şekil Yok'
          : figCapSizeDist && figCapSizeDist.length > 1
          ? formatCountedValues(figCapSizeDist, (v) => `${v} pt`, 'adet')
          : detectedFigCapPt !== undefined
          ? `${detectedFigCapPt} pt`
          : 'Başlık Tespit Edilmedi',
      detectedItems:
        figureCount > 0 && figCapSizeDist && figCapSizeDist.length > 0
          ? buildCountedValueItems(figCapSizeDist, (v) => `${v} pt`, 'adet', {
              isMatch:
                targetFigCapPt != null
                  ? (v) => Math.abs(v - targetFigCapPt) <= 0.1
                  : undefined,
            })
          : undefined,
      required: targetFigCapPt != null ? `${targetFigCapPt} pt` : 'Belirtilmedi',
      status:
        targetFigCapPt != null && figureCount > 0
          ? figCapSizeViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetFigCap = normalizeCaptionPosition(
      compiledRules?.visual_elements?.figures?.caption_position?.allowed?.[0]
    );
    rows.push(
      buildCaptionPositionRow({
        category: cat05,
        label: 'Şekil Başlığı Konumu',
        entityCount: figureCount,
        emptyLabel: 'Şekil Yok',
        aboveLabel: 'Şeklin Üstünde',
        belowLabel: 'Şeklin Altında',
        posCounts: details.figures?.captionPositionCounts,
        detectedPos: details.figures?.captionPosition,
        targetPos: targetFigCap,
      })
    );

    const bqCount = details.blockQuotes?.count ?? 0;
    const targetBqPt = compiledRules?.typography.block_quotes?.size_pt?.exact;
    const bqSizeDist = details.blockQuotes?.sizeDistribution;
    const bqSizeViolation =
      targetBqPt != null &&
      bqCount > 0 &&
      (bqSizeDist && bqSizeDist.length > 0
        ? bqSizeDist.some((it) => Math.abs(it.value - targetBqPt) > 0.1)
        : Math.abs((details.blockQuotes?.fontSizePt ?? 12.0) - targetBqPt) > 0.1);
    rows.push({
      category: cat05,
      label: 'Blok Alıntı Yazı Boyutu',
      detected:
        bqCount === 0
          ? 'Blok Alıntı Yok'
          : bqSizeDist && bqSizeDist.length > 1
          ? formatCountedValues(bqSizeDist, (v) => `${v} pt`, 'alıntı')
          : details.blockQuotes?.fontSizePt !== undefined
          ? `${details.blockQuotes.fontSizePt} pt (${bqCount} alıntı)`
          : `— (${bqCount} alıntı)`,
      detectedItems:
        bqCount > 0 && bqSizeDist && bqSizeDist.length > 0
          ? buildCountedValueItems(bqSizeDist, (v) => `${v} pt`, 'alıntı', {
              isMatch:
                targetBqPt != null ? (v) => Math.abs(v - targetBqPt) <= 0.1 : undefined,
            })
          : undefined,
      required: targetBqPt != null ? `${targetBqPt} pt` : 'Belirtilmedi',
      status:
        targetBqPt != null && bqCount > 0
          ? bqSizeViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetBqSpacing = compiledRules?.typography.block_quotes?.line_spacing_value?.exact;
    const bqSpacingDist = details.blockQuotes?.lineSpacingDistribution;
    const bqSpacingViolation =
      targetBqSpacing != null &&
      bqCount > 0 &&
      (bqSpacingDist && bqSpacingDist.length > 0
        ? bqSpacingDist.some((it) => Math.abs(it.value - targetBqSpacing) > 0.06)
        : details.blockQuotes?.lineSpacing !== undefined &&
          Math.abs(details.blockQuotes.lineSpacing - targetBqSpacing) > 0.06);
    rows.push({
      category: cat05,
      label: 'Blok Alıntı Satır Aralığı',
      detected:
        bqCount === 0
          ? 'Blok Alıntı Yok'
          : bqSpacingDist && bqSpacingDist.length > 1
          ? formatCountedValues(bqSpacingDist, (v) => `${v} satır`, 'alıntı')
          : details.blockQuotes?.lineSpacing !== undefined
          ? `${details.blockQuotes.lineSpacing} satır`
          : '—',
      detectedItems:
        bqCount > 0 && bqSpacingDist && bqSpacingDist.length > 0
          ? buildCountedValueItems(bqSpacingDist, (v) => `${v} satır`, 'alıntı', {
              isMatch:
                targetBqSpacing != null
                  ? (v) => Math.abs(v - targetBqSpacing) <= 0.06
                  : undefined,
            })
          : undefined,
      required: targetBqSpacing != null ? `${targetBqSpacing} satır` : 'Belirtilmedi',
      status:
        targetBqSpacing != null &&
        bqCount > 0 &&
        ((bqSpacingDist && bqSpacingDist.length > 0) ||
          details.blockQuotes?.lineSpacing !== undefined)
          ? bqSpacingViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    const targetBqIndent = compiledRules?.typography.block_quotes?.left_indent_cm?.exact;
    const bqIndentDist = details.blockQuotes?.leftIndentDistribution;
    const bqIndentViolation =
      targetBqIndent != null &&
      bqCount > 0 &&
      (bqIndentDist && bqIndentDist.length > 0
        ? bqIndentDist.some((it) => Math.abs(it.value - targetBqIndent) > 0.2)
        : Math.abs((details.blockQuotes?.leftIndentCm ?? 1.0) - targetBqIndent) > 0.2);
    rows.push({
      category: cat05,
      label: 'Blok Alıntı Sol Girintisi',
      detected:
        bqCount === 0
          ? 'Blok Alıntı Yok'
          : bqIndentDist && bqIndentDist.length > 1
          ? formatCountedValues(bqIndentDist, (v) => `${v} cm`, 'alıntı')
          : details.blockQuotes?.leftIndentCm !== undefined
          ? `${details.blockQuotes.leftIndentCm} cm`
          : '—',
      detectedItems:
        bqCount > 0 && bqIndentDist && bqIndentDist.length > 0
          ? buildCountedValueItems(bqIndentDist, (v) => `${v} cm`, 'alıntı', {
              isMatch:
                targetBqIndent != null
                  ? (v) => Math.abs(v - targetBqIndent) <= 0.2
                  : undefined,
            })
          : undefined,
      required: targetBqIndent != null ? `${targetBqIndent} cm` : 'Belirtilmedi',
      status:
        targetBqIndent != null && bqCount > 0
          ? bqIndentViolation
            ? 'warning'
            : 'pass'
          : 'unknown',
    });

    // 06 · Kelime Sınırı (1 alan)
    const cat06 = CATEGORY_LABELS.content;
    const totalWords = details.totalWordCount ?? 0;
    const minW = compiledRules?.content_constraints?.total_words.min ?? 0;
    const maxW = compiledRules?.content_constraints?.total_words.max ?? Infinity;
    const hasWordRule = Boolean(compiledRules?.content_constraints && (minW > 0 || maxW < Infinity));
    rows.push({
      category: cat06,
      label: 'Toplam Kelime Sayısı',
      detected: `${totalWords.toLocaleString('tr-TR')} kelime`,
      required: hasWordRule
        ? `${minW > 0 ? `Min: ${minW.toLocaleString('tr-TR')}` : ''} ${
            maxW < Infinity ? `Max: ${maxW.toLocaleString('tr-TR')}` : ''
          }`.trim()
        : 'Belirtilmedi',
      status: hasWordRule ? (totalWords >= minW && totalWords <= maxW ? 'pass' : 'warning') : 'unknown',
    });

    return rows;
  }, [activeFileDetails, compiledRules, store.ruleForm.protectFirstPage]);

  const handleDownloadFixedDocx = () => {
    if (!store.fixedDocxBlob) return;
    const url = URL.createObjectURL(store.fixedDocxBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = store.fixedFileName || 'duzeltilmis_belge.docx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const triggerAutoFix = async () => {
    if (!compiledRules) return;
    store.clearError();
    try {
      await store.handleAutoFix(compiledRules);
    } catch {
      // Error state is stored in useDocumentStore.errorMessage and rendered inline
    }
  };

  const isSplitPreview = previewMode === 'split' && Boolean(store.fixedDocxBlob);
  const isOriginalSlotVisible =
    isSplitPreview || !store.fixedDocxBlob || store.activeDocVersion === 'original';
  const isFixedSlotVisible =
    Boolean(store.fixedDocxBlob) &&
    (isSplitPreview || store.activeDocVersion === 'fixed');

  return (
    <div className="flex-1 px-3.5 py-3.5 sm:px-6 lg:px-8 space-y-4 max-w-5xl mx-auto w-full">
      {!hasFile ? (
        <DocumentUploadArea
          isUploading={store.isUploading}
          uploadPhase={store.uploadPhase}
          onFileUpload={store.handleFileUpload}
          onOpenLegal={onOpenLegal}
          errorMessage={store.errorMessage}
          onClearError={store.clearError}
        />
      ) : (
        <div className="space-y-3.5">
          {/* Uygulama içi Hata Uyarısı */}
          {store.errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40 px-3.5 py-3 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <p className="text-[13px] text-rose-800 dark:text-rose-200 leading-relaxed flex-1">
                {store.errorMessage}
              </p>
              <button
                type="button"
                onClick={store.clearError}
                aria-label="Uyarıyı kapat"
                className="w-6 h-6 -mr-1 -mt-0.5 rounded inline-flex items-center justify-center text-rose-500 hover:text-rose-800 dark:text-rose-400 dark:hover:text-rose-200 hover:bg-rose-100/80 dark:hover:bg-rose-900/40 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Mobil Odaklı Kompakt Belge & Düzeltme Kartı */}
          <div className="bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] rounded-lg p-3.5 sm:px-4 space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3">
            <div className="flex items-start sm:items-center justify-between gap-2.5 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-md border bg-[#1E3A5F]/[0.07] text-[#1E3A5F] border-[#1E3A5F]/15 dark:bg-[#284B7A]/20 dark:text-[#9FC0E6] dark:border-[#3A6396]/40 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate max-w-[200px] xs:max-w-xs sm:max-w-sm">
                      {store.fileName || 'Belge.docx'}
                    </h3>
                    {isViewingFixed && (
                      <span className="text-[11px] font-medium px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60">
                        Düzeltilmiş Sürüm
                      </span>
                    )}
                    {store.isFixStale && (
                      <span className="text-[11px] font-medium px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900/60">
                        Kurallar değişti
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 truncate">
                    {activeFileDetails
                      ? `${activeFileDetails.totalWordCount ?? 0} kelime · ${activeFileDetails.detectedFontFamily} ${activeFileDetails.detectedFontSizePt} pt · ${activeRuleCount} kural`
                      : `${activeRuleCount} kural devrede`}
                  </p>
                </div>
              </div>

              {/* Mobilde sağ üstte tek dokunuş Belge Değiştir / Sil butonu */}
              <button
                type="button"
                onClick={store.resetDocument}
                className="sm:hidden w-10 h-10 -mr-1 -mt-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                title="Farklı bir belge yükle"
                aria-label="Farklı bir belge yükle"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center sm:justify-end gap-2 shrink-0">
              {!store.fixedDocxBlob ? (
                <button
                  type="button"
                  onClick={triggerAutoFix}
                  disabled={store.isFixing || !compiledRules || activeRuleCount === 0}
                  className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-md bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white text-sm sm:text-xs font-semibold sm:font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                >
                  {store.isFixing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Belge işleniyor...</span>
                    </>
                  ) : (
                    <>
                      <Wrench className="w-4 h-4" />
                      <span>Kurallara Göre Düzelt</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    {store.isFixStale ? (
                      <button
                        type="button"
                        onClick={triggerAutoFix}
                        disabled={store.isFixing}
                        className="flex-1 sm:flex-none h-10 sm:h-9 px-3 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] text-slate-700 dark:text-slate-200 hover:bg-[#F3F5F8] dark:hover:bg-[#1E2738] text-[13px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${store.isFixing ? 'animate-spin' : ''}`} />
                        <span>{store.isFixing ? 'Belge işleniyor...' : 'Yeniden Düzelt'}</span>
                      </button>
                    ) : remainingFixableCount > 0 ? (
                      <button
                        type="button"
                        onClick={triggerAutoFix}
                        disabled={store.isFixing || !compiledRules}
                        className="flex-1 sm:flex-none h-10 sm:h-9 px-3 rounded-md border border-[#1E3A5F]/25 dark:border-[#3A6396]/50 bg-[#1E3A5F]/[0.06] hover:bg-[#1E3A5F]/[0.12] text-[#1E3A5F] dark:bg-[#284B7A]/20 dark:hover:bg-[#284B7A]/35 dark:text-[#9FC0E6] text-[13px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {store.isFixing && store.pendingFixTarget === 'all' ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Belge işleniyor...</span>
                          </>
                        ) : (
                          <>
                            <Wrench className="w-3.5 h-3.5" />
                            <span>Kalanları Düzelt ({remainingFixableCount})</span>
                          </>
                        )}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => {
                        store.clearError();
                        store.handleUndoAllFixes();
                      }}
                      disabled={store.isFixing}
                      className="flex-1 sm:flex-none h-10 sm:h-9 px-3 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] text-slate-600 dark:text-slate-300 hover:bg-[#F3F5F8] dark:hover:bg-[#1E2738] hover:text-slate-900 dark:hover:text-slate-100 text-[13px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Tümünü Geri Al</span>
                    </button>

                    {store.appliedFixes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => store.setShowAppliedFixesList((prev) => !prev)}
                        className="flex-1 sm:flex-none h-10 sm:h-9 px-3 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#161D2B] text-slate-600 dark:text-slate-300 hover:bg-[#F3F5F8] dark:hover:bg-[#1E2738] text-[13px] sm:text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <span>{store.appliedFixes.length} işlem</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            store.showAppliedFixesList ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadFixedDocx}
                    className="w-full sm:w-auto h-11 sm:h-9 px-4 rounded-md bg-[#1E3A5F] hover:bg-[#162C49] text-white dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white text-sm sm:text-xs font-semibold sm:font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>İndir (.docx)</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={store.resetDocument}
                className="hidden sm:inline-flex h-9 px-2.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 text-xs font-medium items-center gap-1 cursor-pointer transition-colors"
                title="Farklı bir belge yükle"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Değiştir</span>
              </button>
            </div>
          </div>

          {/* Uygulanan Düzeltmeler Özeti */}
          {store.fixedDocxBlob && store.appliedFixes.length > 0 && store.showAppliedFixesList && (
            <div className="bg-white dark:bg-[#111620] border border-slate-200/90 dark:border-[#232D3F] rounded-lg px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  Uygulanan düzeltmeler ({store.appliedFixes.length})
                </span>
                <button
                  type="button"
                  onClick={() => store.setShowAppliedFixesList(false)}
                  className="py-1 px-2 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                >
                  Gizle
                </button>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[13px] text-slate-600 dark:text-slate-300">
                {store.appliedFixes.map((fix, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-4 h-4 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{fix}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Sekme Navigasyonu */}
          <AuditTabsNav
            activeTab={store.activeMainTab}
            onTabChange={store.setActiveMainTab}
            rules={compiledRules}
            auditReport={auditReport}
          />

          {/* Canlı Orijinal ↔ Düzeltilmiş Geçiş Çubuğu (Rapor, Ölçümler ve Önizleme için ortak) */}
          {store.fixedDocxBlob && (
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#111620] p-2 rounded-lg border border-slate-200/90 dark:border-[#232D3F]">
              <div className="flex items-center gap-1 bg-[#F3F5F8] dark:bg-[#161D2B] p-0.5 rounded-md flex-1 sm:flex-none">
                <button
                  type="button"
                  onClick={() => {
                    if (store.activeMainTab === 'preview') setPreviewMode('single');
                    store.setActiveDocVersion('original');
                  }}
                  className={`flex-1 sm:flex-none h-9 px-3 rounded text-[13px] font-medium transition-colors cursor-pointer ${
                    (store.activeMainTab !== 'preview' || previewMode === 'single') &&
                    store.activeDocVersion === 'original'
                      ? 'bg-white text-[#1E3A5F] shadow-2xs dark:bg-[#222E42] dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Orijinal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (store.activeMainTab === 'preview') setPreviewMode('single');
                    store.setActiveDocVersion('fixed');
                  }}
                  className={`flex-1 sm:flex-none h-9 px-3 rounded text-[13px] font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    (store.activeMainTab !== 'preview' || previewMode === 'single') &&
                    store.activeDocVersion === 'fixed'
                      ? 'bg-white text-[#1E3A5F] shadow-2xs dark:bg-[#222E42] dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span>Düzeltilmiş</span>
                  {store.fixedFileDetails && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </button>
              </div>

              {store.activeMainTab === 'preview' && (
                <button
                  type="button"
                  onClick={() => setPreviewMode((prev) => (prev === 'single' ? 'split' : 'single'))}
                  className={`h-9 px-3 rounded-md border text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                    previewMode === 'split'
                      ? 'bg-[#1E3A5F] hover:bg-[#162C49] text-white border-[#1E3A5F] dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:text-white dark:border-[#284B7A]'
                      : 'border-slate-200/90 dark:border-[#232D3F] text-slate-600 dark:text-slate-300 hover:bg-[#F3F5F8] dark:hover:bg-[#161D2B]'
                  }`}
                >
                  <Columns className="w-4 h-4" />
                  <span>{previewMode === 'split' ? 'Tek Ekran' : 'Karşılaştır'}</span>
                </button>
              )}
            </div>
          )}

          {/* Sekme 1: Denetim Raporu */}
          {store.activeMainTab === 'report' && (
            <AuditIssuesList
              rules={compiledRules}
              auditReport={auditReport}
              activeFilter={store.activeFilter}
              onFilterChange={store.setActiveFilter}
              issueActions={issueActions}
              pinnedOriginalSeverities={pinnedOriginalSeverities}
            />
          )}

          {/* Sekme 2: Değerler & Ölçümler */}
          {store.activeMainTab === 'metrics' && (
            <MetricsComparison metrics={comparisonMetrics} />
          )}

          {/* Sekme 3: Belge Önizleme (React.lazy + Idle Arka Plan Ön-Sayfalama + Tek Paylaşılan WASM Worker) */}
          {isPreviewMounted && store.docxSource && (
            <div
              className={
                isPreviewTabActive
                  ? 'block space-y-3'
                  : 'h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none'
              }
              aria-hidden={!isPreviewTabActive}
            >
              <Suspense fallback={<PreviewLoadingFallback />}>
                <DocxPreviewProvider warmup>
                  {/* Mobilde alt alta, masaüstünde yan yana karşılaştırma; offscreen yuvalarda genişlik & visibility korunur */}
                  <div className={isSplitPreview ? 'grid grid-cols-1 lg:grid-cols-2 gap-4' : 'space-y-0'}>
                    <div
                      className={
                        isOriginalSlotVisible
                          ? isSplitPreview
                            ? 'space-y-1.5 min-w-0'
                            : 'block'
                          : 'h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none'
                      }
                      aria-hidden={!isOriginalSlotVisible}
                    >
                      {isSplitPreview && (
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                          Orijinal Belge
                        </div>
                      )}
                      <DocxDocumentViewer
                        fileOrUrlOrBuffer={store.docxSource}
                        fileName={store.fileName || 'Belge.docx'}
                        documentHint={originalDocumentHint}
                        isActive={isPreviewTabActive && isOriginalSlotVisible}
                      />
                    </div>

                    {effectiveFixedPreviewBlob && (
                      <div
                        className={
                          isFixedSlotVisible
                            ? isSplitPreview
                              ? 'space-y-1.5 min-w-0'
                              : 'block'
                            : 'h-0 !mt-0 overflow-hidden opacity-0 pointer-events-none select-none'
                        }
                        aria-hidden={!isFixedSlotVisible}
                      >
                        {isSplitPreview && (
                          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 px-1">
                            Düzeltilmiş Belge
                          </div>
                        )}
                        <DocxDocumentViewer
                          fileOrUrlOrBuffer={effectiveFixedPreviewBlob}
                          fileName={store.fixedFileName || 'Duzeltilmis.docx'}
                          documentHint={fixedDocumentHint}
                          onDownloadDocx={handleDownloadFixedDocx}
                          isActive={isPreviewTabActive && isFixedSlotVisible}
                        />
                      </div>
                    )}
                  </div>
                </DocxPreviewProvider>
              </Suspense>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
