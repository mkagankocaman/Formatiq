import { AuditIssue, AuditReportResult } from '../../types/document';

export interface SummaryCalculationResult {
  summaryStats: AuditReportResult['summaryStats'];
}

/**
 * Computes issue count breakdown by severity without any artificial 0-100 score.
 */
export function calculateAuditSummary(issues: AuditIssue[]): SummaryCalculationResult {
  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const successCount = issues.filter((i) => i.severity === 'success').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  return {
    summaryStats: {
      critical: criticalCount,
      warning: warningCount,
      info: infoCount,
      success: successCount,
      total: issues.length,
    },
  };
}

export const calculateAuditScore = calculateAuditSummary;
