import { AuditIssue } from '../../types/thesis';

export interface ScoreCalculationResult {
  score: number;
  summaryStats: {
    critical: number;
    warning: number;
    info: number;
    success: number;
    total: number;
  };
}

export function calculateAuditScore(issues: AuditIssue[]): ScoreCalculationResult {
  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const successCount = issues.filter((i) => i.severity === 'success').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;

  let score = 100;
  score -= criticalCount * 20;
  score -= warningCount * 8;
  if (score < 10 && criticalCount > 0) score = 15;
  if (score < 0) score = 0;
  if (criticalCount === 0 && warningCount === 0 && successCount > 0) score = 100;

  return {
    score,
    summaryStats: {
      critical: criticalCount,
      warning: warningCount,
      info: infoCount,
      success: successCount,
      total: issues.length
    }
  };
}
