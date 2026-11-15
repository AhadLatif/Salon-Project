import type {
  IEmailService,
  SendStaffInvitationEmailParams,
} from '../../../application/ports/email-service.port.js';

/**
 * Fallback email service for local development and test environments.
 * Logs OTP codes and invitation links to the console instead of making network calls to Brevo.
 */
export class ConsoleEmailService implements IEmailService {
  async sendOtp(toEmail: string, otp: string): Promise<void> {
    console.info(`[EmailService:Console] OTP sent to ${toEmail} -> [${otp}]`);
  }

  async sendStaffInvitation(params: SendStaffInvitationEmailParams): Promise<void> {
    console.info(
      `[EmailService:Console] Staff invitation sent to ${params.toEmail} for "${params.businessName}" (${params.roleName}) -> [${params.inviteUrl}]`,
    );
  }
}
