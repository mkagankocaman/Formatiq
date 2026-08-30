import {
  InstituteRules,
  AuditIssue,
  AuditReportResult,
  ThesisAnalysisState
} from '../../types/thesis';
import { checkPageMargins } from './marginChecker';
import { checkTypography } from './typographyChecker';
import { checkHeadings } from './headingChecker';
import { checkPageNumbering } from './numberingChecker';
import { checkVisualElements } from './visualsChecker';
import { checkBibliography } from './bibliographyChecker';
import { checkContentConstraints } from './contentChecker';
import { calculateAuditScore } from './scoreCalculator';

export * from './marginChecker';
export * from './typographyChecker';
export * from './headingChecker';
export * from './numberingChecker';
export * from './visualsChecker';
export * from './bibliographyChecker';
export * from './contentChecker';
export * from './scoreCalculator';

export function runThesisAuditEngine(
  state: ThesisAnalysisState,
  rules: InstituteRules | null
): AuditReportResult {
  if (!rules) {
    return {
      score: 0,
      timestamp: new Date().toISOString(),
      instituteId: 'none',
      universityName: 'Seçilmedi',
      instituteName: 'Seçilmedi',
      issues: [],
      summaryStats: {
        critical: 0,
        warning: 0,
        info: 0,
        success: 0,
        total: 0
      }
    };
  }

  const issues: AuditIssue[] = [
    ...checkPageMargins(state, rules),
    ...checkTypography(state, rules),
    ...checkHeadings(state, rules),
    ...checkPageNumbering(state, rules),
    ...checkVisualElements(state, rules),
    ...checkBibliography(state, rules),
    ...checkContentConstraints(state, rules)
  ];

  const { score, summaryStats } = calculateAuditScore(issues);

  return {
    score,
    timestamp: new Date().toISOString(),
    instituteId: rules.institute_metadata.id,
    universityName: rules.institute_metadata.university,
    instituteName: rules.institute_metadata.institute,
    issues,
    summaryStats
  };
}
