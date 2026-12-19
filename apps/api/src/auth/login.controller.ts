import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  HttpException,
  Inject,
  Post,
  Req,
  Res,
  type CanActivate,
  type ExecutionContext,
  UseGuards,
  Injectable,
} from '@nestjs/common';
import { passwordCodeSchema, setPasswordSchema, signInSchema } from '@trendly/shared';
import { isAPIError } from 'better-auth/api';
import type { Request, Response } from 'express';
import { Mailer } from '../email.js';
import { validate } from '../validate.js';
import { LoginLimits } from './login-limits.js';
import type { Login } from './login.js';

export const LOGIN = Symbol('LOGIN');
export const LOGIN_ORIGINS = Symbol('LOGIN_ORIGINS');

/** Login uses a cookie, so refuse calls another website makes through a visitor's browser. */
@Injectable()
export class OwnSitesOnly implements CanActivate {
  constructor(@Inject(LOGIN_ORIGINS) private readonly origins: string[]) {}
  canActivate(context: ExecutionContext): boolean {
    const { origin } = context.switchToHttp().getRequest<Request>().headers;
    if (origin !== undefined && !this.origins.includes(origin)) throw new ForbiddenException('Not allowed from this website');
    return true;
  }
}

/**
 * Signing in and out (A1). The admin site reaches these through its own /auth path.
 * The browser keeps the session in a cookie that page scripts cannot read.
 */
@Controller('auth')
@UseGuards(OwnSitesOnly)
export class LoginController {
  constructor(
    @Inject(LOGIN) private readonly login: Login,
    @Inject(LoginLimits) private readonly limits: LoginLimits,
    @Inject(Mailer) private readonly mailer: Mailer,
  ) {}

  @Post('sign-in')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async signIn(@Body() input: unknown, @Req() request: Request, @Res({ passthrough: true }) reply: Response) {
    const body = validate(signInSchema, input);
    await this.limits.take('sign-in', body.email);
    const { headers, response } = await this.run(() =>
      this.login.api.signInEmail({ body, headers: headersOf(request), returnHeaders: true }),
    );
    await this.limits.clear('sign-in', body.email);
    passCookies(headers, reply);
    return { token: response.token };
  }

  /** Who is signed in here, renewing the session when it is a day old. */
  @Get('session')
  @Header('Cache-Control', 'no-store')
  async session(@Req() request: Request, @Res({ passthrough: true }) reply: Response) {
    const { headers, response } = await this.run(() =>
      this.login.api.getSession({ headers: headersOf(request), returnHeaders: true }),
    );
    passCookies(headers, reply);
    return { token: response?.session.token ?? null };
  }

  @Post('sign-out')
  @HttpCode(200)
  async signOut(@Req() request: Request, @Res({ passthrough: true }) reply: Response) {
    const { headers } = await this.run(() =>
      this.login.api.signOut({ headers: headersOf(request), returnHeaders: true }),
    );
    passCookies(headers, reply);
    return { token: null };
  }

  /** Emails a code to set or replace a password. Says the same whether or not the address is known. */
  @Post('password-code')
  @HttpCode(200)
  async passwordCode(@Body() input: unknown) {
    const body = validate(passwordCodeSchema, input);
    this.mailer.requireReady();
    await this.limits.take('code', body.email);
    await this.run(() => this.login.api.requestPasswordResetEmailOTP({ body }));
    return { token: null };
  }

  /** Saves the password and signs the person out everywhere else. */
  @Post('password')
  @HttpCode(200)
  async setPassword(@Body() input: unknown) {
    const { email, code, password } = validate(setPasswordSchema, input);
    await this.limits.take('set-password', email);
    await this.run(() => this.login.api.resetPasswordEmailOTP({ body: { email, otp: code, password } }));
    await Promise.all([this.limits.clear('sign-in', email), this.limits.clear('set-password', email)]);
    return { token: null };
  }

  /** Turns the library's error codes into words for the person signing in. */
  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      const message = isAPIError(error) ? messages[String(error.body?.code)] : undefined;
      if (message && isAPIError(error)) throw new HttpException(message, error.statusCode);
      throw error;
    }
  }
}

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'The email or password is not right',
  EMAIL_NOT_VERIFIED: 'Choose "Forgot your password?" to confirm your email address',
  INVALID_OTP: 'That code is not right. Use the newest one',
  OTP_EXPIRED: 'That code has expired. Ask for a new one',
  TOO_MANY_ATTEMPTS: 'Too many wrong codes. Ask for a new one',
  USER_NOT_FOUND: 'That code is not right. Use the newest one',
};

function headersOf(request: Request): Headers {
  const headers = new Headers();
  if (request.headers.cookie) headers.set('cookie', request.headers.cookie);
  if (request.headers['user-agent']) headers.set('user-agent', request.headers['user-agent']);
  return headers;
}

function passCookies(headers: Headers, reply: Response): void {
  for (const cookie of headers.getSetCookie()) reply.append('Set-Cookie', cookie);
}
