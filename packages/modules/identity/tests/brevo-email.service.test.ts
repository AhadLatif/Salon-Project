import { ExternalServiceError } from '@salon/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BrevoEmailService } from '../src/infrastructure/services/auth/brevo-email.services.js';
import { ConsoleEmailService } from '../src/infrastructure/services/auth/console-email.service.js';
import {
  renderOtpEmailHtml,
  renderOtpEmailText,
} from '../src/infrastructure/services/auth/templates/otp-email.template.js';
import {
  renderStaffInvitationEmailHtml,
  renderStaffInvitationEmailText,
} from '../src/infrastructure/services/auth/templates/staff-invitation-email.template.js';

describe('BrevoEmailService & Email Templates', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('Template Rendering', () => {
    it('renders HTML email containing OTP, senderName and expiry', () => {
      const html = renderOtpEmailHtml({
        otp: '849201',
        senderName: 'Luxe Salon',
        expiryMinutes: 10,
      });

      expect(html).toContain('849201');
      expect(html).toContain('Luxe Salon');
      expect(html).toContain('10 minutes');
      expect(html).toContain('<!DOCTYPE html>');
    });

    it('renders plain text email fallback correctly', () => {
      const text = renderOtpEmailText({
        otp: '849201',
        senderName: 'Luxe Salon',
        expiryMinutes: 10,
      });

      expect(text).toContain('Luxe Salon Verification Code');
      expect(text).toContain('849201');
      expect(text).toContain('10 minutes');
    });

    it('renders staff invitation HTML & text templates while escaping untrusted HTML characters', () => {
      const html = renderStaffInvitationEmailHtml({
        inviteeName: 'Maya <script>alert(1)</script>',
        businessName: 'Luxe & Co "Studio"',
        roleName: "Senior 'Stylist'",
        inviteUrl: 'https://app.salon.test/auth/invite?token=abc123&src="email"',
        senderName: 'Salon Platform',
        expiresInDays: 7,
      });

      expect(html).toContain('Maya &lt;script&gt;alert(1)&lt;/script&gt;');
      expect(html).not.toContain('<script>');
      expect(html).toContain('Luxe &amp; Co &quot;Studio&quot;');
      expect(html).toContain('Senior &#39;Stylist&#39;');
      expect(html).toContain(
        'https://app.salon.test/auth/invite?token=abc123&amp;src=&quot;email&quot;',
      );
      expect(html).toContain('7 days');

      const text = renderStaffInvitationEmailText({
        inviteeName: 'Maya Lin',
        businessName: 'Luxe Studio',
        roleName: 'Staff',
        inviteUrl: 'https://app.salon.test/auth/invite?token=abc123',
        senderName: 'Salon Platform',
        expiresInDays: 7,
      });

      expect(text).toContain('Salon Platform — Team Invitation');
      expect(text).toContain('Luxe Studio has invited you to join their team (Staff).');
      expect(text).toContain('https://app.salon.test/auth/invite?token=abc123');
    });
  });

  describe('BrevoEmailService Initialization', () => {
    it('throws ExternalServiceError when apiKey is missing', () => {
      expect(() => new BrevoEmailService('', 'sender@example.com', 'Salon Platform')).toThrow(
        ExternalServiceError,
      );
    });

    it('throws ExternalServiceError when senderEmail is missing', () => {
      expect(() => new BrevoEmailService('some-key', '', 'Salon Platform')).toThrow(
        ExternalServiceError,
      );
    });

    it('initializes cleanly with config object or positional params', () => {
      const serviceA = new BrevoEmailService('api-key-1', 'sender@example.com');
      const serviceB = new BrevoEmailService({
        apiKey: 'api-key-2',
        senderEmail: 'sender@example.com',
        senderName: 'My Salon',
      });

      expect(serviceA).toBeInstanceOf(BrevoEmailService);
      expect(serviceB).toBeInstanceOf(BrevoEmailService);
    });
  });

  describe('BrevoEmailService.sendOtp', () => {
    it('sends POST request to Brevo API with valid payload and headers', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ messageId: '<msg-123@brevo>' }),
      });
      global.fetch = fetchMock;

      const service = new BrevoEmailService({
        apiKey: 'test-brevo-key',
        senderEmail: 'noreply@salon.com',
        senderName: 'Salon Platform',
      });

      await service.sendOtp('client@example.com', '123456');

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, requestInit] = fetchMock.mock.calls[0];

      expect(url).toBe('https://api.brevo.com/v3/smtp/email');
      expect(requestInit.method).toBe('POST');
      expect(requestInit.headers).toEqual({
        'Content-Type': 'application/json',
        'api-key': 'test-brevo-key',
      });

      const parsedBody = JSON.parse(requestInit.body);
      expect(parsedBody.sender).toEqual({
        name: 'Salon Platform',
        email: 'noreply@salon.com',
      });
      expect(parsedBody.to).toEqual([{ email: 'client@example.com' }]);
      expect(parsedBody.subject).toBe('123456 is your verification code');
      expect(parsedBody.htmlContent).toContain('123456');
      expect(parsedBody.textContent).toContain('123456');
    });

    it('throws ExternalServiceError when Brevo API responds with an error status', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ message: 'Invalid sender email' }),
      });
      global.fetch = fetchMock;

      const service = new BrevoEmailService({
        apiKey: 'test-brevo-key',
        senderEmail: 'unverified@salon.com',
      });

      await expect(service.sendOtp('client@example.com', '123456')).rejects.toThrow(
        ExternalServiceError,
      );
    });

    it('wraps network fetch failure in ExternalServiceError preserving cause', async () => {
      const networkError = new Error('getaddrinfo ENOTFOUND api.brevo.com');
      const fetchMock = vi.fn().mockRejectedValue(networkError);
      global.fetch = fetchMock;

      const service = new BrevoEmailService({
        apiKey: 'test-brevo-key',
        senderEmail: 'noreply@salon.com',
      });

      await expect(service.sendOtp('client@example.com', '123456')).rejects.toThrow(
        ExternalServiceError,
      );
    });
  });

  describe('BrevoEmailService.sendStaffInvitation', () => {
    it('sends POST request to Brevo API with invitation subject, HTML, and plain text', async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 201,
        json: async () => ({ messageId: '<invite-456@brevo>' }),
      });
      global.fetch = fetchMock;

      const service = new BrevoEmailService({
        apiKey: 'test-brevo-key',
        senderEmail: 'noreply@salon.com',
        senderName: 'Salon Platform',
      });

      await service.sendStaffInvitation({
        toEmail: 'maya@example.com',
        inviteeName: 'Maya Lin',
        businessName: 'Luxe Salon',
        roleName: 'Staff',
        inviteUrl: 'http://localhost:3001/auth/invite?token=deadbeef',
        expiresInDays: 7,
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, requestInit] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.brevo.com/v3/smtp/email');
      const parsedBody = JSON.parse(requestInit.body);
      expect(parsedBody.to).toEqual([{ email: 'maya@example.com', name: 'Maya Lin' }]);
      expect(parsedBody.subject).toBe("You're invited to join Luxe Salon");
      expect(parsedBody.htmlContent).toContain('http://localhost:3001/auth/invite?token=deadbeef');
      expect(parsedBody.textContent).toContain('http://localhost:3001/auth/invite?token=deadbeef');
    });
  });

  describe('ConsoleEmailService', () => {
    it('logs OTP to console without throwing', async () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
      const service = new ConsoleEmailService();

      await expect(service.sendOtp('dev@example.com', '654321')).resolves.toBeUndefined();
      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringContaining('[EmailService:Console] OTP sent to dev@example.com -> [654321]'),
      );
    });

    it('logs staff invitation URL to console without throwing', async () => {
      const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
      const service = new ConsoleEmailService();

      await expect(
        service.sendStaffInvitation({
          toEmail: 'staff@example.com',
          inviteeName: 'Sam Stylist',
          businessName: 'Glow Studio',
          roleName: 'Staff',
          inviteUrl: 'http://localhost:3001/auth/invite?token=token123',
          expiresInDays: 7,
        }),
      ).resolves.toBeUndefined();
      expect(infoSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          '[EmailService:Console] Staff invitation sent to staff@example.com for "Glow Studio" (Staff) -> [http://localhost:3001/auth/invite?token=token123]',
        ),
      );
    });
  });
});
