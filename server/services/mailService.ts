import nodemailer from 'nodemailer';
import { ENV } from '../config/env';

export interface ContributionEmailData {
  type: string;
  university: string;
  institute: string;
  year?: string;
  officialUrl?: string;
  submitterEmail?: string;
  notes?: string;
  fileName?: string;
  fileSize?: number;
  fileBase64?: string;
}

export function getMailTransporter() {
  const user = ENV.SMTP_USER || ENV.TARGET_ADMIN_EMAIL;
  const pass = ENV.SMTP_PASS;
  if (!pass) {
    return null;
  }
  return nodemailer.createTransport({
    host: ENV.SMTP_HOST,
    port: ENV.SMTP_PORT,
    secure: ENV.SMTP_PORT === 465,
    auth: {
      user,
      pass,
    },
  });
}

export function generateContributionMailHtml(data: ContributionEmailData): string {
  const submissionType =
    data.type === 'guide'
      ? 'Enstitü Yazım Kılavuzu (PDF)'
      : 'Resmi Tez Şablonu (.docx)';

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
      <div style="padding-bottom: 16px; border-bottom: 2px solid #2563eb; margin-bottom: 20px;">
        <h2 style="color: #1e293b; margin: 0 0 6px 0; font-size: 20px;">🎓 Yeni Akademik Öneri Bildirimi</h2>
        <p style="color: #64748b; margin: 0; font-size: 13px;">Formatiq platformu üzerinden yeni bir tez şablonu/kılavuzu gönderildi.</p>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tbody>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px; width: 140px;">Öneri Türü:</td>
            <td style="padding: 10px 0; color: #1e293b; font-size: 14px; font-weight: 700;">${submissionType}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px;">Üniversite:</td>
            <td style="padding: 10px 0; color: #1e293b; font-size: 14px; font-weight: 700;">${data.university}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px;">Enstitü:</td>
            <td style="padding: 10px 0; color: #1e293b; font-size: 14px;">${data.institute}</td>
          </tr>
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px;">Akademik Yıl:</td>
            <td style="padding: 10px 0; color: #1e293b; font-size: 14px;">${data.year || 'Belirtilmedi'}</td>
          </tr>
          ${
            data.officialUrl
              ? `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px;">Resmi Web Sitesi:</td>
            <td style="padding: 10px 0; font-size: 14px;"><a href="${data.officialUrl}" style="color: #2563eb; text-decoration: underline;" target="_blank">${data.officialUrl}</a></td>
          </tr>
          `
              : ''
          }
          ${
            data.submitterEmail
              ? `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px;">Gönderen E-posta:</td>
            <td style="padding: 10px 0; color: #1e293b; font-size: 14px;">${data.submitterEmail}</td>
          </tr>
          `
              : ''
          }
          ${
            data.notes
              ? `
          <tr style="border-bottom: 1px solid #f1f5f9;">
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px; vertical-align: top;">Kullanıcı Notu:</td>
            <td style="padding: 10px 0; color: #334155; font-size: 13px; line-height: 1.5;">${data.notes}</td>
          </tr>
          `
              : ''
          }
          ${
            data.fileName
              ? `
          <tr>
            <td style="padding: 10px 0; color: #64748b; font-weight: 600; font-size: 13px;">Ekli Belge:</td>
            <td style="padding: 10px 0; color: #2563eb; font-weight: bold; font-size: 13px;">📎 ${data.fileName} ${
                  data.fileSize ? `(${(data.fileSize / 1024).toFixed(1)} KB)` : ''
                }</td>
          </tr>
          `
              : ''
          }
        </tbody>
      </table>

      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; font-size: 12px; color: #64748b;">
        ℹ️ Bu e-posta Formatiq sisteminden <strong>${ENV.TARGET_ADMIN_EMAIL}</strong> adresine otomatik olarak iletilmiştir.
      </div>
    </div>
  `;
}

export async function sendContributionEmail(data: ContributionEmailData): Promise<{ emailSent: boolean; emailError: string | null }> {
  const transporter = getMailTransporter();
  let emailSent = false;
  let emailError: string | null = null;

  if (transporter) {
    try {
      const attachments =
        data.fileName && data.fileBase64
          ? [
              {
                filename: data.fileName,
                content: Buffer.from(data.fileBase64, 'base64'),
              },
            ]
          : [];

      const submissionType =
        data.type === 'guide'
          ? 'Enstitü Yazım Kılavuzu (PDF)'
          : 'Resmi Tez Şablonu (.docx)';

      await transporter.sendMail({
        from: `"Formatiq Bildirim" <${ENV.SMTP_USER || ENV.TARGET_ADMIN_EMAIL}>`,
        to: ENV.TARGET_ADMIN_EMAIL,
        subject: `🎓 [Formatiq] Yeni ${submissionType} Önerisi: ${data.university} - ${data.institute}`,
        html: generateContributionMailHtml(data),
        attachments,
      });
      emailSent = true;
      console.log(`[Formatiq Contribution] E-posta başarıyla ${ENV.TARGET_ADMIN_EMAIL} adresine gönderildi!`);
    } catch (err: any) {
      emailError = err?.message || String(err);
      console.error('[Formatiq Contribution] E-posta gönderim hatası:', emailError);
    }
  } else {
    console.log(
      `[Formatiq Contribution] SMTP_PASS henüz tanımlanmadığı için e-posta gönderimi simüle edildi. Hedef: ${ENV.TARGET_ADMIN_EMAIL}`
    );
  }

  return { emailSent, emailError };
}
