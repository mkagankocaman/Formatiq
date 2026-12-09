import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AiProviderId,
  clearStoredAiKey,
  getAllProviderConfigs,
  getProviderConfig,
  getStoredAiKey,
  getStoredAiModel,
  getStoredAiPrefs,
  redactSecrets,
  sanitizeApiKey,
  setRememberAiKey,
  setStoredAiKey,
  setStoredAiModel,
  setStoredAiProvider,
} from '../../../services/ai/aiKeyStorage';
import {
  prepareGuideTextInput,
  readGuideFile,
} from '../../../services/ai/guideDocumentReader';
import {
  ExtractedRuleProposal,
  compileProposalsToRuleForm,
} from '../../../services/ai/aiRuleSchema';
import { extractRulesFromGuide } from '../../../services/ai/aiRuleExtractor';
import {
  EMPTY_MANUAL_RULE_FORM,
  ManualRuleFormState,
} from '../../../types/document';
import { pickLang, useLanguage } from '../../../i18n';

interface AiGuideRuleImporterProps {
  onApplyRuleForm: (
    updater: (prev: ManualRuleFormState) => ManualRuleFormState
  ) => void;
}

type SourceMode = 'file' | 'text';

const ACCEPTED_GUIDE_FILES =
  '.pdf,.docx,.txt,.md,.markdown,.html,.htm,.png,.jpg,.jpeg,.webp';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export const AiGuideRuleImporter: React.FC<AiGuideRuleImporterProps> = ({
  onApplyRuleForm,
}) => {
  const { resolvedLanguage } = useLanguage();
  const initialPrefs = useMemo(() => getStoredAiPrefs(), []);
  const [provider, setProvider] = useState<AiProviderId>(initialPrefs.provider);
  const [selectedModel, setSelectedModel] = useState<string>(() =>
    getStoredAiModel(initialPrefs.provider)
  );
  const [rememberOnDevice, setRememberOnDevice] = useState<boolean>(
    initialPrefs.rememberOnDevice
  );
  const [apiKeyInput, setApiKeyInput] = useState<string>(() =>
    getStoredAiKey(initialPrefs.provider)
  );
  const [showApiKey, setShowApiKey] = useState(false);

  const [sourceMode, setSourceMode] = useState<SourceMode>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState<string>('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasAnalyzedEmpty, setHasAnalyzedEmpty] = useState(false);
  const [proposals, setProposals] = useState<ExtractedRuleProposal[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const rememberId = useId();
  const modelSelectId = useId();
  const keyInputId = useId();
  const pasteInputId = useId();

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const allProviders = useMemo(
    () => getAllProviderConfigs(resolvedLanguage),
    [resolvedLanguage]
  );
  const providerMeta = useMemo(
    () => getProviderConfig(provider, resolvedLanguage),
    [provider, resolvedLanguage]
  );
  const cleanKey = sanitizeApiKey(apiKeyInput);
  const hasStoredOrEnteredKey =
    cleanKey.length > 0 || getStoredAiKey(provider).length > 0;

  const handleProviderChange = (nextProvider: AiProviderId) => {
    if (nextProvider === provider) return;
    setProvider(nextProvider);
    setStoredAiProvider(nextProvider);
    setSelectedModel(getStoredAiModel(nextProvider));
    setApiKeyInput(getStoredAiKey(nextProvider));
    setErrorMsg(null);
    setAppliedCount(null);
  };

  const handleModelChange = (nextModel: string) => {
    setSelectedModel(nextModel);
    setStoredAiModel(provider, nextModel);
    setErrorMsg(null);
  };

  const handleApiKeyChange = (raw: string) => {
    setApiKeyInput(raw);
    setStoredAiKey(provider, raw, rememberOnDevice);
    setErrorMsg(null);
  };

  const handleRememberToggle = (checked: boolean) => {
    setRememberOnDevice(checked);
    setRememberAiKey(checked);
    if (cleanKey) {
      setStoredAiKey(provider, cleanKey, checked);
    }
  };

  const handleClearKey = () => {
    clearStoredAiKey(provider);
    setApiKeyInput('');
    setShowApiKey(false);
    setErrorMsg(null);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    e.target.value = '';
    if (!file) return;
    setSelectedFile(file);
    setErrorMsg(null);
    setHasAnalyzedEmpty(false);
    setAppliedCount(null);
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setErrorMsg(null);
  };

  const canAnalyze =
    !isAnalyzing &&
    cleanKey.length > 0 &&
    (sourceMode === 'file' ? Boolean(selectedFile) : pastedText.trim().length > 0);

  const handleAnalyze = async () => {
    if (!cleanKey) {
      setErrorMsg(
        pickLang(
          resolvedLanguage,
          'Devam etmek için lütfen bir API anahtarı girin.',
          'Please enter an API key to continue.'
        )
      );
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsAnalyzing(true);
    setErrorMsg(null);
    setHasAnalyzedEmpty(false);
    setAppliedCount(null);
    setProposals([]);
    setSelectedIds(new Set());

    try {
      const preparedInput =
        sourceMode === 'file'
          ? await (async () => {
              if (!selectedFile) {
                throw new Error(
                  pickLang(
                    resolvedLanguage,
                    'Lütfen analiz edilecek bir kılavuz dosyası seçin.',
                    'Please select a style guide file to analyze.'
                  )
                );
              }
              return readGuideFile(selectedFile, resolvedLanguage);
            })()
          : prepareGuideTextInput(pastedText, resolvedLanguage);

      const result = await extractRulesFromGuide({
        provider,
        model: selectedModel,
        apiKey: cleanKey,
        input: preparedInput,
        signal: controller.signal,
        locale: resolvedLanguage,
      });

      if (controller.signal.aborted) return;

      setProposals(result.proposals);
      if (result.proposals.length === 0) {
        setHasAnalyzedEmpty(true);
      } else {
        setSelectedIds(
          new Set(
            result.proposals
              .filter((p) => p.selectedByDefault)
              .map((p) => p.id)
          )
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : pickLang(
              resolvedLanguage,
              'Kılavuz analizi sırasında beklenmeyen bir hata oluştu.',
              'An unexpected error occurred while analyzing the style guide.'
            );
      setErrorMsg(redactSecrets(message, cleanKey));
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsAnalyzing(false);
    }
  };

  const handleCancelAnalyze = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsAnalyzing(false);
  };

  const toggleProposal = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    setAppliedCount(null);
  };

  const allSelected =
    proposals.length > 0 && selectedIds.size === proposals.length;

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(proposals.map((p) => p.id)));
    }
    setAppliedCount(null);
  };

  const selectedProposals = useMemo(
    () => proposals.filter((p) => selectedIds.has(p.id)),
    [proposals, selectedIds]
  );

  const handleApplySelected = () => {
    if (selectedProposals.length === 0) return;
    // Reset stale rules from previous sessions while preserving the user's cover-page protection
    // unless the selected guide proposals explicitly override pageSetup.protectFirstPage.
    onApplyRuleForm((prev) =>
      compileProposalsToRuleForm(selectedProposals, {
        ...EMPTY_MANUAL_RULE_FORM,
        protectFirstPage: prev.protectFirstPage,
      })
    );
    setAppliedCount(selectedProposals.length);
  };

  const appliedNotice =
    appliedCount !== null
      ? pickLang(
          resolvedLanguage,
          `${appliedCount} kural uygulandı (önceki kurallar sıfırlandı, kapak koruması korundu). Aşağıdaki 01–06 kategorilerinden dilediğiniz alanı elle düzenleyebilirsiniz.`,
          `${appliedCount} ${appliedCount === 1 ? 'rule' : 'rules'} applied (previous rules reset, cover-page protection preserved). You can fine-tune any field manually in categories 01–06 below.`
        )
      : null;

  return (
    <div className="space-y-3.5 rounded-lg border border-slate-200/90 dark:border-[#232D3F] bg-[#F3F5F8]/70 dark:bg-[#161D2B]/55 p-3">
      {/* BYOK Privacy Notice */}
      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
        {pickLang(
          resolvedLanguage,
          'Denetlenen Word belgeleriniz yerel kalır. Yalnızca yüklediğiniz yazım kılavuzu, kendi API anahtarınızla doğrudan seçtiğiniz AI sağlayıcısına gönderilir.',
          'Your audited Word documents stay local. Only the style guide you provide is sent directly to your chosen AI provider using your own API key.'
        )}
      </p>

      {/* Provider Selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">
          {pickLang(resolvedLanguage, 'AI Sağlayıcı (BYOK)', 'AI Provider (BYOK)')}
        </span>
        <div
          role="tablist"
          aria-label={pickLang(resolvedLanguage, 'AI sağlayıcı seçimi', 'Select AI provider')}
          className="grid grid-cols-2 gap-1 bg-slate-200/75 dark:bg-[#0C1017]/80 p-1 rounded-md border border-slate-200/70 dark:border-[#232D3F]"
        >
          {(['gemini', 'openai'] as const).map((id) => {
            const active = provider === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleProviderChange(id)}
                className={`h-9 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#1E3A5F] shadow-2xs dark:bg-[#1E2A3E] dark:text-[#E6ECF5]'
                    : 'text-slate-600 hover:text-[#141A23] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {allProviders[id].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Model Selector */}
      <div className="space-y-1.5">
        <label
          htmlFor={modelSelectId}
          className="block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          Model
        </label>
        <select
          id={modelSelectId}
          value={selectedModel}
          onChange={(e) => handleModelChange(e.target.value)}
          className="w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] px-3 text-base sm:text-xs text-[#141A23] dark:text-[#E6ECF5] focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors"
        >
          {providerMeta.models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} — {m.description}
            </option>
          ))}
        </select>
        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          {pickLang(resolvedLanguage, 'Seçili model kodu:', 'Selected model ID:')}{' '}
          {selectedModel}
        </p>
      </div>

      {/* API Key Input */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={keyInputId}
            className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
          >
            <KeyRound className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            <span>{pickLang(resolvedLanguage, 'API Anahtarı', 'API Key')}</span>
          </label>
          <a
            href={providerMeta.consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline dark:text-[#7BA3D6]"
          >
            <span>{providerMeta.consoleLabel}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <input
              id={keyInputId}
              type={showApiKey ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              placeholder={providerMeta.keyHint}
              value={apiKeyInput}
              onChange={(e) => handleApiKeyChange(e.target.value)}
              className="w-full h-11 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] pl-3 pr-10 text-base sm:text-sm text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowApiKey((v) => !v)}
              aria-label={
                showApiKey
                  ? pickLang(resolvedLanguage, 'API anahtarını gizle', 'Hide API key')
                  : pickLang(resolvedLanguage, 'API anahtarını göster', 'Show API key')
              }
              title={
                showApiKey
                  ? pickLang(resolvedLanguage, 'Gizle', 'Hide')
                  : pickLang(resolvedLanguage, 'Göster', 'Show')
              }
              className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 cursor-pointer"
            >
              {showApiKey ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {hasStoredOrEnteredKey && (
            <button
              type="button"
              onClick={handleClearKey}
              title={pickLang(
                resolvedLanguage,
                'Kayıtlı API anahtarını sil',
                'Clear saved API key'
              )}
              aria-label={pickLang(
                resolvedLanguage,
                'Kayıtlı API anahtarını sil',
                'Clear saved API key'
              )}
              className="h-11 px-2.5 shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] text-xs font-medium text-slate-600 hover:text-rose-600 hover:border-rose-200 dark:text-slate-300 dark:hover:text-rose-400 dark:hover:border-rose-900/60 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{pickLang(resolvedLanguage, 'Sil', 'Clear')}</span>
            </button>
          )}
        </div>

        <label
          htmlFor={rememberId}
          className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none py-0.5"
        >
          <input
            id={rememberId}
            type="checkbox"
            checked={rememberOnDevice}
            onChange={(e) => handleRememberToggle(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F] dark:border-[#2A364B] dark:bg-[#111620]"
          />
          <span>
            {pickLang(
              resolvedLanguage,
              'Bu tarayıcıda hatırla (localStorage)',
              'Remember in this browser (localStorage)'
            )}
          </span>
        </label>
      </div>

      {/* Style Guide Source Selector */}
      <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-[#232D3F]">
        <div
          role="tablist"
          aria-label={pickLang(
            resolvedLanguage,
            'Kılavuz girdi biçimi',
            'Style guide input mode'
          )}
          className="grid grid-cols-2 gap-1 bg-slate-200/75 dark:bg-[#0C1017]/80 p-1 rounded-md border border-slate-200/70 dark:border-[#232D3F]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === 'file'}
            onClick={() => {
              setSourceMode('file');
              setErrorMsg(null);
            }}
            className={`h-9 rounded text-xs font-semibold transition-colors cursor-pointer ${
              sourceMode === 'file'
                ? 'bg-white text-[#1E3A5F] shadow-2xs dark:bg-[#1E2A3E] dark:text-[#E6ECF5]'
                : 'text-slate-600 hover:text-[#141A23] dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {pickLang(resolvedLanguage, 'Dosya Yükle', 'Upload File')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === 'text'}
            onClick={() => {
              setSourceMode('text');
              setErrorMsg(null);
            }}
            className={`h-9 rounded text-xs font-semibold transition-colors cursor-pointer ${
              sourceMode === 'text'
                ? 'bg-white text-[#1E3A5F] shadow-2xs dark:bg-[#1E2A3E] dark:text-[#E6ECF5]'
                : 'text-slate-600 hover:text-[#141A23] dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {pickLang(resolvedLanguage, 'Metin Yapıştır', 'Paste Text')}
          </button>
        </div>

        {sourceMode === 'file' ? (
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_GUIDE_FILES}
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-11 px-3 py-2.5 rounded-md border border-dashed border-slate-300 dark:border-[#2E3B52] bg-white/80 dark:bg-[#111620]/80 hover:border-[#1E3A5F] dark:hover:border-[#6B93C6] text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#1E3A5F] dark:text-[#7BA3D6] shrink-0" />
              <span>
                {pickLang(
                  resolvedLanguage,
                  'Kılavuz Dosyası Seç',
                  'Select Style Guide File'
                )}
              </span>
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {pickLang(
                resolvedLanguage,
                'Desteklenenler: PDF, DOCX, TXT, MD, HTML, PNG, JPG, WEBP',
                'Supported: PDF, DOCX, TXT, MD, HTML, PNG, JPG, WEBP'
              )}
            </p>

            {selectedFile && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] px-2.5 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#1E3A5F] dark:text-[#7BA3D6] shrink-0" />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                    {selectedFile.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-[#1A2232] px-1.5 py-0.5 rounded">
                    {formatBytes(selectedFile.size)}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    aria-label={pickLang(
                      resolvedLanguage,
                      'Seçili kılavuz dosyasını kaldır',
                      'Remove selected style guide file'
                    )}
                    className="w-7 h-7 flex items-center justify-center rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor={pasteInputId} className="sr-only">
              {pickLang(resolvedLanguage, 'Yazım kılavuzu metni', 'Style guide text')}
            </label>
            <textarea
              id={pasteInputId}
              rows={4}
              value={pastedText}
              onChange={(e) => {
                setPastedText(e.target.value);
                setErrorMsg(null);
              }}
              placeholder={pickLang(
                resolvedLanguage,
                'Üniversite veya kurum yazım kılavuzu maddelerini buraya yapıştırın...',
                'Paste university, journal, or corporate style guide rules here...'
              )}
              className="w-full min-h-[104px] rounded-md border border-slate-200/90 dark:border-[#232D3F] bg-white dark:bg-[#111620] p-2.5 text-base sm:text-xs text-[#141A23] dark:text-[#E6ECF5] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#1E3A5F] dark:focus:border-[#6B93C6] focus:outline-none transition-colors resize-y"
            />
          </div>
        )}

        {/* Analyze / Cancel Button */}
        {isAnalyzing ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-11 px-3 rounded-lg bg-[#1E3A5F]/90 dark:bg-[#284B7A]/90 text-white text-xs font-semibold flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                {pickLang(
                  resolvedLanguage,
                  'Kılavuz Analiz Ediliyor...',
                  'Analyzing Style Guide...'
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCancelAnalyze}
              className="h-11 px-3 rounded-lg border border-slate-300 dark:border-[#2E3B52] bg-white dark:bg-[#111620] text-xs font-semibold text-slate-700 hover:text-rose-600 dark:text-slate-200 dark:hover:text-rose-400 cursor-pointer transition-colors"
            >
              {pickLang(resolvedLanguage, 'İptal Et', 'Cancel')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!canAnalyze}
            onClick={handleAnalyze}
            className="w-full h-11 px-4 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] disabled:bg-slate-300 disabled:text-slate-500 dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:disabled:bg-[#1E2636] dark:disabled:text-slate-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {pickLang(
                resolvedLanguage,
                'Kılavuzu Analiz Et',
                'Analyze Style Guide'
              )}
            </span>
          </button>
        )}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="flex-1 break-words leading-relaxed">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label={pickLang(
              resolvedLanguage,
              'Hata mesajını kapat',
              'Dismiss error message'
            )}
            className="shrink-0 text-rose-500 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Empty Result Notice */}
      {hasAnalyzedEmpty && proposals.length === 0 && !errorMsg && (
        <div className="rounded-md border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          {pickLang(
            resolvedLanguage,
            'Kılavuzda açıkça belirtilmiş bir biçimlendirme kuralı bulunamadı. Lütfen kılavuzun ilgili sayfasını veya metin bölümünü girdiğinizden emin olun.',
            'No explicitly stated formatting rules were found in the guide. Please make sure you provided the relevant page or text section of the style guide.'
          )}
        </div>
      )}

      {/* Grounded Proposals Preview List */}
      {proposals.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-[#232D3F]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#141A23] dark:text-[#E6ECF5]">
              {pickLang(
                resolvedLanguage,
                `Çıkarılan Kurallar (${proposals.length})`,
                `Extracted Rules (${proposals.length})`
              )}
            </span>
            <button
              type="button"
              onClick={handleToggleAll}
              className="text-xs font-medium text-[#1E3A5F] hover:underline dark:text-[#7BA3D6] cursor-pointer"
            >
              {allSelected
                ? pickLang(resolvedLanguage, 'Seçimi Kaldır', 'Deselect All')
                : pickLang(resolvedLanguage, 'Tümünü Seç', 'Select All')}
            </button>
          </div>

          <ul className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
            {proposals.map((proposal) => {
              const checked = selectedIds.has(proposal.id);
              return (
                <li key={proposal.id}>
                  <label
                    className={`flex items-start gap-2.5 rounded-md border p-2.5 cursor-pointer transition-colors ${
                      checked
                        ? 'border-[#1E3A5F]/40 bg-white dark:border-[#6B93C6]/50 dark:bg-[#111620]'
                        : 'border-slate-200/80 bg-white/50 opacity-75 dark:border-[#232D3F] dark:bg-[#111620]/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProposal(proposal.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#1E3A5F] focus:ring-[#1E3A5F] dark:border-[#2A364B] dark:bg-[#111620]"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {proposal.categoryLabel}
                        </span>
                        <span className="inline-flex items-center rounded bg-[#1E3A5F]/10 dark:bg-[#284B7A]/35 px-1.5 py-0.5 text-[11px] font-semibold text-[#1E3A5F] dark:text-[#9CC0EE] tabular-nums">
                          {proposal.formattedValue}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#141A23] dark:text-[#E6ECF5]">
                        {proposal.fieldLabel}
                      </div>
                      <blockquote className="text-[11px] italic text-slate-500 dark:text-slate-400 border-l-2 border-slate-300 dark:border-[#2E3B52] pl-2 break-words leading-snug">
                        “{proposal.evidenceQuote}”
                      </blockquote>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            disabled={selectedProposals.length === 0}
            onClick={handleApplySelected}
            className="w-full h-11 px-4 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] disabled:bg-slate-300 disabled:text-slate-500 dark:bg-[#284B7A] dark:hover:bg-[#315A91] dark:disabled:bg-[#1E2636] dark:disabled:text-slate-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>
              {pickLang(
                resolvedLanguage,
                `Seçili Kuralları Uygula (${selectedProposals.length})`,
                `Apply Selected Rules (${selectedProposals.length})`
              )}
            </span>
          </button>
        </div>
      )}

      {/* Applied Confirmation Notice */}
      {appliedNotice && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{appliedNotice}</span>
        </div>
      )}
    </div>
  );
};
