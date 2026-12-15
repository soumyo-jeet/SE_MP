import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AuthApi } from './api';
import { LoginResponse, Role } from './models';
import { ToastService } from './toast.service';

export interface Session {
  token: string;
  userId: number;
  role: Role;
  /** Taken from the JWT `sub` claim. */
  email: string;
  username: string;
}

const STORAGE_KEY = 'helpdesk.session';
const MAX_TIMER = 2_147_483_647; // setTimeout's upper bound

interface JwtClaims {
  sub?: string;
  exp?: number;
}

function decodeClaims(token: string): JwtClaims | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    const claims: unknown = JSON.parse(json);
    return typeof claims === 'object' && claims !== null ? (claims as JwtClaims) : null;
  } catch {
    return null;
  }
}

function expiryOf(token: string): number | null {
  const exp = decodeClaims(token)?.exp;
  return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : null;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private timer: ReturnType<typeof setTimeout> | null = null;

  readonly session = signal<Session | null>(this.restore());
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly role = computed(() => this.session()?.role ?? null);
  readonly email = computed(() => this.session()?.email ?? '');
  readonly userId = computed(() => this.session()?.userId ?? null);
  readonly name = computed(() => this.session()?.username ?? null);

  /** A friendly short name derived from the email address. */
  readonly displayName = computed(() => {
    const local = this.email().split('@')[0] ?? '';
    const words = local.split(/[._-]+/).filter(Boolean);
    return this.name() || words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'there';
  });

  constructor() {
    const current = this.session();
    if (current) this.scheduleExpiry(current.token);
  }

  get token(): string | null {
    return this.session()?.token ?? null;
  }

  login(email: string, password: string) {
    return this.api.login(email, password).pipe(tap((response) => this.start(response, email)));
  }

  logout(redirect = true): void {
    this.stop();
    if (redirect) void this.router.navigate(['/login']);
  }

  /** Called by the HTTP interceptor when the server rejects the token. */
  expire(): void {
    if (!this.session()) return;
    this.stop();
    this.toasts.info('Your session ended. Sign in again to continue.');
    void this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
  }

  homeFor(role: Role | null = this.role()): string {
    switch (role) {
      case 'ADMIN':
        return '/admin';
      case 'STAFF':
        return '/staff';
      case 'USER':
        return '/user';
      default:
        return '/login';
    }
  }

  private start(response: LoginResponse, typedEmail: string): void {
    const email = decodeClaims(response.token)?.sub ?? typedEmail;
    const session: Session = { token: response.token, userId: response.userId, role: response.role, email, username: response.username };
    this.session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      /* storage unavailable: session lasts until reload */
    }
    this.scheduleExpiry(session.token);
  }

  private stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data: unknown = JSON.parse(raw);
      if (typeof data !== 'object' || data === null) return null;
      const s = data as Partial<Session>;
      const valid =
        typeof s.token === 'string' &&
        typeof s.userId === 'number' &&
        (s.role === 'USER' || s.role === 'STAFF' || s.role === 'ADMIN');
      const expiry = valid ? expiryOf(s.token as string) : null;
      if (!valid || expiry === null || expiry <= Date.now()) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return {
        token: s.token as string,
        userId: s.userId as number,
        role: s.role as Role,
        email: typeof s.email === 'string' ? s.email : (decodeClaims(s.token as string)?.sub ?? ''),
        username: s.username as string
      };
    } catch {
      return null;
    }
  }

  private scheduleExpiry(token: string): void {
    if (this.timer !== null) clearTimeout(this.timer);
    const expiry = expiryOf(token);
    if (expiry === null) return;
    const delay = Math.min(Math.max(0, expiry - Date.now()), MAX_TIMER);
    this.timer = setTimeout(() => {
      if (expiry - Date.now() > 1000) this.scheduleExpiry(token);
      else this.expire();
    }, delay);
  }
}
