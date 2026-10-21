import {
  InstituteRules,
  ThesisAnalysisState,
  AuditReportResult
} from '../types/thesis';
import { runThesisAuditEngine } from '../core/auditor';
import { AutoFixResult } from '../core/autofixer';
import { exportReportAsPdf, exportReportAsMarkdown, generateDocxBlob } from '../core/exporter';
import { parseDocxWithWorker, autoFixDocxWithWorker } from './docxWorkerService';

/**
 * Adapter Service Layer:
 * Decouples Core Processing Engine & Web APIs from React Presentation components.
 */
export class AuditService {
  /**
   * Parses uploaded .docx file via Web Worker and returns extracted state + raw text
   */
  static async parseDocx(
    file: File | Blob | ArrayBuffer
  ): Promise<{ text: string; fileInfo: ThesisAnalysisState['fileInfo'] }> {
    return parseDocxWithWorker(file);
  }

  /**
   * Pure audit computation from state and institute rules
   */
  static computeAuditReport(
    state: ThesisAnalysisState,
    rules: InstituteRules | null
  ): AuditReportResult {
    return runThesisAuditEngine(state, rules);
  }

  /**
   * Invokes Gemini AI Academic Structure analysis via backend API
   */
  static async fetchAiAcademicAnalysis(
    currentState: ThesisAnalysisState,
    selectedInstitute: InstituteRules,
    fileName: string,
    thesisText: string
  ): Promise<NonNullable<AuditReportResult['aiFeedback']>> {
    const textSample = (thesisText || '').slice(0, 8000);
    const headingsData =
      currentState.fileInfo?.headings?.slice(0, 30).map((h) => ({
        level: h.level,
        text: h.text,
        fontSizePt: h.fontSizePt,
        bold: h.bold
      })) || [];

    const degreeLabel =
      currentState.degreeType === 'doctorate' ? 'doktora' : 'yüksek lisans';

    const response = await fetch('/api/gemini/audit-thesis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        thesisText: textSample,
        universityName: selectedInstitute.institute_metadata.university,
        instituteName: selectedInstitute.institute_metadata.institute,
        degreeType: degreeLabel,
        headings: headingsData,
        fileName: fileName || 'Tez Belgesi'
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `AI Analiz Hatası (${response.status})`);
    }

    const data = await response.json();
    if (!data.aiFeedback) {
      throw new Error(data.error || 'AI Analiz sonucu alınamadı.');
    }

    return {
      ...data.aiFeedback,
      isFallback: Boolean(data.isFallback)
    };
  }

  /**
   * Executes XML-level AutoFix via Web Worker
   */
  static async autoFix(
    targetInput: any,
    rules: InstituteRules,
    fileName: string
  ): Promise<AutoFixResult> {
    return autoFixDocxWithWorker(targetInput, rules, fileName);
  }

  /**
   * Generates sample docx blob
   */
  static async generateSampleDocx(sample: any, rules?: InstituteRules): Promise<Blob> {
    return generateDocxBlob(sample, rules);
  }

  /**
   * Exports audit report to PDF
   */
  static exportPdf(
    report: AuditReportResult,
    fileName: string,
    rules: InstituteRules | null,
    fileDetails: any
  ): void {
    exportReportAsPdf(report, fileName, rules, fileDetails);
  }

  /**
   * Exports audit report to Markdown
   */
  static exportMarkdown(
    report: AuditReportResult,
    fileName: string,
    rules: InstituteRules | null,
    fileDetails: any
  ): void {
    exportReportAsMarkdown(report, fileName, rules, fileDetails);
  }
}
