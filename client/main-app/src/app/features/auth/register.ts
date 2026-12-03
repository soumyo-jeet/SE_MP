import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthApi } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { errorMessage, fieldErrors } from '../../core/errors';
import { BrandMark } from '../../shared/brand-mark';
import { Icon } from '../../shared/icon';

type Step = 'details' | 'verify';

const OTP_LIFETIME_S = 10 * 60;
const OTP_KEY = 'helpdesk.otp';

function matchValidator(group: AbstractControl): { mismatch: true } | null {
  return group.get('password')?.value === group.get('confirm')?.value ? null : { mismatch: true };
}

/** Email-verified sign-up, shared by regular accounts (/signup) and administrators (/admin/register). */
@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, Icon, BrandMark],
  template: `
    <div class="auth" style="grid-template-columns: minmax(0, 1fr)">
      <main class="auth-main" style="min-height: 100dvh">
        <div class="auth-card">
          <a class="brand" style="color: var(--ink); padding: 0 0 28px" routerLink="/login"><app-brand-mark /> Helpdesk</a>

          <div class="steps" aria-hidden="true"><span class="on"></span><span [class.on]="step() === 'verify'"></span></div>

          @if (step() === 'details') {
            <h1>{{ isAdmin ? 'Register an administrator' : 'Create your account' }}</h1>
            <p class="lede">
              {{ isAdmin ? 'Administrators manage tickets, staff and assignments.' : 'Raise tickets and follow their progress.' }}
              We’ll email a code to confirm your address.
            </p>

            @if (error()) {
              <div class="banner banner-error" role="alert" style="margin-bottom: 18px"><app-icon name="alert" /><span class="grow">{{ error() }}</span></div>
            }

            <form [formGroup]="form" (ngSubmit)="sendCode()" novalidate>
              <div class="field">
                <label class="label" for="username">Username <span class="optional">5 to 10 characters</span></label>
                <input id="username" class="input" formControlName="username" autocomplete="username" maxlength="10" [class.invalid]="show('username')" />
                @if (show('username')) {
                  <span class="error-text">{{ form.controls.username.errors?.['server'] ?? 'Use between 5 and 10 characters.' }}</span>
                }
              </div>
              <div class="field">
                <label class="label" for="email">Email address</label>
                <input id="email" class="input" type="email" formControlName="email" autocomplete="email" placeholder="you@company.com" [class.invalid]="show('email')" />
                @if (show('email')) {
                  <span class="error-text">{{ form.controls.email.errors?.['server'] ?? 'Enter a valid email address.' }}</span>
                }
              </div>
              <div class="field">
                <label class="label" for="password">Password <span class="optional">8 characters or more</span></label>
                <div class="input-wrap">
                  <input id="password" class="input" [type]="reveal() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" [class.invalid]="show('password')" />
                  <button type="button" class="btn btn-ghost btn-icon btn-sm adorn" (click)="reveal.set(!reveal())" [attr.aria-label]="reveal() ? 'Hide password' : 'Show password'">
                    <app-icon [name]="reveal() ? 'eyeOff' : 'eye'" [size]="18" />
                  </button>
                </div>
                <div class="strength" [attr.data-s]="strength()" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
                @if (show('password')) {
                  <span class="error-text">{{ form.controls.password.errors?.['server'] ?? 'Use at least 8 characters.' }}</span>
                }
              </div>
              <div class="field">
                <label class="label" for="confirm">Confirm password</label>
                <input id="confirm" class="input" [type]="reveal() ? 'text' : 'password'" formControlName="confirm" autocomplete="new-password" [class.invalid]="mismatch()" />
                @if (mismatch()) {
                  <span class="error-text">Passwords don’t match.</span>
                }
              </div>
              <button class="btn btn-primary btn-block" style="margin-top: 24px; min-height: 44px" type="submit" [disabled]="busy()">
                @if (busy()) { <span class="spinner"></span> Sending code } @else { Email me a code }
              </button>
            </form>
          } @else {
            <h1>Check your inbox</h1>
            <p class="lede">We sent a six-character code to <strong>{{ form.controls.email.value }}</strong>. It’s case-sensitive.</p>

            @if (info()) {
              <div class="banner banner-info" role="status" style="margin-bottom: 18px"><app-icon name="info" /><span class="grow">{{ info() }}</span></div>
            }
            @if (error()) {
              <div class="banner banner-error" role="alert" style="margin-bottom: 18px"><app-icon name="alert" /><span class="grow">{{ error() }}</span></div>
            }

            <form [formGroup]="codeForm" (ngSubmit)="verify()" novalidate>
              <div class="field">
                <label class="label" for="code">Verification code</label>
                <input id="code" class="input code-input" formControlName="code" maxlength="6" autocomplete="one-time-code" autocapitalize="off" spellcheck="false" inputmode="text" />
              </div>
              <button class="btn btn-primary btn-block" style="margin-top: 24px; min-height: 44px" type="submit" [disabled]="busy() || codeForm.invalid">
                @if (busy()) { <span class="spinner"></span> Verifying } @else { Verify and create account }
              </button>
            </form>

            <p class="auth-foot">
              @if (secondsLeft() > 0) {
                Code expires in <strong>{{ clock() }}</strong>. You can ask for another once it expires.
              } @else {
                Code expired. <button type="button" class="link-btn" (click)="resend()" [disabled]="busy()">Send a new code</button>
              }
            </p>
            <p class="auth-foot" style="margin-top: 6px"><button type="button" class="link-btn" (click)="backToDetails()">Use a different email or edit details</button></p>
          }

          <p class="auth-foot">Already registered? <a routerLink="/login">Sign in</a></p>
        </div>
      </main>
    </div>
  `,
})
export class Register {
  private readonly api = inject(AuthApi);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly isAdmin = inject(ActivatedRoute).snapshot.data['admin'] === true;

