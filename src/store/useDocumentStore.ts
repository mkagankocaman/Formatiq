import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ManualRuleFormState,
  EMPTY_MANUAL_RULE_FORM,
  DocumentRules,
  DocumentAnalysisState,
} from '../types/document';
import { AuditService } from '../services/auditService';
import type { AuditLocale } from '../core/auditor/distributionFormatter';
import type { AutoFixResult } from '../core/autofixer/docxAutoFixer';
import {
  FixTargetKey,
  buildScopedRulesForFixKeys,
  collectAllFixableKeys,
  resolveFixTargetKeysForIssue,
} from '../core/autofixer/issueFixMapper';
import {
  normalizeFontSizePairsFromForm,
  syncTypographyFieldsFromPairs,
} from '../core/rules/ruleCompiler';

export type ReportIssueFilter = 'all' | 'critical' | 'warning' | 'info' | 'success';
export type UploadPhase = 'idle' | 'reading' | 'analyzing';

// Monotonic counter to discard stale async Web Worker completions on rapid fix/undo/reset clicks
let fixOperationSeq = 0;

const CLEARED_FIX_STATE = {
  isFixing: false,
  fixedDocxBlob: null,
  fixedDocumentText: '',
  fixedFileDetails: null,
  appliedFixes: [] as string[],
  appliedFixKeys: [] as FixTargetKey[],
  pendingFixTarget: null,
  fixedFileName: '',
  activeDocVersion: 'original' as const,
  isFixStale: false,
};

async function resolveDocxSourceInput(
  docxSource: File | Blob | string,
  locale: AuditLocale = 'tr'
): Promise<File | Blob> {
  if (typeof docxSource === 'string') {
    const res = await fetch(docxSource);
    if (!res.ok) {
      throw new Error(
        locale === 'en' ? 'Failed to fetch document source.' : 'Belge kaynağı indirilemedi.'
      );
    }
    return res.blob();
  }
  return docxSource;
}

async function extractFixedAnalysis(result: AutoFixResult): Promise<{
  fixedDocumentText: string;
  fixedFileDetails: DocumentAnalysisState['fileInfo'] | null;
}> {
  let fixedDocumentText = result.reparsed?.text || '';
  let fixedFileDetails: DocumentAnalysisState['fileInfo'] | null =
    result.reparsed?.fileInfo ?? null;
  if (!fixedFileDetails) {
    try {
      const reparsed = await AuditService.parseDocx(result.fixedBlob);
      fixedDocumentText = reparsed.text;
      fixedFileDetails = reparsed.fileInfo;
    } catch (parseErr) {
      console.error('Error re-parsing fixed docx:', parseErr);
    }
  }
  return { fixedDocumentText, fixedFileDetails };
}

/**
 * Merges a persisted ruleForm snapshot over EMPTY_MANUAL_RULE_FORM, migrates legacy
 * `captionFontSizePt` values into independent table/figure caption font size fields,
 * and derives `fontSizePairs` from legacy `allowedFonts` + `fontSizePt` without data loss.
 */
export function migratePersistedRuleForm(
  persisted?: Partial<ManualRuleFormState> | null
): ManualRuleFormState {
  if (!persisted || typeof persisted !== 'object') {
    return EMPTY_MANUAL_RULE_FORM;
  }

  const merged: ManualRuleFormState = {
    ...EMPTY_MANUAL_RULE_FORM,
    ...persisted,
    headings: {
      level_1: { ...EMPTY_MANUAL_RULE_FORM.headings.level_1, ...(persisted.headings?.level_1 || {}) },
      level_2: { ...EMPTY_MANUAL_RULE_FORM.headings.level_2, ...(persisted.headings?.level_2 || {}) },
      level_3: { ...EMPTY_MANUAL_RULE_FORM.headings.level_3, ...(persisted.headings?.level_3 || {}) },
      level_4: { ...EMPTY_MANUAL_RULE_FORM.headings.level_4, ...(persisted.headings?.level_4 || {}) },
    },
  };

  const legacyCapSize = persisted.captionFontSizePt;
  if (typeof legacyCapSize === 'number' && !isNaN(legacyCapSize)) {
    if (merged.tableCaptionFontSizePt === '') {
      merged.tableCaptionFontSizePt = legacyCapSize;
    }
    if (merged.figureCaptionFontSizePt === '') {
      merged.figureCaptionFontSizePt = legacyCapSize;
    }
  }
  delete merged.captionFontSizePt;

  const hasPersistedPairs =
    Array.isArray(persisted.fontSizePairs) && persisted.fontSizePairs.length > 0;
  const resolvedPairs = hasPersistedPairs
    ? persisted.fontSizePairs!
    : normalizeFontSizePairsFromForm({
        fontSizePairs: [],
        allowedFonts: Array.isArray(merged.allowedFonts) ? merged.allowedFonts : [],
        fontSizePt: merged.fontSizePt,
      });

  const syncedTypography = syncTypographyFieldsFromPairs(resolvedPairs);
  merged.fontSizePairs = syncedTypography.fontSizePairs;
  merged.allowedFonts = syncedTypography.allowedFonts;
  merged.fontSizePt = syncedTypography.fontSizePt;

  return merged;
}

