import { GoogleGenAI, Type } from '@google/genai';
import { ENV } from '../config/env';
import { generateFallbackAcademicAudit } from './fallbackAuditService';

export interface AuditThesisParams {
  thesisText: string;
  universityName?: string;
  instituteName?: string;
  degreeType?: string;
}

export async function auditThesisWithGemini(params: AuditThesisParams) {
  const { thesisText, universityName, instituteName, degreeType } = params;

  if (!thesisText) {
    throw new Error('Tez metni içeriği bulunamadı.');
  }

  const apiKey = ENV.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[Gemini Audit] GEMINI_API_KEY missing, using deterministic synthesis.');
    const fallbackAudit = generateFallbackAcademicAudit(
      thesisText,
      universityName,
      instituteName,
      degreeType
    );
    return { aiFeedback: fallbackAudit, isFallback: true };
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = `
Aşağıdaki akademisyen/öğrenci tez metnini ${universityName || 'Üniversite'} ${
    instituteName || 'Enstitüsü'
  } tez yazım standartları (${degreeType || 'lisansüstü'} seviyesi) açısından akademik ve yapısal olarak incele.

Analiz Edilecek Tez Metni:
"""
${thesisText.slice(0, 15000)}
"""

Lütfen aşağıdaki JSON formatında Türkçe bir akademik denetim raporu üret:
1. overallSummary: Genel değerlendirme özeti (1-2 paragraf).
2. structureEvaluation: Özet, Giriş, Yöntem, Bulgular, Tartışma, Kaynakça ve İçindekiler yapısının mevcudiyeti ve akademik uyumu.
3. academicToneEvaluation: Akademik dil ve üslup, 3. tekil şahıs pasif anlatım kullanımı değerlendirmesi.
4. bibliographyFeedback: Atıf ve kaynakça uyumu (APA/IEEE/Dipnot stili doğruluğu).
5. suggestedImprovements: Tezin kabul oranını artıracak 3-5 adet somut geliştirme önerisi (dizi string).
`;

  const schemaConfig = {
    systemInstruction:
      'Sen Türk üniversiteleri enstitü tez denetleme kurulunda görevli uzman bir kıdemli akademik tez direktörüsün. Yanıtları doğrudan verilen JSON şemasına uygun Türkçe olarak ver.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        overallSummary: { type: Type.STRING },
        structureEvaluation: { type: Type.STRING },
        academicToneEvaluation: { type: Type.STRING },
        bibliographyFeedback: { type: Type.STRING },
        suggestedImprovements: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        'overallSummary',
        'structureEvaluation',
        'academicToneEvaluation',
        'bibliographyFeedback',
        'suggestedImprovements',
      ],
    },
  };

  const candidateModels = [
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-flash-latest',
  ];
  let response: any = null;

  for (const modelName of candidateModels) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`[Gemini Audit] Invoking model: ${modelName} (attempt ${attempt})`);
        response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: schemaConfig,
        });
        if (response?.text) {
          console.log(`[Gemini Audit] Success with model: ${modelName}`);
          break;
        }
      } catch (callErr: any) {
        const errMsg = callErr?.message || String(callErr);
        console.warn(
          `[Gemini Audit] Model ${modelName} (attempt ${attempt}) encountered issue:`,
          errMsg
        );

        if (
          errMsg.includes('404') ||
          errMsg.includes('NOT_FOUND') ||
          errMsg.includes('no longer available')
        ) {
          break;
        }

        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    }

    if (response?.text) {
      break;
    }
  }

  if (response && response.text) {
    try {
      const parsedJson = JSON.parse(response.text);
      return { aiFeedback: parsedJson, isFallback: false };
    } catch (jsonErr) {
      console.warn(
        '[Gemini Audit] Response JSON parse failed, falling back to deterministic synthesis:',
        jsonErr
      );
    }
  }

  console.warn(
    '[Gemini Audit] Cloud models unavailable, synthesizing deterministic academic audit.'
  );
  const fallbackAudit = generateFallbackAcademicAudit(
    thesisText,
    universityName,
    instituteName,
    degreeType
  );
  return { aiFeedback: fallbackAudit, isFallback: true };
}