  protected readonly form = new FormGroup(
    {
      username: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(5), Validators.maxLength(10)] }),
      email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
      password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
      confirm: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: matchValidator },
  );
  protected readonly codeForm = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^[A-Za-z0-9]{6}$/)] }),
  });

  protected readonly step = signal<Step>('details');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly info = signal('');
  protected readonly reveal = signal(false);
  protected readonly secondsLeft = signal(0);
  private readonly password = signal('');
  private timer: ReturnType<typeof setInterval> | null = null;

  protected readonly clock = computed(() => {
    const s = this.secondsLeft();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  protected readonly strength = computed(() => {
    const p = this.password();
    if (!p) return 0;
    const score = [p.length >= 8, /[A-Z]/.test(p) && /[a-z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p) || p.length >= 14].filter(Boolean).length;
    return Math.max(1, score);
  });

  constructor() {
    this.form.controls.password.valueChanges.subscribe((v) => this.password.set(v));
    this.destroyRef.onDestroy(() => this.stopTimer());
  }

  protected show(name: 'username' | 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected mismatch(): boolean {
    return this.form.hasError('mismatch') && this.form.controls.confirm.dirty;
  }

  protected sendCode(): void {
    this.form.markAllAsTouched();
    this.form.controls.confirm.markAsDirty();
    if (this.form.invalid || this.busy()) return;
    this.requestCode(false);
  }

  protected resend(): void {
    this.requestCode(true);
  }

  protected backToDetails(): void {
    this.stopTimer();
    this.error.set('');
    this.info.set('');
    this.codeForm.reset();
    this.step.set('details');
  }

  protected verify(): void {
    this.codeForm.markAllAsTouched();
    if (this.codeForm.invalid || this.busy()) return;
    const email = this.form.controls.email.value.trim();
    this.busy.set(true);
    this.error.set('');
    this.api.verifyOtp(email, this.codeForm.controls.code.value).subscribe({
      next: (ok) => {
        if (ok) {
          this.createAccount();
        } else {
          this.busy.set(false);
          this.error.set('That code doesn’t match. Check the email and mind the capital letters.');
        }
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  private requestCode(isResend: boolean): void {
    const email = this.form.controls.email.value.trim();
    this.busy.set(true);
    this.error.set('');
    this.info.set('');
    this.api.sendOtp(email).subscribe({
      next: () => {
        this.busy.set(false);
        this.remember(email);
        this.startTimer(OTP_LIFETIME_S);
        this.step.set('verify');
        if (isResend) this.info.set('A new code is on its way.');
      },
      error: (err: unknown) => {
        this.busy.set(false);
        const message = errorMessage(err);
        if (message.toLowerCase().includes('already sent')) {
          // A code is still valid for this address: carry on to the code step.
          this.startTimer(this.remainingFor(email));
          this.step.set('verify');
          this.info.set('A code was already sent to this address in the last 10 minutes. Enter it below.');
        } else {
          this.error.set(message);
        }
      },
    });
  }

  private createAccount(): void {
    const { username, email, password } = this.form.getRawValue();
    const body = { username: username.trim(), email: email.trim(), password };
    const request = this.isAdmin ? this.api.adminSignup(body) : this.api.signup(body);
    request.subscribe({
      next: () => this.finish(body.email),
      error: (err: unknown) => {
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        const fields = fieldErrors(err);
        if (status >= 500 && !errorMessage(err).toLowerCase().includes('already exists')) {
          // The server sometimes creates the account and then fails while building its response.
          // If these credentials now sign in, the account exists.
          this.auth.login(body.email, body.password).subscribe({
            next: (session) => void this.router.navigateByUrl(this.auth.homeFor(session.role)),
            error: () => this.fail(err, fields),
          });
          return;
        }
        this.fail(err, fields);
      },
    });
  }

  private fail(err: unknown, fields: Record<string, string>): void {
    this.busy.set(false);
    this.stopTimer();
    this.codeForm.reset();
    this.step.set('details');
    for (const [name, message] of Object.entries(fields)) this.form.get(name)?.setErrors({ server: message });
    this.error.set(errorMessage(err));
  }

  private finish(email: string): void {
    this.stopTimer();
    this.forget();
    void this.router.navigate(['/login'], { queryParams: { registered: '1', email } });
  }

  private startTimer(seconds: number): void {
    this.stopTimer();
    this.secondsLeft.set(Math.max(0, seconds));
    this.timer = setInterval(() => {
      this.secondsLeft.update((s) => Math.max(0, s - 1));
      if (this.secondsLeft() === 0) this.stopTimer();
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private remember(email: string): void {
    try {
      localStorage.setItem(OTP_KEY, JSON.stringify({ email, at: Date.now() }));
    } catch {
      /* ignore */
    }
  }

  private forget(): void {
    try {
      localStorage.removeItem(OTP_KEY);
    } catch {
      /* ignore */
    }
  }

  private remainingFor(email: string): number {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(OTP_KEY) ?? 'null');
      if (typeof saved === 'object' && saved !== null) {
        const s = saved as { email?: string; at?: number };
        if (s.email === email && typeof s.at === 'number') {
          return Math.max(0, OTP_LIFETIME_S - Math.floor((Date.now() - s.at) / 1000));
        }
      }
    } catch {
      /* ignore */
    }
    return OTP_LIFETIME_S;
  }
}