export interface DocumentStoreState {
  // --- Kural Form Durumu (localStorage persist) ---
  ruleForm: ManualRuleFormState;
  setRuleForm: (
    updater:
      | Partial<ManualRuleFormState>
      | ((prev: ManualRuleFormState) => ManualRuleFormState)
  ) => void;
  resetRuleForm: () => void;

  // --- Belge Yükleme ve İçerik Durumu ---
  documentText: string;
  fileName: string;
  fileDetails: DocumentAnalysisState['fileInfo'] | null;
  isUploading: boolean;
  uploadPhase: UploadPhase;
  docxSource: File | Blob | string | null;
  errorMessage: string | null;

  // --- Görünüm ve Sekme Navigasyonu ---
  activeMainTab: 'report' | 'metrics' | 'preview';
  activeFilter: ReportIssueFilter;
  isRulePanelOpen: boolean; // Mobilde tam ekran kural görünümü için
  isDesktopRulePanelCollapsed: boolean; // Masaüstünde sol paneli küçültmek için

  // --- Otomatik Düzeltme (Auto-Fix) Durumu ---
  isFixing: boolean;
  fixedDocxBlob: Blob | null;
  fixedDocumentText: string;
  fixedFileDetails: DocumentAnalysisState['fileInfo'] | null;
  appliedFixes: string[];
  appliedFixKeys: FixTargetKey[];
  pendingFixTarget: string | null;
  fixedFileName: string;
  activeDocVersion: 'original' | 'fixed';
  showAppliedFixesList: boolean;
  isFixStale: boolean;

  // --- Setters ---
  clearError: () => void;
  setDocumentText: (text: string) => void;
  setFileName: (name: string) => void;
  setFileDetails: (details: DocumentAnalysisState['fileInfo'] | null) => void;
  setIsUploading: (uploading: boolean) => void;
  setDocxSource: (source: File | Blob | string | null) => void;
  setActiveMainTab: (tab: 'report' | 'metrics' | 'preview') => void;
  setActiveFilter: (filter: ReportIssueFilter) => void;
  setIsRulePanelOpen: (isOpen: boolean) => void;
  toggleRulePanel: () => void;
  setIsDesktopRulePanelCollapsed: (collapsed: boolean) => void;
  toggleDesktopRulePanel: () => void;

  setIsFixing: (fixing: boolean) => void;
  setFixedDocxBlob: (blob: Blob | null) => void;
  setAppliedFixes: (fixes: string[]) => void;
  setFixedFileName: (name: string) => void;
  setActiveDocVersion: (version: 'original' | 'fixed') => void;
  setShowAppliedFixesList: (show: boolean | ((prev: boolean) => boolean)) => void;

  // --- Eylemler ---
  handleFileUpload: (file: File, locale?: AuditLocale) => Promise<void>;
  handleAutoFix: (rules: DocumentRules, locale?: AuditLocale) => Promise<AutoFixResult>;
  handleFixSingleIssue: (
    issueId: string,
    fullRules: DocumentRules,
    locale?: AuditLocale
  ) => Promise<void>;
  handleUndoSingleIssue: (
    issueId: string,
    fullRules: DocumentRules,
    locale?: AuditLocale
  ) => Promise<void>;
  handleUndoAllFixes: () => void;
  resetDocument: () => void;
}

