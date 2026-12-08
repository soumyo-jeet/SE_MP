import { Component, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errorMessage, fieldErrors } from '../../core/errors';
import { BrandMark } from '../../shared/brand-mark';
import { PriorityBadge, StatusBadge } from '../../shared/badges';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Icon, BrandMark, StatusBadge, PriorityBadge],
  template: `
    <div class="auth">
      <aside class="auth-aside">
        <a class="brand" routerLink="/login"><app-brand-mark /> Helpdesk</a>
        <div>
          <h2>Report it. Track it. Get it fixed.</h2>
          <p class="lede">Raise a ticket, watch it move through the queue, and get an email the moment its status changes.</p>
        </div>
        <div class="queue-art" aria-hidden="true">
          <div class="qa-row pri-high">
            <span class="spine"></span>
            <div><div class="t">VPN drops every few minutes</div><div class="m">#1042 · Network connectivity</div></div>
            <div class="stack" style="gap: 8px; align-items: flex-end">
              <app-status value="IN_PROGRESS" /><app-priority value="HIGH" />
            </div>
          </div>
          <div class="qa-row pri-critical">
            <span class="spine"></span>
            <div><div class="t">Payroll database not responding</div><div class="m">#1043 · Server or database</div></div>
            <div class="stack" style="gap: 8px; align-items: flex-end">
              <app-status value="ASSIGNED" /><app-priority value="CRITICAL" />
            </div>
          </div>
          <div class="qa-row pri-low">
            <span class="spine"></span>
            <div><div class="t">Second monitor for new hire</div><div class="m">#1039 · Hardware request</div></div>
            <div class="stack" style="gap: 8px; align-items: flex-end">
              <app-status value="RESOLVED" /><app-priority value="LOW" />
            </div>
          </div>
        </div>
      </aside>

      <main class="auth-main">
        <div class="auth-card">
          <a class="brand auth-mobile-brand" routerLink="/login"><app-brand-mark /> Helpdesk</a>
          <h1>Sign in</h1>
          <p class="lede">Use the email address and password for your help desk account.</p>

          @if (notice()) {
            <div class="banner banner-success" role="status" style="margin-bottom: 18px"><app-icon name="checkCircle" /><span class="grow">{{ notice() }}</span></div>
          }
          @if (error()) {
            <div class="banner banner-error" role="alert" style="margin-bottom: 18px"><app-icon name="alert" /><span class="grow">{{ error() }}</span></div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="field">
              <label class="label" for="email">Email address</label>
              <input id="email" class="input" type="email" autocomplete="email" formControlName="email" placeholder="you@company.com" [class.invalid]="show('email')" />
              @if (show('email')) {
                <span class="error-text">{{ form.controls.email.errors?.['server'] ?? 'Enter a valid email address.' }}</span>
              }
            </div>
            <div class="field">
              <label class="label" for="password">Password</label>
              <div class="input-wrap">
                <input id="password" class="input" [type]="reveal() ? 'text' : 'password'" autocomplete="current-password" formControlName="password" [class.invalid]="show('password')" />
                <button type="button" class="btn btn-ghost btn-icon btn-sm adorn" (click)="reveal.set(!reveal())" [attr.aria-label]="reveal() ? 'Hide password' : 'Show password'">
                  <app-icon [name]="reveal() ? 'eyeOff' : 'eye'" [size]="18" />
                </button>
              </div>
              @if (show('password')) {
                <span class="error-text">{{ form.controls.password.errors?.['server'] ?? 'Enter your password.' }}</span>
              }
            </div>
            <button class="btn btn-primary btn-block" style="margin-top: 24px; min-height: 44px" type="submit" [disabled]="submitting()">
              @if (submitting()) { <span class="spinner"></span> Signing in } @else { Sign in }
            </button>
          </form>

          <p class="auth-foot">New here? <a routerLink="/signup">Create an account</a></p>
          <!-- <p class="auth-foot" style="margin-top: 8px"><a class="faint" routerLink="/admin/register">Register as an administrator</a></p> -->
        </div>
      </main>
    </div>
  `,
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = new FormGroup({
    email: new FormControl(this.route.snapshot.queryParamMap.get('email') ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly reveal = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal(
    this.route.snapshot.queryParamMap.get('registered') === '1' ? 'Account created. Sign in to continue.' : '',
  );

  protected show(name: 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;
    this.submitting.set(true);
    this.error.set('');
    this.notice.set('');
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: (response) => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const target = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : this.auth.homeFor(response.role);
        void this.router.navigateByUrl(target);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        for (const [field, message] of Object.entries(fieldErrors(err))) {
          this.form.get(field)?.setErrors({ server: message });
        }
        const status = err instanceof HttpErrorResponse ? err.status : 0;
        this.error.set(
          status === 401 || status === 404 ? 'That email and password don’t match an account. Check them and try again.' : errorMessage(err),
        );
      },
    });
  }
}
