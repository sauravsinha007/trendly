import { minPassword, passwordCodeSchema, setPasswordSchema } from '@trendly/shared';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { auth } from '../auth';
import { Field, messageOf, NoticeLine, type Notice } from '../ui';

type Step = 'sign-in' | 'forgot' | 'set-password';

const titles: Record<Step, string> = {
  'sign-in': 'Sign in',
  forgot: 'Forgot your password?',
  'set-password': 'Check your email',
};
const intros: Partial<Record<Step, string>> = {
  'sign-in': 'Use your staff email and password.',
  forgot: 'Enter your staff email. We will send a 6-digit code to set a new password.',
};
const buttons: Record<Step, string> = {
  'sign-in': 'Sign in',
  forgot: 'Send code',
  'set-password': 'Save and sign in',
};

/**
 * Staff sign-in (A1). Nobody can register here: accounts are made with the API's
 * register call (bruno/). A forgotten password is replaced with a code sent by email.
 */
export function SignIn({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [step, setStep] = useState<Step>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);

  // The button that changed the step is gone, so move focus to the new title.
  useEffect(() => {
    if (shownStep.current !== step) title.current?.focus();
    shownStep.current = step;
  }, [step]);

  const go = (next: Step, text?: string) => {
    setStep(next);
    setCode('');
    setPassword('');
    setNotice(text ? { kind: 'done', text } : null);
  };

  async function sendCode() {
    const address = passwordCodeSchema.parse({ email }).email;
    await auth.sendPasswordCode(address);
    go('set-password', `If ${address} has an account, a code is on its way. It works for 10 minutes.`);
  }

  async function submit() {
    if (step === 'forgot') return sendCode();
    if (step === 'set-password') {
      const input = setPasswordSchema.safeParse({ email, code, password });
      if (!input.success) {
        setNotice({ kind: 'problem', text: `${input.error.issues[0]!.message}.` });
        return;
      }
      await auth.setPassword(input.data);
    }
    await auth.signIn(email, password);
    await onSignedIn();
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setNotice(null);
    try {
      await work();
    } catch (error) {
      setNotice({ kind: 'problem', text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  }

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!busy) void run(submit);
  };
  return (
    <form onSubmit={onSubmit} className="stack">
      <div className="gate-title">
        <h1 ref={title} tabIndex={-1}>
          {titles[step]}
        </h1>
        {intros[step] && <p>{intros[step]}</p>}
      </div>
      <NoticeLine notice={notice} />
      {step !== 'set-password' ? (
        <Field label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value.trim())} />
      ) : (
        <Field label="Code from the email" inputMode="numeric" autoComplete="one-time-code" required maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />
      )}
      {(step === 'sign-in' || step === 'set-password') && (
        <Field
          key={step}
          label={step === 'set-password' ? 'New password' : 'Password'}
          type="password"
          autoComplete={step === 'set-password' ? 'new-password' : 'current-password'}
          required
          maxLength={128}
          hint={step === 'set-password' ? `At least ${minPassword} characters.` : undefined}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      )}
      <button type="submit" className="primary" aria-disabled={busy}>
        {busy ? 'Please wait…' : buttons[step]}
      </button>
      <div className="links">
        {step === 'sign-in' && (
          <button type="button" className="link" onClick={() => go('forgot')}>
            Forgot your password?
          </button>
        )}
        {step === 'set-password' && (
          <button type="button" className="link" disabled={busy} onClick={() => run(sendCode)}>
            Send a new code
          </button>
        )}
        {step !== 'sign-in' && (
          <button type="button" className="link" onClick={() => go('sign-in')}>
            Back to sign in
          </button>
        )}
      </div>
    </form>
  );
}
