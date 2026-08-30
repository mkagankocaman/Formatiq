import { create } from 'zustand';
import { 
  InstituteRules, 
  ThesisAnalysisState, 
  AuditReportResult 
} from '../types/thesis';
import { AuditService } from '../services/auditService';
import { AutoFixResult } from '../core/autofixer';

export interface ThesisState {
  // Document and Institute state
  selectedSampleId: string | undefined;
  thesisText: string;
  fileName: string;
  fileDetails: ThesisAnalysisState['fileInfo'] | null;
  isUploading: boolean;
  docxSource: File | Blob | string | null;

  // View Navigation: 'report' | 'metrics' | 'preview' | 'simulator'
  activeMainTab: 'report' | 'metrics' | 'preview' | 'simulator';

  // Parameter Overrides State
  fontFamily: string;
  fontSizePt: number | '';
  lineSpacing: number | '';
  spaceBeforePt: number | '';
  spaceAfterPt: number | '';
  firstLineIndentCm: number | '';
  marginLeftMm: number | '';
  marginRightMm: number | '';
  marginTopMm: number | '';
  marginBottomMm: number | '';
  showOverrideForm: boolean;

  // Filter in Report tab
  activeFilter: 'all' | 'critical' | 'warning' | 'success' | 'ai';

  // Auto-Fix State
  isFixing: boolean;
  fixedDocxBlob: Blob | null;
  appliedFixes: string[];
  fixedFileName: string;
  activeDocVersion: 'original' | 'fixed';
  showAppliedFixesList: boolean;

  // Gemini AI State
  aiLoading: boolean;
  aiError: string | null;
  aiResult: NonNullable<AuditReportResult['aiFeedback']> | null;
  copied: boolean;

  // Setters
  setSelectedSampleId: (id?: string) => void;
  setThesisText: (text: string) => void;
  setFileName: (name: string) => void;
  setFileDetails: (details: ThesisAnalysisState['fileInfo'] | null) => void;
  setIsUploading: (uploading: boolean) => void;
  setDocxSource: (source: File | Blob | string | null) => void;
  setActiveMainTab: (tab: 'report' | 'metrics' | 'preview' | 'simulator') => void;
  setFontFamily: (font: string) => void;
  setFontSizePt: (size: number | '') => void;
  setLineSpacing: (spacing: number | '') => void;
  setSpaceBeforePt: (space: number | '') => void;
  setSpaceAfterPt: (space: number | '') => void;
  setFirstLineIndentCm: (indent: number | '') => void;
  setMarginLeftMm: (margin: number | '') => void;
  setMarginRightMm: (margin: number | '') => void;
  setMarginTopMm: (margin: number | '') => void;
  setMarginBottomMm: (margin: number | '') => void;
  setShowOverrideForm: (show: boolean | ((prev: boolean) => boolean)) => void;
  setActiveFilter: (filter: 'all' | 'critical' | 'warning' | 'success' | 'ai') => void;
  setIsFixing: (fixing: boolean) => void;
  setFixedDocxBlob: (blob: Blob | null) => void;
  setAppliedFixes: (fixes: string[]) => void;
  setFixedFileName: (name: string) => void;
  setActiveDocVersion: (version: 'original' | 'fixed') => void;
  setShowAppliedFixesList: (show: boolean | ((prev: boolean) => boolean)) => void;
  setAiLoading: (loading: boolean) => void;
  setAiError: (error: string | null) => void;
  setAiResult: (result: NonNullable<AuditReportResult['aiFeedback']> | null) => void;
  setCopied: (copied: boolean) => void;

  // Async Actions
  resetOverrides: () => void;
  handleFileUpload: (file: File) => Promise<void>;
  handleSampleSelect: (sample: any, rules: InstituteRules | null) => Promise<void>;
  handleRunAiAnalysis: (currentState: ThesisAnalysisState, rules: InstituteRules | null, onNavigate?: () => void) => Promise<void>;
  handleAutoFix: (rules: InstituteRules | null) => Promise<AutoFixResult>;
}

