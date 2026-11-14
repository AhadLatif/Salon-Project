/**
 * Parameters required to render the OTP verification email.
 */
export interface OtpEmailTemplateParams {
  readonly otp: string;
  readonly senderName: string;
  readonly expiryMinutes?: number;
}

/**
 * Renders a responsive, accessible HTML email template for sending one-time verification codes.
 * Uses inline CSS and table layout compatible with major email clients (Gmail, Outlook, Apple Mail).
 */
export function renderOtpEmailHtml(params: OtpEmailTemplateParams): string {
  const { otp, senderName, expiryMinutes = 10 } = params;
  const currentYear = new Date().getFullYear();

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 480px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          <!-- Header -->
          <tr>
            <td style="padding: 32px 32px 24px; text-align: center; border-bottom: 1px solid #f1f5f9;">
              <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: #0f172a; letter-spacing: -0.025em;">
                ${senderName}
              </h1>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px;">
              <h2 style="margin: 0 0 12px; font-size: 18px; font-weight: 600; color: #0f172a;">
                Your Verification Code
              </h2>
              <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #475569;">
                Use the one-time code below to verify your identity. This code is confidential and will expire in <strong>${expiryMinutes} minutes</strong>.
              </p>

              <!-- OTP Code Display -->
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 24px;">
                <tr>
                  <td align="center" style="background-color: #f1f5f9; border-radius: 12px; border: 1px dashed #cbd5e1; padding: 18px;">
                    <span style="font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #0f172a;">
                      ${otp}
                    </span>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #64748b;">
                If you did not request this verification code, please ignore this email or contact support if you suspect unauthorized activity.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                &copy; ${currentYear} ${senderName}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Plain-text fallback for email clients that do not render HTML and to improve deliverability scores.
 */
export function renderOtpEmailText(params: OtpEmailTemplateParams): string {
  const { otp, senderName, expiryMinutes = 10 } = params;
  return `${senderName} Verification Code\n\nYour one-time verification code is: ${otp}\n\nThis code is valid for ${expiryMinutes} minutes. If you did not request this code, you can safely ignore this email.`.trim();
}
