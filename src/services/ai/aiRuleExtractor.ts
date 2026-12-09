/**
 * Hallucination-resistant AI Style Guide Rule Extractor.
 * Connects directly from the browser to Google Gemini or OpenAI using the user's own API key (BYOK).
 */

import {
  AiProviderId,
  ServiceLocale,
  redactSecrets,
  resolveProviderModel,
  sanitizeApiKey,
} from './aiKeyStorage';
import { PreparedGuideInput } from './guideDocumentReader';
import {
  ExtractedRuleProposal,
  buildGeminiResponseSchema,
  buildOpenAiStrictJsonSchema,
  validateAndBuildRuleProposals,
} from './aiRuleSchema';

export type { ServiceLocale };

export interface ExtractRulesOptions {
  provider: AiProviderId;
  apiKey: string;
  input: PreparedGuideInput;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  model?: string;
  locale?: ServiceLocale;
}

export type ExtractRulesInput = ExtractRulesOptions;

export interface ExtractRulesResult {
  proposals: ExtractedRuleProposal[];
  provider: AiProviderId;
  model: string;
}

export const SYSTEM_PROMPT = `You are a deterministic rule-extraction engine that extracts only explicitly stated Microsoft Word (.docx) formatting rules from academic, institutional, or corporate style guides in any language (including English, Turkish, and others).

MANDATORY ANTI-HALLUCINATION RULES:
1. NEVER GUESS OR INFER: Never assume, extrapolate, or fill in formatting rules that are not explicitly stated in the guide. Return \`null\` for every field that is not explicitly specified.
2. MANDATORY VERBATIM EVIDENCE (\`evidenceQuote\`): For every non-null field, copy the exact verbatim sentence, phrase, or table row from the guide into \`evidenceQuote\` in the guide's ORIGINAL language (never translate or paraphrase it). Never fill \`evidenceQuote\` with placeholders like "not specified", "default", "none", "belirtilmemiş", or "yok" — return \`null\` instead.
3. PRESERVE MEASUREMENT UNITS: Return numbers and units (\`mm\`, \`cm\`, \`in\`) exactly as written in the guide; do not manually convert units.
4. SEPARATE COVER / FRONT-MATTER EXCEPTIONS: Do not write title-page, table-of-contents, or abstract-only exceptions into general body (\`typography\`) or general margin (\`pageSetup\`) rules. If the cover page must keep a distinct layout, set \`protectFirstPage: true\`; if the page number is omitted on page 1, set \`hideFirstPageNumber: true\`.
5. EVALUATE TABLE AND FIGURE CAPTIONS INDEPENDENTLY: Inspect \`tableCaptionPosition\` and \`figureCaptionPosition\` separately (e.g., table captions may be above while figure captions are below).
6. LINE SPACING: Map only standard spacing values (\`1\`, \`1.15\`, \`1.5\`, \`2\`); return \`null\` if unspecified.
7. PAIRED FONT–SIZE COMBINATIONS: When a guide allows multiple fonts with different required sizes (e.g., APA 7: "12 pt Times New Roman, 11 pt Calibri, 11 pt Arial"), return each pair as a \`{ fontFamily, sizePt }\` item in \`typography.fontSizePairs\` and leave \`allowedFonts\` and \`fontSizePt\` as \`null\`.
8. OUTPUT ONLY STRICT SCHEMA-COMPLIANT JSON.`;

function buildUserTextPrompt(input: Extract<PreparedGuideInput, { kind: 'text' }>): string {
  return `Analyze the following style guide (regardless of its language) and extract ONLY formatting rules that are explicitly stated. Copy each evidenceQuote verbatim in the guide's original language, and leave all unmentioned fields as null.\n\nSource: ${input.sourceLabel}\n\n--- STYLE GUIDE TEXT START ---\n${input.text}\n--- STYLE GUIDE TEXT END ---`;
}

function buildUserBinaryPrompt(input: Extract<PreparedGuideInput, { kind: 'binary' }>): string {
  return `Analyze the attached style guide document/image (${input.sourceLabel}) in its original language and extract ONLY formatting rules that are explicitly visible. Copy the exact verbatim phrase from the document into evidenceQuote without translating it, and leave all unmentioned fields as null.`;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  return trimmed;
}