export const useThesisStore = create<ThesisState>((set, get) => ({
  selectedSampleId: 'sample-social-1',
  thesisText: '',
  fileName: '',
  fileDetails: null,
  isUploading: false,
  docxSource: null,

  activeMainTab: 'report',

  fontFamily: '',
  fontSizePt: '',
  lineSpacing: '',
  spaceBeforePt: '',
  spaceAfterPt: '',
  firstLineIndentCm: '',
  marginLeftMm: '',
  marginRightMm: '',
  marginTopMm: '',
  marginBottomMm: '',
  showOverrideForm: false,

  activeFilter: 'all',

  isFixing: false,
  fixedDocxBlob: null,
  appliedFixes: [],
  fixedFileName: '',
  activeDocVersion: 'original',
  showAppliedFixesList: true,

  aiLoading: false,
  aiError: null,
  aiResult: null,
  copied: false,

  setSelectedSampleId: (selectedSampleId) => set({ selectedSampleId }),
  setThesisText: (thesisText) => set({ thesisText }),
  setFileName: (fileName) => set({ fileName }),
  setFileDetails: (fileDetails) => set({ fileDetails }),
  setIsUploading: (isUploading) => set({ isUploading }),
  setDocxSource: (docxSource) => set({ docxSource }),
  setActiveMainTab: (activeMainTab) => set({ activeMainTab }),
  setFontFamily: (fontFamily) => set({ fontFamily }),
  setFontSizePt: (fontSizePt) => set({ fontSizePt }),
  setLineSpacing: (lineSpacing) => set({ lineSpacing }),
  setSpaceBeforePt: (spaceBeforePt) => set({ spaceBeforePt }),
  setSpaceAfterPt: (spaceAfterPt) => set({ spaceAfterPt }),
  setFirstLineIndentCm: (firstLineIndentCm) => set({ firstLineIndentCm }),
  setMarginLeftMm: (marginLeftMm) => set({ marginLeftMm }),
  setMarginRightMm: (marginRightMm) => set({ marginRightMm }),
  setMarginTopMm: (marginTopMm) => set({ marginTopMm }),
  setMarginBottomMm: (marginBottomMm) => set({ marginBottomMm }),
  setShowOverrideForm: (show) =>
    set((state) => ({
      showOverrideForm: typeof show === 'function' ? show(state.showOverrideForm) : show
    })),
  setActiveFilter: (activeFilter) => set({ activeFilter }),
  setIsFixing: (isFixing) => set({ isFixing }),
  setFixedDocxBlob: (fixedDocxBlob) => set({ fixedDocxBlob }),
  setAppliedFixes: (appliedFixes) => set({ appliedFixes }),
  setFixedFileName: (fixedFileName) => set({ fixedFileName }),
  setActiveDocVersion: (activeDocVersion) => set({ activeDocVersion }),
  setShowAppliedFixesList: (show) =>
    set((state) => ({
      showAppliedFixesList: typeof show === 'function' ? show(state.showAppliedFixesList) : show
    })),
  setAiLoading: (aiLoading) => set({ aiLoading }),
  setAiError: (aiError) => set({ aiError }),
  setAiResult: (aiResult) => set({ aiResult }),
  setCopied: (copied) => set({ copied }),

  resetOverrides: () =>
    set({
      fontFamily: '',
      fontSizePt: '',
      lineSpacing: '',
      spaceBeforePt: '',
      spaceAfterPt: '',
      firstLineIndentCm: '',
      marginLeftMm: '',
      marginRightMm: '',
      marginTopMm: '',
      marginBottomMm: ''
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
          thesisText: extracted.text,
          fileDetails: extracted.fileInfo,
          selectedSampleId: undefined,
          fixedDocxBlob: null,
          appliedFixes: [],
          fixedFileName: '',
          activeDocVersion: 'original',
          aiResult: null,
          aiError: null
        });
      } else {
        const text = await file.text();
        set({
          thesisText: text,
          fileDetails: null,
          docxSource: null,
          selectedSampleId: undefined,
          fixedDocxBlob: null,
          appliedFixes: [],
          fixedFileName: '',
          activeDocVersion: 'original',
          aiResult: null,
          aiError: null
        });
      }
      get().resetOverrides();
    } catch (err: any) {
      console.error('Error reading uploaded file:', err);
      // Keep docxSource so user can still view the preview if JSZip parsing failed on custom XML
      set({ docxSource: file });
    } finally {
      set({ isUploading: false });
    }
  },

  handleSampleSelect: async (sample: any, rules: InstituteRules | null) => {
    set({
      selectedSampleId: sample.id,
      fileName: `${sample.title}.docx`,
      thesisText: sample.fullText || sample.abstract || '',
      fileDetails: sample.fileInfo || null,
      fixedDocxBlob: null,
      appliedFixes: [],
      fixedFileName: '',
      activeDocVersion: 'original',
      aiResult: null,
      aiError: null
    });
    get().resetOverrides();

    try {
      if (sample.fileUrl) {
        set({ docxSource: sample.fileUrl });
      } else {
        const blob = await AuditService.generateSampleDocx(sample, rules || undefined);
        set({ docxSource: blob });
      }
    } catch (err) {
      console.error('Error generating sample docx:', err);
    }
  },

  handleRunAiAnalysis: async (currentState: ThesisAnalysisState, rules: InstituteRules | null, onNavigate?: () => void) => {
    const { thesisText, fileName } = get();
    if (!rules) return;

    set({ aiLoading: true, aiError: null });
    try {
      const feedback = await AuditService.fetchAiAcademicAnalysis(
        currentState,
        rules,
        fileName || 'Tez Belgesi',
        thesisText
      );
      set({
        aiResult: feedback,
        activeMainTab: 'report',
        activeFilter: 'ai'
      });
      onNavigate?.();
    } catch (err: any) {
      set({ aiError: err?.message || 'Yapay Zeka analizi sırasında bir hata oluştu.' });
    } finally {
      set({ aiLoading: false });
    }
  },

  handleAutoFix: async (rules: InstituteRules | null) => {
    const { docxSource, fileName } = get();
    if (!rules) {
      throw new Error('Aktif bir tez yazım kılavuzu seçili değil.');
    }
    if (!docxSource) {
      throw new Error('Düzeltilecek geçerli bir tez belgesi bulunamadı.');
    }

    set({ isFixing: true });
    try {
      const result = await AuditService.autoFix(
        docxSource,
        rules,
        fileName || 'tez_belgesi.docx'
      );

      set({
        fixedDocxBlob: result.fixedBlob,
        appliedFixes: result.appliedFixes,
        fixedFileName: result.fixedFileName,
        activeDocVersion: 'fixed',
        showAppliedFixesList: true
      });

      return result;
    } finally {
      set({ isFixing: false });
    }
  }
}));