export const useDocumentStore = create<DocumentStoreState>()(
  persist(
    (set, get) => ({
      ruleForm: EMPTY_MANUAL_RULE_FORM,

      setRuleForm: (updater) => {
        set((state) => {
          const rawNext =
            typeof updater === 'function' ? updater(state.ruleForm) : { ...state.ruleForm, ...updater };

          let nextForm = rawNext;
          const updatedPairsDirectly =
            typeof updater === 'function'
              ? rawNext.fontSizePairs !== state.ruleForm.fontSizePairs
              : 'fontSizePairs' in updater && Array.isArray(updater.fontSizePairs);
          const updatedLegacyDirectly =
            !updatedPairsDirectly &&
            (typeof updater === 'function'
              ? rawNext.allowedFonts !== state.ruleForm.allowedFonts ||
                rawNext.fontSizePt !== state.ruleForm.fontSizePt
              : 'allowedFonts' in updater || 'fontSizePt' in updater);

          if (updatedPairsDirectly) {
            nextForm = {
              ...rawNext,
              ...syncTypographyFieldsFromPairs(rawNext.fontSizePairs),
            };
          } else if (updatedLegacyDirectly) {
            const derived = normalizeFontSizePairsFromForm({
              fontSizePairs: [],
              allowedFonts: rawNext.allowedFonts,
              fontSizePt: rawNext.fontSizePt,
            });
            nextForm = {
              ...rawNext,
              ...syncTypographyFieldsFromPairs(derived),
            };
          }

          return {
            ruleForm: nextForm,
            isFixStale: Boolean(state.fixedDocxBlob),
          };
        });
      },

      resetRuleForm: () => {
        fixOperationSeq++;
        set({
          ruleForm: EMPTY_MANUAL_RULE_FORM,
          appliedFixKeys: [],
          pendingFixTarget: null,
          isFixing: false,
          isFixStale: false,
        });
      },

      documentText: '',
      fileName: '',
      fileDetails: null,
      isUploading: false,
      uploadPhase: 'idle',
      docxSource: null,
      errorMessage: null,

      activeMainTab: 'report',
      activeFilter: 'all',
      isRulePanelOpen: false,
      isDesktopRulePanelCollapsed: false,

      isFixing: false,
      fixedDocxBlob: null,
      fixedDocumentText: '',
      fixedFileDetails: null,
      appliedFixes: [],
      appliedFixKeys: [],
      pendingFixTarget: null,
      fixedFileName: '',
      activeDocVersion: 'original',
      showAppliedFixesList: true,
      isFixStale: false,

      clearError: () => set({ errorMessage: null }),

      setDocumentText: (documentText) => set({ documentText }),
      setFileName: (fileName) => set({ fileName }),
      setFileDetails: (fileDetails) => set({ fileDetails }),
      setIsUploading: (isUploading) => set({ isUploading }),
      setDocxSource: (docxSource) => set({ docxSource }),
      setActiveMainTab: (activeMainTab) => set({ activeMainTab }),
      setActiveFilter: (activeFilter) => set({ activeFilter }),
      setIsRulePanelOpen: (isRulePanelOpen) => set({ isRulePanelOpen }),
      toggleRulePanel: () => set((state) => ({ isRulePanelOpen: !state.isRulePanelOpen })),
      setIsDesktopRulePanelCollapsed: (isDesktopRulePanelCollapsed) => set({ isDesktopRulePanelCollapsed }),
      toggleDesktopRulePanel: () =>
        set((state) => ({ isDesktopRulePanelCollapsed: !state.isDesktopRulePanelCollapsed })),

      setIsFixing: (isFixing) => set({ isFixing }),
      setFixedDocxBlob: (fixedDocxBlob) => set({ fixedDocxBlob, isFixStale: false }),
      setAppliedFixes: (appliedFixes) => set({ appliedFixes }),
      setFixedFileName: (fixedFileName) => set({ fixedFileName }),
      setActiveDocVersion: (activeDocVersion) => set({ activeDocVersion }),
      setShowAppliedFixesList: (show) =>
        set((state) => ({
          showAppliedFixesList:
            typeof show === 'function' ? show(state.showAppliedFixesList) : show,
        })),

      resetDocument: () => {
        fixOperationSeq++;
        set({
          documentText: '',
          fileName: '',
          fileDetails: null,
          isUploading: false,
          uploadPhase: 'idle',
          docxSource: null,
          errorMessage: null,
          isFixing: false,
          fixedDocxBlob: null,
          fixedDocumentText: '',
          fixedFileDetails: null,
          appliedFixes: [],
          appliedFixKeys: [],
          pendingFixTarget: null,
          fixedFileName: '',
          activeDocVersion: 'original',
          isFixStale: false,
        });
      },

      handleFileUpload: async (file: File, locale: AuditLocale = 'tr') => {
        if (!file) return;
        const isEn = locale === 'en';
        fixOperationSeq++;
        set({ isUploading: true, uploadPhase: 'reading', errorMessage: null });
        try {
          const isLegacyDoc =
            /\.doc$/i.test(file.name) || file.type === 'application/msword';
          const isDocx =
            /\.docx$/i.test(file.name) ||
            file.type ===
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

          if (!isDocx) {
            const formatError = isLegacyDoc
              ? isEn
                ? 'Legacy Word (.doc) format is not supported. Please open your document in Word, choose "Save As > Word Document (.docx)", and upload it again.'
                : 'Eski Word (.doc) biçimi desteklenmiyor. Lütfen belgenizi Word’de "Farklı Kaydet > Word Belgesi (.docx)" olarak kaydedip tekrar yükleyin.'
              : isEn
              ? 'Invalid file format. Only Microsoft Word (.docx) documents are supported.'
              : 'Geçersiz dosya biçimi. Yalnızca Microsoft Word (.docx) belgeleri desteklenmektedir.';
            set({
              documentText: '',
              fileName: '',
              fileDetails: null,
              docxSource: null,
              isFixing: false,
              fixedDocxBlob: null,
              fixedDocumentText: '',
              fixedFileDetails: null,
              appliedFixes: [],
              appliedFixKeys: [],
              pendingFixTarget: null,
              fixedFileName: '',
              activeDocVersion: 'original',
              isFixStale: false,
              errorMessage: formatError,
            });
            return;
          }

          // Read file into memory first and yield one frame so the UI paints the reading phase cleanly
          const buffer = await file.arrayBuffer();
          if (buffer.byteLength === 0) {
            throw new Error(
              isEn
                ? 'The uploaded .docx file is empty.'
                : 'Yüklenen .docx dosyası boş.'
            );
          }
          if (typeof requestAnimationFrame === 'function') {
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          }

          set({ uploadPhase: 'analyzing' });

          const extracted = await AuditService.parseDocx(buffer);
          const resolvedFileInfo: DocumentAnalysisState['fileInfo'] = {
            ...extracted.fileInfo,
            name: file.name || extracted.fileInfo.name,
          };

          set({
            fileName: file.name,
            docxSource: file,
            documentText: extracted.text,
            fileDetails: resolvedFileInfo,
            isFixing: false,
            fixedDocxBlob: null,
            fixedDocumentText: '',
            fixedFileDetails: null,
            appliedFixes: [],
            appliedFixKeys: [],
            pendingFixTarget: null,
            fixedFileName: '',
            activeDocVersion: 'original',
            isFixStale: false,
            errorMessage: null,
          });
        } catch (err: any) {
          console.error('Error reading uploaded file:', err);
          const rawMsg = err?.message ? String(err.message) : '';
          const isCorruptOrEncrypted =
            /encrypt|password|corrupt|zip|central directory|end of data|word\/document\.xml/i.test(
              rawMsg
            );
          set({
            documentText: '',
            fileName: '',
            fileDetails: null,
            docxSource: null,
            isFixing: false,
            fixedDocxBlob: null,
            fixedDocumentText: '',
            fixedFileDetails: null,
            appliedFixes: [],
            appliedFixKeys: [],
            pendingFixTarget: null,
            fixedFileName: '',
            activeDocVersion: 'original',
            isFixStale: false,
            errorMessage: isCorruptOrEncrypted
              ? isEn
                ? 'Could not read the document. The file is corrupted, password-protected (encrypted), or not a valid .docx file.'
                : 'Belge okunamadı. Dosya bozuk, parola korumalı (şifreli) veya geçerli bir .docx dosyası değil.'
              : isEn
              ? `Could not parse the document: ${rawMsg || 'The file may be corrupted or encrypted.'}`
              : `Belge ayrıştırılamadı: ${rawMsg || 'Dosya bozuk veya şifreli olabilir.'}`,
          });
        } finally {
          set({ isUploading: false, uploadPhase: 'idle' });
        }
      },

      handleAutoFix: async (rules: DocumentRules, locale: AuditLocale = 'tr') => {
        const isEn = locale === 'en';
        const { docxSource, fileName, fileDetails, documentText } = get();
        if (!rules) {
          const err = new Error(
            isEn ? 'No active rule set found.' : 'Aktif bir kural kümesi bulunamadı.'
          );
          set({ errorMessage: err.message });
          throw err;
        }
        if (!docxSource) {
          const err = new Error(
            isEn
              ? 'No valid Word document found to fix.'
              : 'Düzeltilecek geçerli bir Word belgesi bulunamadı.'
          );
          set({ errorMessage: err.message });
          throw err;
        }

        const opSeq = ++fixOperationSeq;
        set({ isFixing: true, pendingFixTarget: 'all', errorMessage: null });
        try {
          const targetInput = await resolveDocxSourceInput(docxSource, locale);

          let allKeys: FixTargetKey[] = [];
          if (fileDetails) {
            const originalReport = AuditService.computeAuditReport(
              { fileInfo: fileDetails, text: documentText },
              rules,
              locale
            );
            allKeys = collectAllFixableKeys(originalReport, fileDetails, rules);
          }

          const result = await AuditService.autoFix(
            targetInput,
            rules,
            fileName || (isEn ? 'fixed_document.docx' : 'duzeltilmis_belge.docx'),
            locale
          );

          if (opSeq !== fixOperationSeq) {
            return result;
          }

          const { fixedDocumentText, fixedFileDetails } = await extractFixedAnalysis(result);
          if (opSeq !== fixOperationSeq) {
            return result;
          }

          set({
            fixedDocxBlob: result.fixedBlob,
            fixedDocumentText,
            fixedFileDetails,
            appliedFixes: result.appliedFixes,
            appliedFixKeys: allKeys,
            fixedFileName: result.fixedFileName,
            activeDocVersion: 'fixed',
            showAppliedFixesList: true,
            isFixStale: false,
            errorMessage: null,
          });

          return result;
        } catch (err: any) {
          if (opSeq === fixOperationSeq) {
            set({
              errorMessage:
                err?.message ||
                (isEn
                  ? 'An unexpected error occurred during auto-fix.'
                  : 'Otomatik düzeltme sırasında beklenmeyen bir hata oluştu.'),
            });
          }
          throw err;
        } finally {
          if (opSeq === fixOperationSeq) {
            set({ isFixing: false, pendingFixTarget: null });
          }
        }
      },

      handleFixSingleIssue: async (
        issueId: string,
        fullRules: DocumentRules,
        locale: AuditLocale = 'tr'
      ) => {
        const isEn = locale === 'en';
        const { docxSource, fileName, fileDetails, appliedFixKeys } = get();
        if (!fullRules || !docxSource) return;

        const targetKeys = resolveFixTargetKeysForIssue(issueId, fullRules, fileDetails);
        if (targetKeys.length === 0) return;

        const nextKeys = Array.from(new Set<FixTargetKey>([...appliedFixKeys, ...targetKeys]));
        const scopedRules = buildScopedRulesForFixKeys(fullRules, nextKeys, fileDetails);
        if (!scopedRules) return;

        const opSeq = ++fixOperationSeq;
        set({ isFixing: true, pendingFixTarget: issueId, errorMessage: null });
        try {
          const targetInput = await resolveDocxSourceInput(docxSource, locale);
          const result = await AuditService.autoFix(
            targetInput,
            scopedRules,
            fileName || (isEn ? 'fixed_document.docx' : 'duzeltilmis_belge.docx'),
            locale
          );

          if (opSeq !== fixOperationSeq) return;

          const { fixedDocumentText, fixedFileDetails } = await extractFixedAnalysis(result);
          if (opSeq !== fixOperationSeq) return;

          set({
            fixedDocxBlob: result.fixedBlob,
            fixedDocumentText,
            fixedFileDetails,
            appliedFixes: result.appliedFixes,
            appliedFixKeys: nextKeys,
            fixedFileName: result.fixedFileName,
            activeDocVersion: 'fixed',
            showAppliedFixesList: true,
            isFixStale: false,
            errorMessage: null,
          });
        } catch (err: any) {
          if (opSeq === fixOperationSeq) {
            set({
              errorMessage:
                err?.message ||
                (isEn
                  ? 'An unexpected error occurred while applying the fix.'
                  : 'Tekil düzeltme sırasında beklenmeyen bir hata oluştu.'),
            });
          }
        } finally {
          if (opSeq === fixOperationSeq) {
            set({ isFixing: false, pendingFixTarget: null });
          }
        }
      },

      handleUndoSingleIssue: async (
        issueId: string,
        fullRules: DocumentRules,
        locale: AuditLocale = 'tr'
      ) => {
        const isEn = locale === 'en';
        const { docxSource, fileName, fileDetails, appliedFixKeys } = get();
        const targetKeys = resolveFixTargetKeysForIssue(issueId, fullRules, fileDetails);
        if (targetKeys.length === 0) return;

        const removeSet = new Set<FixTargetKey>(targetKeys);
        const nextKeys = appliedFixKeys.filter((k) => !removeSet.has(k));
        if (nextKeys.length === appliedFixKeys.length) return;

        // Zero-worker instant reset when the last applied fix is undone
        if (nextKeys.length === 0) {
          fixOperationSeq++;
          set({ ...CLEARED_FIX_STATE, errorMessage: null });
          return;
        }

        if (!docxSource || !fullRules) return;

        const scopedRules = buildScopedRulesForFixKeys(fullRules, nextKeys, fileDetails);
        if (!scopedRules) {
          fixOperationSeq++;
          set({ ...CLEARED_FIX_STATE, errorMessage: null });
          return;
        }

        const opSeq = ++fixOperationSeq;
        set({ isFixing: true, pendingFixTarget: issueId, errorMessage: null });
        try {
          const targetInput = await resolveDocxSourceInput(docxSource, locale);
          const result = await AuditService.autoFix(
            targetInput,
            scopedRules,
            fileName || (isEn ? 'fixed_document.docx' : 'duzeltilmis_belge.docx'),
            locale
          );

          if (opSeq !== fixOperationSeq) return;

          const { fixedDocumentText, fixedFileDetails } = await extractFixedAnalysis(result);
          if (opSeq !== fixOperationSeq) return;

          set({
            fixedDocxBlob: result.fixedBlob,
            fixedDocumentText,
            fixedFileDetails,
            appliedFixes: result.appliedFixes,
            appliedFixKeys: nextKeys,
            fixedFileName: result.fixedFileName,
            activeDocVersion: 'fixed',
            showAppliedFixesList: true,
            isFixStale: false,
            errorMessage: null,
          });
        } catch (err: any) {
          if (opSeq === fixOperationSeq) {
            set({
              errorMessage:
                err?.message ||
                (isEn
                  ? 'An unexpected error occurred while undoing the fix.'
                  : 'Düzeltme geri alınırken beklenmeyen bir hata oluştu.'),
            });
          }
        } finally {
          if (opSeq === fixOperationSeq) {
            set({ isFixing: false, pendingFixTarget: null });
          }
        }
      },

      handleUndoAllFixes: () => {
        fixOperationSeq++;
        set({ ...CLEARED_FIX_STATE, errorMessage: null });
      },
    }),
    {
      name: 'formatiq_manual_rules_v1',
      partialize: (state) => ({ ruleForm: state.ruleForm }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as { ruleForm?: Partial<ManualRuleFormState> } | undefined;
        return {
          ...currentState,
          ruleForm: migratePersistedRuleForm(persisted?.ruleForm),
        };
      },
    }
  )
);
