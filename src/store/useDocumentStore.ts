import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  ManualRuleFormState,
  EMPTY_MANUAL_RULE_FORM,
  DocumentRules,
  DocumentAnalysisState,
} from '../types/document';
import { AuditService } from '../services/auditService';
import { AutoFixResult } from '../core/autofixer';
import {
  normalizeFontSizePairsFromForm,
  syncTypographyFieldsFromPairs,
} from '../core/rules/ruleCompiler';

export type ReportIssueFilter = 'all' | 'critical' | 'warning' | 'info' | 'success';
export type UploadPhase = 'idle' | 'reading' | 'analyzing';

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
  handleFileUpload: (file: File) => Promise<void>;
  handleAutoFix: (rules: DocumentRules) => Promise<AutoFixResult>;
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

      resetRuleForm: () =>
        set({
          ruleForm: EMPTY_MANUAL_RULE_FORM,
          isFixStale: false,
        }),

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

      resetDocument: () =>
        set({
          documentText: '',
          fileName: '',
          fileDetails: null,
          isUploading: false,
          uploadPhase: 'idle',
          docxSource: null,
          errorMessage: null,
          fixedDocxBlob: null,
          fixedDocumentText: '',
          fixedFileDetails: null,
          appliedFixes: [],
          fixedFileName: '',
          activeDocVersion: 'original',
          isFixStale: false,
        }),

      handleFileUpload: async (file: File) => {
        if (!file) return;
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
              ? 'Eski Word (.doc) biçimi desteklenmiyor. Lütfen belgenizi Word’de "Farklı Kaydet > Word Belgesi (.docx)" olarak kaydedip tekrar yükleyin.'
              : 'Geçersiz dosya biçimi. Yalnızca Microsoft Word (.docx) belgeleri desteklenmektedir.';
            set({
              documentText: '',
              fileName: '',
              fileDetails: null,
              docxSource: null,
              fixedDocxBlob: null,
              fixedDocumentText: '',
              fixedFileDetails: null,
              appliedFixes: [],
              fixedFileName: '',
              activeDocVersion: 'original',
              isFixStale: false,
              errorMessage: formatError,
            });
            return;
          }

          // Read file into memory first and yield one frame so the UI paints the reading phase cleanly
          const buffer = await file.arrayBuffer();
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
            fixedDocxBlob: null,
            fixedDocumentText: '',
            fixedFileDetails: null,
            appliedFixes: [],
            fixedFileName: '',
            activeDocVersion: 'original',
            isFixStale: false,
            errorMessage: null,
          });
        } catch (err: any) {
          console.error('Error reading uploaded file:', err);
          const rawMsg = err?.message ? String(err.message) : '';
          const isCorruptOrEncrypted = /encrypt|password|corrupt|zip|central directory|end of data/i.test(
            rawMsg
          );
          set({
            documentText: '',
            fileName: '',
            fileDetails: null,
            docxSource: null,
            fixedDocxBlob: null,
            fixedDocumentText: '',
            fixedFileDetails: null,
            appliedFixes: [],
            fixedFileName: '',
            activeDocVersion: 'original',
            isFixStale: false,
            errorMessage: isCorruptOrEncrypted
              ? 'Belge okunamadı. Dosya bozuk, parola korumalı (şifreli) veya geçerli bir .docx dosyası değil.'
              : `Belge ayrıştırılamadı: ${rawMsg || 'Dosya bozuk veya şifreli olabilir.'}`,
          });
        } finally {
          set({ isUploading: false, uploadPhase: 'idle' });
        }
      },

      handleAutoFix: async (rules: DocumentRules) => {
        const { docxSource, fileName } = get();
        if (!rules) {
          const err = new Error('Aktif bir kural kümesi bulunamadı.');
          set({ errorMessage: err.message });
          throw err;
        }
        if (!docxSource) {
          const err = new Error('Düzeltilecek geçerli bir Word belgesi bulunamadı.');
          set({ errorMessage: err.message });
          throw err;
        }

        set({ isFixing: true, errorMessage: null });
        try {
          let targetInput: any = docxSource;
          if (typeof docxSource === 'string') {
            const res = await fetch(docxSource);
            if (!res.ok) throw new Error('Belge kaynağı indirilemedi.');
            targetInput = await res.blob();
          }

          const result = await AuditService.autoFix(
            targetInput,
            rules,
            fileName || 'duzeltilmis_belge.docx'
          );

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

          set({
            fixedDocxBlob: result.fixedBlob,
            fixedDocumentText,
            fixedFileDetails,
            appliedFixes: result.appliedFixes,
            fixedFileName: result.fixedFileName,
            activeDocVersion: 'fixed',
            showAppliedFixesList: true,
            isFixStale: false,
            errorMessage: null,
          });

          return result;
        } catch (err: any) {
          set({
            errorMessage:
              err?.message || 'Otomatik düzeltme sırasında beklenmeyen bir hata oluştu.',
          });
          throw err;
        } finally {
          set({ isFixing: false });
        }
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
