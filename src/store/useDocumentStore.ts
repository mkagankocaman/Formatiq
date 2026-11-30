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

export type ReportIssueFilter = 'all' | 'critical' | 'warning' | 'info' | 'success';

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
  docxSource: File | Blob | string | null;

  // --- Görünüm ve Sekme Navigasyonu ---
  activeMainTab: 'report' | 'metrics' | 'preview';
  activeFilter: ReportIssueFilter;
  isRulePanelOpen: boolean; // Mobilde tam ekran kural görünümü için
  isDesktopRulePanelCollapsed: boolean; // Masaüstünde sol paneli küçültmek için

  // --- Otomatik Düzeltme (Auto-Fix) Durumu ---
  isFixing: boolean;
  fixedDocxBlob: Blob | null;
  appliedFixes: string[];
  fixedFileName: string;
  activeDocVersion: 'original' | 'fixed';
  showAppliedFixesList: boolean;
  isFixStale: boolean;

  // --- Setters ---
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
          const nextForm =
            typeof updater === 'function' ? updater(state.ruleForm) : { ...state.ruleForm, ...updater };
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
      docxSource: null,

      activeMainTab: 'report',
      activeFilter: 'all',
      isRulePanelOpen: false,
      isDesktopRulePanelCollapsed: false,

      isFixing: false,
      fixedDocxBlob: null,
      appliedFixes: [],
      fixedFileName: '',
      activeDocVersion: 'original',
      showAppliedFixesList: true,
      isFixStale: false,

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
          docxSource: null,
          fixedDocxBlob: null,
          appliedFixes: [],
          fixedFileName: '',
          activeDocVersion: 'original',
          isFixStale: false,
        }),

      handleFileUpload: async (file: File) => {
        if (!file) return;
        set({ isUploading: true, fileName: file.name });
        try {
          const isDocx =
            /\.docx$/i.test(file.name) ||
            file.type ===
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

          if (isDocx) {
            set({ docxSource: file });
            const extracted = await AuditService.parseDocx(file);
            set({
              documentText: extracted.text,
              fileDetails: extracted.fileInfo,
              fixedDocxBlob: null,
              appliedFixes: [],
              fixedFileName: '',
              activeDocVersion: 'original',
              isFixStale: false,
            });
          } else {
            const text = await file.text();
            set({
              documentText: text,
              fileDetails: null,
              docxSource: null,
              fixedDocxBlob: null,
              appliedFixes: [],
              fixedFileName: '',
              activeDocVersion: 'original',
              isFixStale: false,
            });
          }
        } catch (err: any) {
          console.error('Error reading uploaded file:', err);
          set({ docxSource: file });
        } finally {
          set({ isUploading: false });
        }
      },

      handleAutoFix: async (rules: DocumentRules) => {
        const { docxSource, fileName } = get();
        if (!rules) {
          throw new Error('Aktif bir kural kümesi bulunamadı.');
        }
        if (!docxSource) {
          throw new Error('Düzeltilecek geçerli bir Word belgesi bulunamadı.');
        }

        set({ isFixing: true });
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

          set({
            fixedDocxBlob: result.fixedBlob,
            appliedFixes: result.appliedFixes,
            fixedFileName: result.fixedFileName,
            activeDocVersion: 'fixed',
            showAppliedFixesList: true,
            isFixStale: false,
          });

          return result;
        } finally {
          set({ isFixing: false });
        }
      },
    }),
    {
      name: 'formatiq_manual_rules_v1',
      partialize: (state) => ({ ruleForm: state.ruleForm }),
    }
  )
);
