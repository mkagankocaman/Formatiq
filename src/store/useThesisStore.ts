import { create } from 'zustand';
import {
  InstituteRules,
  ThesisAnalysisState,
  ThesisDegreeType,
  AuditReportResult
} from '../types/thesis';
import { AuditService } from '../services/auditService';
import { AutoFixResult } from '../core/autofixer';

export type ReportIssueFilter = 'all' | 'critical' | 'warning' | 'info' | 'success' | 'ai';

export interface ThesisState {
  // Document, Degree and Institute state
  selectedSampleId: string | undefined;
  degreeType: ThesisDegreeType;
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
  activeFilter: ReportIssueFilter;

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
  setDegreeType: (degreeType: ThesisDegreeType) => void;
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
  setActiveFilter: (filter: ReportIssueFilter) => void;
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
  handleRunAiAnalysis: (
    currentState: ThesisAnalysisState,
    rules: InstituteRules | null,
    onNavigate?: () => void
  ) => Promise<void>;
  handleAutoFix: (rules: InstituteRules | null) => Promise<AutoFixResult>;
}

export const useThesisStore = create<ThesisState>((set, get) => ({
  selectedSampleId: 'sample-social-1',
  degreeType: 'master',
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
  setDegreeType: (degreeType) => set({ degreeType }),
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
      set({ docxSource: file });
    } finally {
      set({ isUploading: false });
    }
  },

  handleSampleSelect: async (sample: any, rules: InstituteRules | null) => {
    const buildFallbackFileInfo = (): ThesisAnalysisState['fileInfo'] => {
      const stats = sample.simulatedStats;
      return {
        name: `${sample.title}.docx`,
        detectedFontFamily: stats?.fontFamily || 'Times New Roman',
        detectedFontSizePt: stats?.fontSizePt || 12.0,
        detectedMarginsMm: {
          top: stats?.marginTopMm ?? 40.0,
          bottom: stats?.marginBottomMm ?? 25.0,
          left: stats?.marginLeftMm ?? 40.0,
          right: stats?.marginRightMm ?? 25.0,
          header: 15.0,
          footer: 15.0,
          gutter: 0.0
        },
        detectedPaperSize: 'A4',
        detectedLineSpacing: stats?.lineSpacing ?? 1.5,
        detectedSpaceBeforePt: 0,
        detectedSpaceAfterPt: 0,
        detectedFirstLineIndentCm: 1.25,
        detectedAlignment: 'both',
        abstractWordCount: stats?.abstractWords ?? 200,
        foreignAbstractWordCount: stats?.abstractWords ?? 200,
        keywordsCount: stats?.keywordsCount ?? 5,
        headings: [
          {
            level: 1,
            text: '1. BÖLÜM: GİRİŞ VE KURAMSAL ÇERÇEVE',
            fontSizePt: 14,
            bold: true,
            alignment: 'center',
            caseType: 'uppercase',
            pageBreakBefore: true
          },
          {
            level: 2,
            text: '1.1. Araştırmanın Amacı ve Önemi',
            fontSizePt: 12,
            bold: true,
            alignment: 'left',
            caseType: 'title_case'
          },
          {
            level: 3,
            text: '1.1.1. Alt Başlık ve Yöntem',
            fontSizePt: 12,
            bold: true,
            alignment: 'left',
            caseType: 'title_case'
          }
        ],
        detectedHeadingsCount: 3,
        tables: {
          count: 1,
          hasVerticalBorders: false,
          captionPosition: 'above',
          captionFontSizePt: 10,
          fontSizePt: 10
        },
        figures: {
          count: 1,
          captionPosition: 'below',
          captionFontSizePt: 10,
          fontSizePt: 10
        },
        bibliography: {
          count: 15,
          hangingIndentCm: 1.25,
          lineSpacing: 1.0,
          spaceAfterPt: 6.0
        }
      };
    };

    set({
      selectedSampleId: sample.id,
      fileName: `${sample.title}.docx`,
      thesisText: sample.contentText || sample.fullText || sample.abstract || '',
      fileDetails: buildFallbackFileInfo(),
      fixedDocxBlob: null,
      appliedFixes: [],
      fixedFileName: '',
      activeDocVersion: 'original',
      aiResult: null,
      aiError: null,
      isUploading: true
    });
    get().resetOverrides();

    try {
      if (sample.fileUrl) {
        set({ docxSource: sample.fileUrl });
        const res = await fetch(sample.fileUrl);
        if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
        const blob = await res.blob();
        set({ docxSource: blob });

        try {
          const extracted = await AuditService.parseDocx(blob as any);
          set({
            thesisText: extracted.text || sample.contentText || '',
            fileDetails: extracted.fileInfo || buildFallbackFileInfo()
          });
        } catch (parseErr) {
          console.warn('Docx parsing warning, falling back to template specs:', parseErr);
          set({
            fileDetails: buildFallbackFileInfo()
          });
        }
      } else {
        const blob = await AuditService.generateSampleDocx(sample, rules || undefined);
        set({ docxSource: blob });
        try {
          const extracted = await AuditService.parseDocx(blob as any);
          set({
            thesisText: extracted.text || sample.contentText || '',
            fileDetails: extracted.fileInfo || buildFallbackFileInfo()
          });
        } catch {
          set({
            fileDetails: buildFallbackFileInfo()
          });
        }
      }
    } catch (err) {
      console.error('Error loading sample docx:', err);
      set({
        fileDetails: buildFallbackFileInfo()
      });
    } finally {
      set({ isUploading: false });
    }
  },

  handleRunAiAnalysis: async (
    currentState: ThesisAnalysisState,
    rules: InstituteRules | null,
    onNavigate?: () => void
  ) => {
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
      let targetInput: any = docxSource;
      if (typeof docxSource === 'string') {
        const res = await fetch(docxSource);
        if (!res.ok) throw new Error('Belge kaynağı indirilemedi.');
        targetInput = await res.blob();
      }

      const result = await AuditService.autoFix(
        targetInput,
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
