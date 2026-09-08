import * as Comlink from 'comlink';
import type { DocxWorkerApi } from '../workers/docx.worker';
import { parseDocxFile, ExtractedDocxData } from '../core/parser/openXmlParser';
import { autoFixDocxWithRules, AutoFixResult } from '../core/autofixer/docxAutoFixer';
import { generateDocxBlob } from '../core/exporter/docxSampleExporter';
import { InstituteRules, SampleDocument } from '../types/thesis';

let workerInstance: Worker | null = null;
let workerApi: Comlink.Remote<DocxWorkerApi> | null = null;

function getWorker(): Comlink.Remote<DocxWorkerApi> | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (!workerApi) {
    try {
      workerInstance = new Worker(
        new URL('../workers/docx.worker.ts', import.meta.url),
        { type: 'module' }
      );
      workerApi = Comlink.wrap<DocxWorkerApi>(workerInstance);
    } catch (err) {
      console.warn('[DocxWorker] Could not instantiate worker, falling back to main thread:', err);
      return null;
    }
  }
  return workerApi;
}

export async function parseDocxWithWorker(
  fileOrBlob: File | Blob | ArrayBuffer | Uint8Array
): Promise<ExtractedDocxData> {
  const api = getWorker();
  if (api) {
    try {
      let buffer: ArrayBuffer;
      if (typeof (fileOrBlob as any)?.arrayBuffer === 'function') {
        buffer = await (fileOrBlob as any).arrayBuffer();
      } else if (fileOrBlob instanceof ArrayBuffer) {
        buffer = fileOrBlob.slice(0);
      } else if (fileOrBlob instanceof Uint8Array) {
        buffer = fileOrBlob.buffer.slice(
          fileOrBlob.byteOffset,
          fileOrBlob.byteOffset + fileOrBlob.byteLength
        );
      } else {
        buffer = new ArrayBuffer(0);
      }

      // Transfer buffer for zero-copy IPC
      return await api.parseDocx(Comlink.transfer(buffer, [buffer]));
    } catch (err) {
      console.warn('[DocxWorker] Worker parse failed, falling back to main thread:', err);
    }
  }
  return parseDocxFile(fileOrBlob);
}

export async function autoFixDocxWithWorker(
  targetInput: File | Blob | SampleDocument | ArrayBuffer,
  rules: InstituteRules,
  customFileName?: string
): Promise<AutoFixResult> {
  const api = getWorker();
  if (api) {
    try {
      let buffer: ArrayBuffer;
      if ('contentText' in targetInput && 'simulatedStats' in targetInput) {
        const sampleBlob = await generateDocxBlob(targetInput as SampleDocument, rules);
        buffer = await sampleBlob.arrayBuffer();
      } else if (typeof (targetInput as any)?.arrayBuffer === 'function') {
        buffer = await (targetInput as any).arrayBuffer();
      } else if (targetInput instanceof ArrayBuffer) {
        buffer = targetInput.slice(0);
      } else {
        buffer = new ArrayBuffer(0);
      }

      const result = await api.autoFixDocx(
        Comlink.transfer(buffer, [buffer]),
        rules,
        customFileName
      );

      const fixedBlob = new Blob([result.fixedArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });

      return {
        fixedBlob,
        appliedFixes: result.appliedFixes,
        fixedFileName: result.fixedFileName,
        originalFileName: result.originalFileName,
      };
    } catch (err) {
      console.warn('[DocxWorker] Worker autoFix failed, falling back to main thread:', err);
    }
  }
  return autoFixDocxWithRules(targetInput as any, rules, customFileName);
}
