import * as Comlink from 'comlink';
import { parseDocxFile, ExtractedDocxData } from '../core/parser/openXmlParser';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import type { AuditLocale } from '../core/auditor/distributionFormatter';
import { DocumentRules } from '../types/document';

export interface WorkerAutoFixResult {
  fixedArrayBuffer: ArrayBuffer;
  appliedFixes: string[];
  fixedFileName: string;
  originalFileName: string;
  reparsed?: ExtractedDocxData;
}

export const docxWorkerApi = {
  async parseDocx(fileBuffer: ArrayBuffer): Promise<ExtractedDocxData> {
    return await parseDocxFile(fileBuffer);
  },

  async autoFixDocx(
    fileBuffer: ArrayBuffer,
    rules: DocumentRules,
    customFileName?: string,
    locale: AuditLocale = 'tr'
  ): Promise<WorkerAutoFixResult> {
    const blob = new Blob([fileBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const result = await autoFixDocxWithRules(blob, rules, customFileName, locale);
    const fixedArrayBuffer = await result.fixedBlob.arrayBuffer();

    // Re-parse inside the same Worker turn before transferring ownership of fixedArrayBuffer
    let reparsed: ExtractedDocxData | undefined;
    try {
      reparsed = await parseDocxFile(fixedArrayBuffer);
    } catch (parseErr) {
      console.error('[DocxWorker] Error re-parsing fixed docx:', parseErr);
    }

    return Comlink.transfer(
      {
        fixedArrayBuffer,
        appliedFixes: result.appliedFixes,
        fixedFileName: result.fixedFileName,
        originalFileName: result.originalFileName,
        reparsed,
      },
      [fixedArrayBuffer]
    );
  },
};

export type DocxWorkerApi = typeof docxWorkerApi;

Comlink.expose(docxWorkerApi);
