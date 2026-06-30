import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly from: string;
  private readonly appUrl: string;

  constructor(config: ConfigService) {
    this.from = config.get<string>('SMTP_FROM') ?? 'noreply@licitamais.ai';
    this.appUrl = config.get<string>('APP_URL') ?? 'http://localhost:3001';
    this.transporter = nodemailer.createTransport({
      host: config.get<string>('SMTP_HOST') ?? 'localhost',
      port: config.get<number>('SMTP_PORT') ?? 1025,
      secure: false,
    });
  }

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const link = `${this.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
    await this.send(
      email,
      'Confirme seu e-mail — LicitaMais AI',
      `Olá,\n\nConfirme seu e-mail acessando:\n${link}\n\nO link expira em 24 horas.`,
    );
  }

  async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    const link = `${this.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.send(
      email,
      'Redefinição de senha — LicitaMais AI',
      `Olá,\n\nPara redefinir sua senha, acesse:\n${link}\n\nO link expira em 1 hora. Se não solicitou, ignore este e-mail.`,
    );
  }

  private async send(to: string, subject: string, text: string): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.from, to, subject, text });
      this.logger.log(`E-mail enviado para ${to}: ${subject}`);
    } catch (e) {
      this.logger.warn(`Falha ao enviar e-mail para ${to}: ${(e as Error).message}`);
      if (process.env.NODE_ENV === 'development') {
        this.logger.debug(text);
      }
    }
  }
}
