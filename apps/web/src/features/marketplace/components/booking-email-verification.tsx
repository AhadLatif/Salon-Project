import { Button } from '@salon/ui';
import { useId, useState } from 'react';
import { requestOtpRequest, verifyOtpRequest } from '@/features/auth/api';

export function BookingEmailVerification({
  email,
  onVerified,
}: {
  email: string;
  onVerified: () => void;
}) {
  const codeId = useId();
  const [code, setCode] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function verify() {
    setError('');
    setPending(true);
    try {
      const result = await verifyOtpRequest(email, code);
      if (result.emailVerified) onVerified();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not verify the code.');
    } finally {
      setPending(false);
    }
  }

  async function sendCode() {
    setError('');
    setPending(true);
    try {
      await requestOtpRequest(email);
      setSent(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not send a code.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending && /^\d{6}$/.test(code)) void verify();
      }}
    >
      <p>Verify {email} to continue. Your booking details will stay here.</p>
      <label className="block text-sm font-medium" htmlFor={codeId}>
        Verification code
      </label>
      <input
        id={codeId}
        className="w-full rounded-input border border-border bg-surface p-3"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        aria-describedby={error ? `${codeId}-error` : undefined}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
      />
      {error && (
        <p id={`${codeId}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {sent && (
        <p role="status" className="text-sm">
          A verification code was sent to your email.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !/^\d{6}$/.test(code)}>
          Verify email
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={() => void sendCode()}>
          Send a new code
        </Button>
      </div>
    </form>
  );
}
