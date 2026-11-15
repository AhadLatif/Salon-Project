import { ExternalServiceError } from '@salon/shared';
import type {
  IEmailService,
  SendStaffInvitationEmailParams,
} from '../../../application/ports/email-service.port.js';
import { renderOtpEmailHtml, renderOtpEmailText } from './templates/otp-email.template.js';
import {
  renderStaffInvitationEmailHtml,
  renderStaffInvitationEmailText,
} from './templates/staff-invitation-email.template.js';

export interface BrevoEmailServiceConfig {
  apiKey: string;
  senderEmail: string;
  senderName?: string;
  timeoutMs?: number;
  environment?: 'development' | 'production' | 'test';
}

/**
 * Brevo (formerly Sendinblue) Transactional Email Adapter.
 * Satisfies the IEmailService domain port using Brevo's v3 SMTP REST API.
 */
export class BrevoEmailService implements IEmailService {
  private readonly apiKey: string;
  private readonly senderEmail: string;
  private readonly senderName: string;
  private readonly timeoutMs: number;
  private readonly environment: 'development' | 'production' | 'test';

  constructor(
    apiKeyOrConfig: string | BrevoEmailServiceConfig,
    senderEmail?: string,
    senderName = 'Salon Platform',
  ) {
    if (typeof apiKeyOrConfig === 'string') {
      this.apiKey = apiKeyOrConfig;
      this.senderEmail = senderEmail ?? '';
      this.senderName = senderName;
      this.timeoutMs = 10000;
      this.environment = 'production';
    } else {
      this.apiKey = apiKeyOrConfig.apiKey;
      this.senderEmail = apiKeyOrConfig.senderEmail;
      this.senderName = apiKeyOrConfig.senderName ?? 'Salon Platform';
      this.timeoutMs = apiKeyOrConfig.timeoutMs ?? 10000;
      this.environment = apiKeyOrConfig.environment ?? 'production';
    }

    if (!this.apiKey) {
      throw new ExternalServiceError('Brevo API key is required but was not provided.');
    }
    if (!this.senderEmail) {
      throw new ExternalServiceError('Brevo sender email is required but was not provided.');
    }

    if (this.apiKey.startsWith('xsmtpsib-') && this.environment === 'development') {
      console.warn(
        "[EmailService:Brevo] ⚠️ Provided BREVO_API_KEY starts with 'xsmtpsib-', which is an SMTP relay password, not a v3 REST API key (starts with 'xkeysib-'). In development mode, OTP codes will fall back to console logging.",
      );
    }
  }

  async sendOtp(toEmail: string, otp: string): Promise<void> {
    // If an SMTP password was mistakenly supplied instead of a REST API key in development,
    // gracefully log the OTP to the console instead of failing the request.
    if (this.apiKey.startsWith('xsmtpsib-') && this.environment === 'development') {
      console.warn(
        `[EmailService:Brevo] Key is an SMTP key ('xsmtpsib-'). Using ConsoleEmailService fallback:`,
      );
      console.info(`[EmailService:Console] OTP sent to ${toEmail} -> [${otp}]`);
      return;
    }

    const templateParams = {
      otp,
      senderName: this.senderName,
      expiryMinutes: 10,
    };

    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.apiKey,
        },
        body: JSON.stringify({
          sender: {
            name: this.senderName,
            email: this.senderEmail,
          },
          to: [
            {
              email: toEmail,
            },
          ],
          subject: `${otp} is your verification code`,
          htmlContent: renderOtpEmailHtml(templateParams),
          textContent: renderOtpEmailText(templateParams),
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error response');
        if (this.environment === 'development') {
          console.warn(
            `[EmailService:Brevo] Brevo dispatch failed with status ${response.status}: ${errorText}. Falling back to console in development mode:`,
          );
          console.info(`[EmailService:Console] OTP sent to ${toEmail} -> [${otp}]`);
          return;
        }
        throw new ExternalServiceError(
          'Email delivery service failed to dispatch verification message.',
          { status: response.status, response: errorText },
        );
      }
    } catch (error) {
      if (this.environment === 'development') {
        console.warn(
          `[EmailService:Brevo] Dispatch encountered error (${(error as Error).message}). Falling back to console in development mode:`,
        );
        console.info(`[EmailService:Console] OTP sent to ${toEmail} -> [${otp}]`);
        return;
      }
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      throw new ExternalServiceError('Failed to send verification email via Brevo', error);
    }
  }

  async sendStaffInvitation(params: SendStaffInvitationEmailParams): Promise<void> {
    if (this.apiKey.startsWith('xsmtpsib-') && this.environment === 'development') {
      console.warn(
        `[EmailService:Brevo] Key is an SMTP key ('xsmtpsib-'). Using ConsoleEmailService fallback:`,
      );
      console.info(
        `[EmailService:Console] Staff invitation sent to ${params.toEmail} for "${params.businessName}" (${params.roleName}) -> [${params.inviteUrl}]`,
      );
      return;
    }

    const templateParams = {
      inviteeName: params.inviteeName,
      businessName: params.businessName,
      roleName: params.roleName,
      inviteUrl: params.inviteUrl,
      senderName: this.senderName,
      ...(params.expiresInDays !== undefined ? { expiresInDays: params.expiresInDays } : {}),
    };

    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.apiKey,
        },
        body: JSON.stringify({
          sender: {
            name: this.senderName,
            email: this.senderEmail,
          },
          to: [
            {
              email: params.toEmail,
              name: params.inviteeName,
            },
          ],
          subject: `You're invited to join ${params.businessName}`,
          htmlContent: renderStaffInvitationEmailHtml(templateParams),
          textContent: renderStaffInvitationEmailText(templateParams),
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error response');
        if (this.environment === 'development') {
          console.warn(
            `[EmailService:Brevo] Brevo dispatch failed with status ${response.status}: ${errorText}. Falling back to console in development mode:`,
          );
          console.info(
            `[EmailService:Console] Staff invitation sent to ${params.toEmail} for "${params.businessName}" (${params.roleName}) -> [${params.inviteUrl}]`,
          );
          return;
        }
        throw new ExternalServiceError(
          'Email delivery service failed to dispatch verification message.',
          { status: response.status, response: errorText },
        );
      }
    } catch (error) {
      if (this.environment === 'development') {
        console.warn(
          `[EmailService:Brevo] Dispatch encountered error (${(error as Error).message}). Falling back to console in development mode:`,
        );
        console.info(
          `[EmailService:Console] Staff invitation sent to ${params.toEmail} for "${params.businessName}" (${params.roleName}) -> [${params.inviteUrl}]`,
        );
        return;
      }
      if (error instanceof ExternalServiceError) {
        throw error;
      }
      throw new ExternalServiceError('Failed to send staff invitation email via Brevo', error);
    }
  }
}
