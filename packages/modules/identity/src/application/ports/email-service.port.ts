export interface SendStaffInvitationEmailParams {
  readonly toEmail: string;
  readonly inviteeName: string;
  readonly businessName: string;
  readonly roleName: string;
  readonly inviteUrl: string;
  readonly expiresInDays?: number;
}

/**
 * Interface for transactional email delivery.
 */
export interface IEmailService {
  /**
   * Send OTP to a user.
   *
   * @param toEmail The email address to send the OTP to.
   * @param otp The OTP to send.
   */
  sendOtp(toEmail: string, otp: string): Promise<void>;

  /**
   * Dispatches a Fresha-style team member workspace invitation email containing
   * a one-time onboarding / acceptance URL.
   */
  sendStaffInvitation(params: SendStaffInvitationEmailParams): Promise<void>;
}
