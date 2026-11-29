import {
  DocumentRules,
  AuditIssue,
  AuditReportResult,
  DocumentAnalysisState,
} from '../../types/document';
import { checkPageMargins } from './marginChecker';
import { checkTypography } from './typographyChecker';
import { checkHeadings } from './headingChecker';
import { checkPageNumbering } from './numberingChecker';
import { checkVisualElements } from './visualsChecker';
import { checkContentConstraints } from './contentChecker';
import { calculateAuditSummary } from './scoreCalculator';

export * from './ruleNormalizer';
export * from './marginChecker';
export * from './typographyChecker';
export * from './headingChecker';
export * from './numberingChecker';
export * from './visualsChecker';
export * from './contentChecker';
export * from './scoreCalculator';

export function runDocumentAuditEngine(
  state: DocumentAnalysisState,
  rules: DocumentRules | null
): AuditReportResult {
  if (!rules) {
    return {
      timestamp: new Date().toISOString(),
      issues: [],
      summaryStats: {
        critical: 0,
        warning: 0,
        info: 0,
        success: 0,
        total: 0,
      },
    };
  }

  const issues: AuditIssue[] = [
    ...checkPageMargins(state, rules),
    ...checkTypography(state, rules),
    ...checkHeadings(state, rules),
    ...checkPageNumbering(state, rules),
    ...checkVisualElements(state, rules),
    ...checkContentConstraints(state, rules),
  ];

  const { summaryStats } = calculateAuditSummary(issues);

  return {
    timestamp: new Date().toISOString(),
    issues,
    summaryStats,
  };
}

export const runThesisAuditEngine = runDocumentAuditEngine;