function buildHttpError(
  status: number,
  detail: string,
  apiKey: string,
  locale: ServiceLocale
): Error {
  const isEn = locale === 'en';
  let msg: string;
  if (status === 401 || status === 403) {
    msg = isEn
      ? 'Invalid or unauthorized API key (401/403). Please check your API key.'
      : 'API anahtarı geçersiz veya bu işlem için yetkisiz (401/403). Lütfen anahtarınızı kontrol edin.';
  } else if (status === 404) {
    msg = isEn
      ? 'The selected AI model or endpoint was not found (404). Please choose another model and try again.'
      : 'Seçilen AI modeli veya uç noktası bulunamadı (404). Lütfen başka bir model seçip tekrar deneyin.';
  } else if (status === 429) {
    msg = isEn
      ? 'API rate limit or quota exceeded (429). Please try again shortly.'
      : 'API kullanım veya hız sınırı aşıldı (429). Lütfen kısa bir süre sonra tekrar deneyin.';
  } else if (status === 400) {
    msg = isEn
      ? 'Request was rejected by the AI provider (400). Please check the file size, format, or model selection.'
      : 'İstek AI sağlayıcısı tarafından kabul edilmedi (400). Dosya boyutunu, biçimini veya model ayarını kontrol edin.';
  } else if (status >= 500) {
    msg = isEn
      ? `The AI provider returned a temporary server error (HTTP ${status}). Please try again later.`
      : `AI sağlayıcısı geçici bir sunucu hatası döndürdü (HTTP ${status}). Lütfen biraz sonra tekrar deneyin.`;
  } else {
    msg = isEn
      ? `AI service request failed (HTTP ${status}).`
      : `AI servisi yanıt veremedi (HTTP ${status}).`;
  }

  const cleanDetail = redactSecrets(detail.trim(), apiKey);
  if (cleanDetail) {
    msg += isEn
      ? ` Details: ${cleanDetail.slice(0, 220)}`
      : ` Detay: ${cleanDetail.slice(0, 220)}`;
  }
  return new Error(redactSecrets(msg, apiKey));
}

async function extractWithGemini(
  apiKey: string,
  model: string,
  input: PreparedGuideInput,
  fetchImpl: typeof fetch,
  locale: ServiceLocale,
  signal?: AbortSignal
): Promise<unknown> {
  const isEn = locale === 'en';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const userParts =
    input.kind === 'text'
      ? [{ text: buildUserTextPrompt(input) }]
      : [
          { text: buildUserBinaryPrompt(input) },
          {
            inlineData: {
              mimeType: input.mimeType,
              data: input.base64Data,
            },
          },
        ];

  const response = await fetchImpl(url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: 'user',
          parts: userParts,
        },
      ],
      generationConfig: {
        ...(model === 'gemini-4-carbon' ? {} : { temperature: 0 }),
        maxOutputTokens: 16384,
        responseMimeType: 'application/json',
        responseSchema: buildGeminiResponseSchema(),
      },
    }),
  });

  if (!response.ok) {
    let errDetail = '';
    try {
      const errBody = await response.json();
      errDetail = errBody?.error?.message || '';
    } catch {
      errDetail = await response.text().catch(() => '');
    }
    throw buildHttpError(response.status, errDetail, apiKey, locale);
  }

  const payload = await response.json();
  if (payload?.promptFeedback?.blockReason) {
    throw new Error(
      isEn
        ? `The style guide content could not be processed due to a safety filter (${payload.promptFeedback.blockReason}).`
        : `Kılavuz içeriği güvenlik filtresi nedeniyle işlenemedi (${payload.promptFeedback.blockReason}).`
    );
  }

  const parts: Array<{ text?: string; thought?: boolean }> =
    payload?.candidates?.[0]?.content?.parts || [];
  const rawText = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text || '')
    .join('')
    .trim();
  if (!rawText) {
    throw new Error(
      isEn
        ? 'No valid JSON response was received from Gemini.'
        : 'Gemini servisinden geçerli bir JSON yanıtı alınamadı.'
    );
  }

  try {
    return JSON.parse(stripJsonCodeFences(rawText));
  } catch {
    throw new Error(
      isEn
        ? 'Failed to parse Gemini response as valid JSON.'
        : 'Gemini yanıtı geçerli JSON olarak ayrıştırılamadı.'
    );
  }
}

