import * as Comlink from 'comlink';
import { parseDocxFile, ExtractedDocxData } from '../core/parser/openXmlParser';
import { autoFixDocxWithRules } from '../core/autofixer/docxAutoFixer';
import { InstituteRules } from '../types/thesis';

export interface WorkerAutoFixResult {
  fixedArrayBuffer: ArrayBuffer;
  appliedFixes: string[];
  fixedFileName: string;
  originalFileName: string;
}

export const docxWorkerApi = {
  async parseDocx(fileBuffer: ArrayBuffer): Promise<ExtractedDocxData> {
    return await parseDocxFile(fileBuffer);
  },

  async autoFixDocx(
    fileBuffer: ArrayBuffer,
    rules: InstituteRules,
    customFileName?: string
  ): Promise<WorkerAutoFixResult> {
    const blob = new Blob([fileBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const result = await autoFixDocxWithRules(blob, rules, customFileName);
    const fixedArrayBuffer = await result.fixedBlob.arrayBuffer();

    return Comlink.transfer(
      {
        fixedArrayBuffer,
        appliedFixes: result.appliedFixes,
        fixedFileName: result.fixedFileName,
        originalFileName: result.originalFileName,
      },
      [fixedArrayBuffer]
    );
  },
};

export type DocxWorkerApi = typeof docxWorkerApi;

Comlink.expose(docxWorkerApi);
