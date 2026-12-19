import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { brand } from '@trendly/brand';
import type { Env } from './env.js';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

/** Sends email through Resend. On local without a key it writes the email in the terminal instead. */
export class Mailer {
  private readonly log = new Logger('Email');
  constructor(private readonly env: Pick<Env, 'APP_ENV' | 'RESEND_API_KEY' | 'EMAIL_FROM'>) {}

  private get ready(): boolean {
    return Boolean(this.env.RESEND_API_KEY && this.env.EMAIL_FROM);
  }

  /** Stops early with a clear message when email is not set up. */
  requireReady(): void {
    if (!this.ready && this.env.APP_ENV !== 'local') {
      throw new ServiceUnavailableException('Email is not set up yet, so no code can be sent');
    }
  }

  async send({ to, subject, text }: Email): Promise<void> {
    this.requireReady();
    if (!this.ready) {
      this.log.warn(`Not sent, because Resend is not set up. To ${to}: ${subject}\n${text}`);
      return;
    }
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `${brand.name} <${this.env.EMAIL_FROM}>`, to: [to], subject, text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const reply = (await response.json().catch(() => null)) as { message?: string } | null;
      throw new Error(`Resend answered ${response.status}: ${reply?.message ?? 'no reason given'}`);
    }
  }
}
