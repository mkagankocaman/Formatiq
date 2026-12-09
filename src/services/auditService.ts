import {
  DocumentRules,
  DocumentAnalysisState,
  AuditReportResult,
} from '../types/document';
import { AuditLocale, runDocumentAuditEngine } from '../core/auditor';
import { AutoFixResult } from '../core/autofixer';
import { parseDocxWithWorker, autoFixDocxWithWorker } from './docxWorkerService';

/**
 * Adapter Service Layer:
 * Decouples Core Processing Engine & Web APIs from React Presentation components.
 */
export class AuditService {
  /**
   * Parses uploaded .docx file via Web Worker (or main thread fallback) and returns extracted state + raw text
   */
  static async parseDocx(
    file: File | Blob | ArrayBuffer
  ): Promise<{ text: string; fileInfo: DocumentAnalysisState['fileInfo'] }> {
    return parseDocxWithWorker(file);
  }

  /**
   * Pure audit computation from extracted state and manual document rules
   */
  static computeAuditReport(
    state: DocumentAnalysisState,
    rules: DocumentRules | null,
    locale: AuditLocale = 'tr'
  ): AuditReportResult {
    return runDocumentAuditEngine(state, rules, locale);
  }

  /**
   * Executes XML-level AutoFix via Web Worker (or main thread fallback)
   */
  static async autoFix(
    targetInput: File | Blob | ArrayBuffer,
    rules: DocumentRules,
    fileName: string,
    locale: AuditLocale = 'tr'
  ): Promise<AutoFixResult> {
    return autoFixDocxWithWorker(targetInput, rules, fileName, locale);
  }
}
