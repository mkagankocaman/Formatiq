import { Request, Response } from 'express';
import { auditThesisWithGemini } from '../services/geminiService';
import { generateFallbackAcademicAudit } from '../services/fallbackAuditService';

export async function handleAuditThesis(req: Request, res: Response) {
  try {
    const { thesisText, universityName, instituteName, degreeType } = req.body;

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
    console.error('Gemini Audit Controller Error:', err);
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
