/**
 * Hallucination-resistant AI Style Guide Rule Extractor.
 * Connects directly from the browser to Google Gemini or OpenAI using the user's own API key (BYOK).
 */

import {
  AiProviderId,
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

export interface ExtractRulesOptions {
  provider: AiProviderId;
  apiKey: string;
  input: PreparedGuideInput;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  model?: string;
}

export interface ExtractRulesResult {
  proposals: ExtractedRuleProposal[];
  provider: AiProviderId;
  model: string;
}

export const SYSTEM_PROMPT = `Sen akademik ve kurumsal yazım kılavuzlarından yalnızca açıkça belirtilmiş Word (.docx) biçimlendirme kurallarını çıkaran deterministik bir kural çıkarım motorusun.

ZORUNLU KURALLAR (HALÜSİNASYONU ÖNLEME):
1. ASLA TAHMİN ETME: Kılavuzda açıkça yazmayan hiçbir kuralı varsayma veya tamamlama. Belirtilmeyen her alan için kesinlikle \`null\` döndür.
2. ZORUNLU KANIT ALINTISI (\`evidenceQuote\`): Değer döndürdüğün her alan için kılavuz metnindeki/tablosundaki birebir cümleyi veya tablo satırını \`evidenceQuote\` içine Türkçe ya da orijinal diliyle aynen kopyala. "Belirtilmemiş", "varsayılan", "yok" gibi ifadelerle doldurma — bunun yerine alanı \`null\` bırak.
3. ÖLÇÜ BİRİMLERİ: Kılavuzda hangi birim yazıyorsa (\`mm\`, \`cm\`, \`in\`) sayıyı ve birimi olduğu gibi döndür; kafandan birim çevirme.
4. KAPAK / ÖN SAYFA İSTİSNALARINI AYIR: Kapak sayfasına, içindekilere veya özete özel istisnaları genel gövde (\`typography\`) veya genel kenar boşluğu (\`pageSetup\`) kuralları yerine yazma. Kapak sayfasında farklı düzen korunacaksa yalnızca \`protectFirstPage: true\` olarak belirt; sayfa numarası ilk sayfada gizleniyorsa \`hideFirstPageNumber: true\` döndür.
5. TABLO VE ŞEKİL BAŞLIKLARINI AYRI DEĞERLENDİR: Tablo başlık konumunu (\`tableCaptionPosition\`) ve şekil başlık konumunu (\`figureCaptionPosition\`) birbirinden bağımsız incele (ör. tablolar üstte, şekiller altta olabilir).
6. SATIR ARALIĞI: Yalnızca standart değerleri (\`1\`, \`1.15\`, \`1.5\`, \`2\`) eşleştir; kılavuzda geçmiyorsa \`null\` döndür.
7. ÇOKLU FONT–PUNTO EŞLEŞMELERİ: Kılavuz birden fazla yazı tipine farklı puntolarla izin veriyorsa (ör. APA 7: "12 pt Times New Roman, 11 pt Calibri, 11 pt Arial"), uyumsuz puntoları \`typography.fontSizePt\` içine yazmak yerine her eşleşmeyi \`typography.fontSizePairs\` dizisinde ayrı \`{ fontFamily, sizePt }\` nesnesi olarak döndür ve \`allowedFonts\`/\`fontSizePt\` alanlarını \`null\` bırak.
8. YALNIZCA ŞEMAYA UYGUN JSON ÜRET.`;

function buildUserTextPrompt(input: Extract<PreparedGuideInput, { kind: 'text' }>): string {
  return `Aşağıdaki yazım kılavuzunu analiz et ve yalnızca kılavuzda açıkça yer alan biçimlendirme kurallarını çıkar. Kılavuzda geçmeyen tüm alanları null bırak.\n\nKaynak: ${input.sourceLabel}\n\n--- KILAVUZ METNİ BAŞLANGICI ---\n${input.text}\n--- KILAVUZ METNİ BİTİŞİ ---`;
}

function buildUserBinaryPrompt(input: Extract<PreparedGuideInput, { kind: 'binary' }>): string {
  return `Ekli yazım kılavuzu belgesini/görselini (${input.sourceLabel}) analiz et ve yalnızca belgede açıkça görülen biçimlendirme kurallarını çıkar. Her kural için belgede görülen birebir kanıt ifadesini evidenceQuote olarak yaz; görünmeyen tüm alanları null bırak.`;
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
  apiKey: string
): Error {
  let msg: string;
  if (status === 401 || status === 403) {
    msg =
      'API anahtarı geçersiz veya bu işlem için yetkisiz (401/403). Lütfen anahtarınızı kontrol edin.';
  } else if (status === 429) {
    msg =
      'API kullanım veya hız sınırı aşıldı (429). Lütfen kısa bir süre sonra tekrar deneyin.';
  } else if (status === 400) {
    msg =
      'İstek AI sağlayıcısı tarafından kabul edilmedi (400). Dosya boyutunu, biçimini veya model ayarını kontrol edin.';
  } else {
    msg = `AI servisi yanıt veremedi (HTTP ${status}).`;
  }

  const cleanDetail = redactSecrets(detail.trim(), apiKey);
  if (cleanDetail) {
    msg += ` Detay: ${cleanDetail.slice(0, 220)}`;
  }
  return new Error(redactSecrets(msg, apiKey));
}

async function extractWithGemini(
  apiKey: string,
  model: string,
  input: PreparedGuideInput,
  fetchImpl: typeof fetch,
  signal?: AbortSignal
): Promise<unknown> {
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
    throw buildHttpError(response.status, errDetail, apiKey);
  }

  const payload = await response.json();
  if (payload?.promptFeedback?.blockReason) {
    throw new Error(
      `Kılavuz içeriği güvenlik filtresi nedeniyle işlenemedi (${payload.promptFeedback.blockReason}).`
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
    throw new Error('Gemini servisinden geçerli bir JSON yanıtı alınamadı.');
  }

  try {
    return JSON.parse(stripJsonCodeFences(rawText));
  } catch {
    throw new Error('Gemini yanıtı geçerli JSON olarak ayrıştırılamadı.');
  }
}

async function extractWithOpenAi(
  apiKey: string,
  model: string,
  input: PreparedGuideInput,
  fetchImpl: typeof fetch,
  signal?: AbortSignal
): Promise<unknown> {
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
    throw buildHttpError(response.status, errDetail, apiKey);
  }

  const payload = await response.json();
  const message = payload?.choices?.[0]?.message;
  if (message?.refusal) {
    throw new Error(
      redactSecrets(`OpenAI isteği reddetti: ${String(message.refusal)}`, apiKey)
    );
  }

  const rawText = typeof message?.content === 'string' ? message.content.trim() : '';
  if (!rawText) {
    throw new Error('OpenAI servisinden geçerli bir JSON yanıtı alınamadı.');
  }

  try {
    return JSON.parse(stripJsonCodeFences(rawText));
  } catch {
    throw new Error('OpenAI yanıtı geçerli JSON olarak ayrıştırılamadı.');
  }
}

/**
 * Extracts, validates, and grounds formatting rules from a PreparedGuideInput
 * using either Google Gemini or OpenAI.
 */
export async function extractRulesFromGuide(
  options: ExtractRulesOptions
): Promise<ExtractRulesResult> {
  const cleanKey = sanitizeApiKey(options.apiKey);
  if (!cleanKey) {
    throw new Error('Lütfen geçerli bir API anahtarı girin.');
  }

  const model = resolveProviderModel(options.provider, options.model);
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const rawJson =
      options.provider === 'gemini'
        ? await extractWithGemini(cleanKey, model, options.input, fetchImpl, options.signal)
        : await extractWithOpenAi(cleanKey, model, options.input, fetchImpl, options.signal);

    const groundingText =
      options.input.kind === 'text' ? options.input.text : undefined;
    const proposals = validateAndBuildRuleProposals(rawJson, groundingText);

    return {
      proposals,
      provider: options.provider,
      model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      const abortErr = new Error('Kılavuz analizi kullanıcı tarafından iptal edildi.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    const rawMsg =
      err instanceof Error ? err.message : 'Kılavuz analizi sırasında beklenmeyen bir hata oluştu.';
    throw new Error(redactSecrets(rawMsg, cleanKey));
  }
}
