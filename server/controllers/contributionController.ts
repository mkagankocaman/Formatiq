import { Request, Response } from 'express';
import { sendContributionEmail } from '../services/mailService';
import { ENV } from '../config/env';

export async function handleContributionSubmit(req: Request, res: Response) {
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
    } = req.body;

    if (!university || !institute) {
      return res.status(400).json({ error: 'Üniversite ve enstitü bilgisi zorunludur.' });
    }

    const submissionId = `contrib_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 7)}`;
    const submissionType =
      type === 'guide'
        ? 'Enstitü Yazım Kılavuzu (PDF)'
        : 'Resmi Tez Şablonu (.docx)';

    console.log(
      `[Formatiq Contribution] Yeni Öneri Alındı -> ${university} - ${institute} (${type})`
    );
    if (fileName) {
      console.log(
        `[Formatiq Contribution] Ekli Belge: ${fileName} (${
          fileSize ? (fileSize / 1024).toFixed(1) + ' KB' : 'Bilinmiyor'
        })`
      );
    }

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
    console.error('Contribution submission error:', err);
    return res.status(500).json({ error: 'Öneri kaydedilirken bir sunucu hatası oluştu.' });
  }
}
