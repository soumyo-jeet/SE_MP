import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthApi } from '../../core/api';
import { errorMessage, fieldErrors } from '../../core/errors';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-admin-form',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  template: `
    <div class="page narrow">
      <div class="page-head">
        <div>
          <h1 class="page-title">Add an administrator</h1>
          <p class="page-sub">Administrators can see every ticket, assign work and manage staff. Only add people you trust with that access.</p>
        </div>
      </div>

      @if (error()) {
        <div class="banner banner-error" role="alert" style="margin-bottom: 18px"><app-icon name="alert" /><span class="grow">{{ error() }}</span></div>
      }

      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="card-body">
          <div class="field">
            <label class="label" for="username">Username <span class="optional">5 to 10 characters</span></label>
            <input id="username" class="input" formControlName="username" maxlength="10" autocomplete="off" [class.invalid]="show('username')" />
            @if (show('username')) { <span class="error-text">{{ form.controls.username.errors?.['server'] ?? 'Use between 5 and 10 characters.' }}</span> }
          </div>
          <div class="field">
            <label class="label" for="email">Email address</label>
            <input id="email" class="input" type="email" formControlName="email" autocomplete="off" [class.invalid]="show('email')" />
            @if (show('email')) { <span class="error-text">{{ form.controls.email.errors?.['server'] ?? 'Enter a valid email address.' }}</span> }
          </div>
          <div class="field">
            <label class="label" for="password">Password <span class="optional">8 characters or more</span></label>
            <div class="input-wrap">
              <input id="password" class="input" [type]="reveal() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" [class.invalid]="show('password')" />
              <button type="button" class="btn btn-ghost btn-icon btn-sm adorn" (click)="reveal.set(!reveal())" [attr.aria-label]="reveal() ? 'Hide password' : 'Show password'"><app-icon [name]="reveal() ? 'eyeOff' : 'eye'" [size]="16" /></button>
            </div>
            @if (show('password')) { <span class="error-text">{{ form.controls.password.errors?.['server'] ?? 'Use at least 8 characters.' }}</span> }
          </div>
        </div>
        <div class="card-head" style="border-top: 1px solid var(--line); border-bottom: 0; justify-content: flex-end">
          <a class="btn btn-ghost" routerLink="/admin">Cancel</a>
          <button class="btn btn-primary" type="submit" [disabled]="submitting()">
            @if (submitting()) { <span class="spinner"></span> Creating } @else { <app-icon name="shield" [size]="16" /> Create administrator }
          </button>
        </div>
      </form>
    </div>
  `,
})
export class AdminForm {
  private readonly api = inject(AuthApi);
  private readonly toasts = inject(ToastService);

  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(5), Validators.maxLength(10)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly reveal = signal(false);

  protected show(name: 'username' | 'email' | 'password'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) return;
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set('');
    this.api.adminSignup({ username: v.username.trim(), email: v.email.trim(), password: v.password }).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toasts.success(`${v.username.trim()} can now sign in as an administrator.`);
        this.form.reset({ username: '', email: '', password: '' });
        this.reveal.set(false);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        for (const [name, message] of Object.entries(fieldErrors(err))) this.form.get(name)?.setErrors({ server: message });
        this.error.set(errorMessage(err, 'We couldn’t create the administrator.'));
      },
    });
  }
}
