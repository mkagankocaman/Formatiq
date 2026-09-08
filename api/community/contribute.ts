import type { VercelRequest, VercelResponse } from '@vercel/node';
import { sendContributionEmail } from '../../server/services/mailService';
import { ENV } from '../../server/config/env';

export const maxDuration = 30;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      type,
      university,
      institute,
      year,
      officialUrl,
      notes,
      fileName,
      fileSize,
      fileBase64,
      submitterEmail,
    } = req.body || {};

    if (!university || !institute) {
      return res.status(400).json({ error: 'Üniversite ve enstitü bilgisi zorunludur.' });
    }

    const submissionId = `contrib_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 7)}`;

    console.log(
      `[Vercel Serverless] Yeni Öneri Alındı -> ${university} - ${institute} (${type})`
    );

    const { emailSent } = await sendContributionEmail({
      type,
      university,
      institute,
      year,
      officialUrl,
      submitterEmail,
      notes,
      fileName,
      fileSize,
      fileBase64,
    });

    return res.json({
      success: true,
      message: 'Öneriniz ve dosyanız başarıyla iletildi.',
      submissionId,
      targetEmail: ENV.TARGET_ADMIN_EMAIL,
      emailSent,
    });
  } catch (err: any) {
    console.error('[Vercel Serverless] Contribution submission error:', err);
    return res.status(500).json({ error: 'Öneri kaydedilirken bir sunucu hatası oluştu.' });
  }
}
