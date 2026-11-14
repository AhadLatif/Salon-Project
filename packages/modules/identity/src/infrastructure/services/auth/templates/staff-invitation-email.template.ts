export interface StaffInvitationEmailTemplateParams {
  readonly inviteeName: string;
  readonly businessName: string;
  readonly roleName: string;
  readonly inviteUrl: string;
  readonly senderName: string;
  readonly expiresInDays?: number | undefined;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Renders a responsive HTML email inviting a team member to join a salon workspace.
 * Escapes all user-supplied strings (`inviteeName`, `businessName`, `roleName`, `inviteUrl`)
 * to prevent HTML/attribute injection.
 */
export function renderStaffInvitationEmailHtml(params: StaffInvitationEmailTemplateParams): string {
  const { inviteeName, businessName, roleName, inviteUrl, senderName, expiresInDays = 7 } = params;
  const currentYear = new Date().getFullYear();

  const safeInvitee = escapeHtml(inviteeName);
  const safeBusiness = escapeHtml(businessName);
  const safeRole = escapeHtml(roleName);
  const safeUrl = escapeHtml(inviteUrl);
  const safeSender = escapeHtml(senderName);

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>You're invited to join ${safeBusiness}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          <tr>
            <td style="padding: 32px 32px 24px; text-align: center; border-bottom: 1px solid #f1f5f9;">
              <h1 style="margin: 0; font-size: 20px; font-weight: 700; color: #0f172a; letter-spacing: -0.025em;">
                ${safeSender}
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px;">
              <h2 style="margin: 0 0 12px; font-size: 18px; font-weight: 600; color: #0f172a;">
                Hi ${safeInvitee}, you've been invited to join ${safeBusiness}
              </h2>
              <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #475569;">
                <strong>${safeBusiness}</strong> has added you as a team member with <strong>${safeRole}</strong> access. Accept your invitation below to set up your account and view your schedule.
              </p>
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 24px;">
                <tr>
                  <td align="center">
                    <a href="${safeUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 14px 28px; border-radius: 9999px;">
                      Accept Invitation
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin: 0 0 12px; font-size: 13px; line-height: 1.5; color: #64748b;">
                This invitation link will expire in <strong>${expiresInDays} days</strong>. If the button above doesn't work, copy and paste this URL into your browser:
              </p>
              <p style="margin: 0; font-size: 12px; line-height: 1.5; word-break: break-all; color: #475569;">
                ${safeUrl}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 32px; background-color: #f8fafc; border-top: 1px solid #f1f5f9; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                &copy; ${currentYear} ${safeSender}. All rights reserved.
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

export function renderStaffInvitationEmailText(params: StaffInvitationEmailTemplateParams): string {
  const { inviteeName, businessName, roleName, inviteUrl, senderName, expiresInDays = 7 } = params;

  return [
    `${senderName} — Team Invitation`,
    '',
    `Hi ${inviteeName},`,
    '',
    `${businessName} has invited you to join their team (${roleName}).`,
    `Accept your invitation here: ${inviteUrl}`,
    '',
    `This link expires in ${expiresInDays} days. If you weren't expecting this invitation, you can safely ignore this email.`,
  ].join('\n');
}