async function extractWithOpenAi(
  apiKey: string,
  model: string,
  input: PreparedGuideInput,
  fetchImpl: typeof fetch,
  locale: ServiceLocale,
  signal?: AbortSignal
): Promise<unknown> {
  const isEn = locale === 'en';
  const url = 'https://api.openai.com/v1/chat/completions';

  let userContent: unknown;
  if (input.kind === 'text') {
    userContent = [{ type: 'text', text: buildUserTextPrompt(input) }];
  } else if (input.mimeType === 'application/pdf') {
    userContent = [
      { type: 'text', text: buildUserBinaryPrompt(input) },
      {
        type: 'file',
        file: {
          filename: input.filename,
          file_data: `data:application/pdf;base64,${input.base64Data}`,
        },
      },
    ];
  } else {
    userContent = [
      { type: 'text', text: buildUserBinaryPrompt(input) },
      {
        type: 'image_url',
        image_url: {
          url: `data:${input.mimeType};base64,${input.base64Data}`,
          detail: 'high',
        },
      },
    ];
  }

  const response = await fetchImpl(url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'formatiq_style_guide_rules',
          strict: true,
          schema: buildOpenAiStrictJsonSchema(),
        },
      },
    }),
  });

  if (!response.ok) {
    let errDetail = '';
    try {
      const errBody = await response.json();
      errDetail = errBody?.error?.message || '';
    } catch {
      errDetail = await response.text().catch(() => '');
    }
    throw buildHttpError(response.status, errDetail, apiKey, locale);
  }

  const payload = await response.json();
  const message = payload?.choices?.[0]?.message;
  if (message?.refusal) {
    throw new Error(
      redactSecrets(
        isEn
          ? `OpenAI refused the request: ${String(message.refusal)}`
          : `OpenAI isteği reddetti: ${String(message.refusal)}`,
        apiKey
      )
    );
  }

  const rawText = typeof message?.content === 'string' ? message.content.trim() : '';
  if (!rawText) {
    throw new Error(
      isEn
        ? 'No valid JSON response was received from OpenAI.'
        : 'OpenAI servisinden geçerli bir JSON yanıtı alınamadı.'
    );
  }

  try {
    return JSON.parse(stripJsonCodeFences(rawText));
  } catch {
    throw new Error(
      isEn
        ? 'Failed to parse OpenAI response as valid JSON.'
        : 'OpenAI yanıtı geçerli JSON olarak ayrıştırılamadı.'
    );
  }
}

/**
 * Extracts, validates, and grounds formatting rules from a PreparedGuideInput
 * using either Google Gemini or OpenAI.
 */
export async function extractRulesFromGuide(
  options: ExtractRulesOptions
): Promise<ExtractRulesResult> {
  const locale: ServiceLocale = options.locale ?? 'tr';
  const isEn = locale === 'en';
  const cleanKey = sanitizeApiKey(options.apiKey);
  if (!cleanKey) {
    throw new Error(
      isEn ? 'Please enter a valid API key.' : 'Lütfen geçerli bir API anahtarı girin.'
    );
  }

  const model = resolveProviderModel(options.provider, options.model);
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const rawJson =
      options.provider === 'gemini'
        ? await extractWithGemini(
            cleanKey,
            model,
            options.input,
            fetchImpl,
            locale,
            options.signal
          )
        : await extractWithOpenAi(
            cleanKey,
            model,
            options.input,
            fetchImpl,
            locale,
            options.signal
          );

    const groundingText =
      options.input.kind === 'text' ? options.input.text : undefined;
    const proposals = validateAndBuildRuleProposals(rawJson, groundingText, locale);

    return {
      proposals,
      provider: options.provider,
      model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      const abortErr = new Error(
        isEn
          ? 'Style guide analysis was cancelled by the user.'
          : 'Kılavuz analizi kullanıcı tarafından iptal edildi.'
      );
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    if (err instanceof Error && err.name === 'TimeoutError') {
      const timeoutErr = new Error(
        isEn
          ? 'Style guide analysis timed out. Please try again.'
          : 'Kılavuz analizi zaman aşımına uğradı. Lütfen tekrar deneyin.'
      );
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    if (err instanceof TypeError) {
      throw new Error(
        isEn
          ? 'Could not connect to the AI provider. Please check your internet connection or browser network settings.'
          : 'AI sağlayıcısına bağlanılamadı. İnternet bağlantınızı veya tarayıcı ağ/CORS kısıtlamalarını kontrol edin.'
      );
    }
    const rawMsg =
      err instanceof Error
        ? err.message
        : isEn
        ? 'An unexpected error occurred while analyzing the style guide.'
        : 'Kılavuz analizi sırasında beklenmeyen bir hata oluştu.';
    throw new Error(redactSecrets(rawMsg, cleanKey));
  }
}
