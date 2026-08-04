import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Resend } from 'resend';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly resend: Resend | null;
  private readonly transporter: nodemailer.Transporter | null;
  private readonly from: string;
  private readonly appUrl: string;

  constructor(config: ConfigService) {
    const resendKey = config.get<string>('RESEND_API_KEY')?.trim();
    this.resend = resendKey ? new Resend(resendKey) : null;
    this.from =
      config.get<string>('RESEND_FROM')?.trim() ||
      config.get<string>('SMTP_FROM') ||
      'LicitaMais AI <noreply@licitamais.ai>';
    this.appUrl = (config.get<string>('APP_URL') ?? 'http://localhost:3001').replace(
      /\/$/,
      '',
    );

    const smtpHost = config.get<string>('SMTP_HOST');
    if (!this.resend && smtpHost) {
      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: config.get<number>('SMTP_PORT') ?? 1025,
        secure: false,
      });
    } else {
      this.transporter = null;
    }
  }

  get enabled(): boolean {
    return this.resend !== null || this.transporter !== null;
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const link = `${this.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
    await this.send(
      email,
      'Confirme seu e-mail — LicitaMais AI',
      this.layout(
        'Confirme seu e-mail',
        `<p>Olá,</p><p>Confirme seu e-mail clicando no botão abaixo. O link expira em 24 horas.</p>${this.button(link, 'Confirmar e-mail')}`,
      ),
      `Olá,\n\nConfirme seu e-mail acessando:\n${link}\n\nO link expira em 24 horas.`,
    );
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const link = `${this.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.send(
      email,
      'Redefinição de senha — LicitaMais AI',
      this.layout(
        'Redefinir senha',
        `<p>Olá,</p><p>Para redefinir sua senha, clique no botão abaixo. O link expira em 1 hora.</p>${this.button(link, 'Redefinir senha')}<p style="color:#888;font-size:13px;margin-top:16px">Se você não solicitou, ignore este e-mail.</p>`,
      ),
      `Olá,\n\nPara redefinir sua senha, acesse:\n${link}\n\nO link expira em 1 hora. Se não solicitou, ignore este e-mail.`,
    );
  }

  private async send(
    to: string,
    subject: string,
    html: string,
    text: string,
  ): Promise<void> {
    if (this.resend) {
      try {
        const { error } = await this.resend.emails.send({
          from: this.from,
          to,
          subject,
          html,
          text,
        });
        if (error) {
          this.logger.error(`Resend error for ${to}: ${JSON.stringify(error)}`);
        } else {
          this.logger.log(`Email sent via Resend: "${subject}" -> ${to}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.error(`Resend send failed for ${to}: ${msg}`);
      }
      return;
    }

    if (this.transporter) {
      try {
        await this.transporter.sendMail({ from: this.from, to, subject, text, html });
        this.logger.log(`E-mail enviado (SMTP) para ${to}: ${subject}`);
      } catch (e) {
        this.logger.warn(`Falha SMTP para ${to}: ${(e as Error).message}`);
        if (process.env.NODE_ENV === 'development') {
          this.logger.debug(text);
        }
      }
      return;
    }

    this.logger.warn(`Email skipped (RESEND_API_KEY/SMTP not set): "${subject}" -> ${to}`);
    if (process.env.NODE_ENV === 'development') {
      this.logger.debug(text);
    }
  }

  private layout(title: string, body: string): string {
    return `
      <div style="font-family:Georgia,serif;background:#f4f6f8;padding:32px;color:#1a1a1a">
        <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden">
          <div style="background:#0f172a;padding:20px 28px">
            <span style="color:#f8fafc;font-weight:800;font-size:20px;letter-spacing:-0.5px">LicitaMais AI</span>
          </div>
          <div style="padding:28px">
            <h1 style="font-size:22px;margin:0 0 12px">${title}</h1>
            ${body}
          </div>
          <div style="padding:16px 28px;border-top:1px solid #eee;color:#888;font-size:12px">
            LicitaMais AI — inteligência para licitações públicas.
          </div>
        </div>
      </div>
    `;
  }

  private button(href: string, label: string): string {
    return `<a href="${href}" style="display:inline-block;margin-top:8px;background:#0f172a;color:#f8fafc;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700">${label}</a>`;
  }
}
