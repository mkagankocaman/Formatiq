import type { VercelRequest, VercelResponse } from '@vercel/node';
import { auditThesisWithGemini } from '../../server/services/geminiService';
import { generateFallbackAcademicAudit } from '../../server/services/fallbackAuditService';

export const maxDuration = 60;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { thesisText, universityName, instituteName, degreeType } = req.body || {};

    if (!thesisText) {
      return res.status(400).json({ error: 'Tez metni içeriği bulunamadı.' });
    }

    const result = await auditThesisWithGemini({
      thesisText,
      universityName,
      instituteName,
      degreeType,
    });

    return res.json({
      success: true,
      aiFeedback: result.aiFeedback,
      isFallback: result.isFallback,
    });
  } catch (err: any) {
    console.error('[Vercel Serverless] Gemini Audit Error:', err);
    try {
      const { thesisText, universityName, instituteName, degreeType } = req.body || {};
      const fallbackAudit = generateFallbackAcademicAudit(
        thesisText || '',
        universityName,
        instituteName,
        degreeType
      );
      return res.json({ success: true, aiFeedback: fallbackAudit, isFallback: true });
    } catch {
      return res.status(500).json({
        error: 'AI Tez Analizi sırasında bir hata oluştu.',
        details: err?.message || String(err),
      });
    }
  }
}
