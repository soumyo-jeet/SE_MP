import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminApi } from '../../core/api';
import { errorMessage, fieldErrors } from '../../core/errors';
import { DEPARTMENT_LABELS, Staff, STAFF_DEPARTMENTS } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { Icon } from '../../shared/icon';

function randomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

@Component({
  selector: 'app-staff-form',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  template: `
    <div class="page narrow">
      <a class="back" routerLink="/admin/staff"><app-icon name="arrowLeft" [size]="16" /> Staff directory</a>

      @if (created(); as s) {
        <section class="card">
          <div class="card-body">
            <span class="success-mark"><app-icon name="check" [size]="26" /></span>
            <h1 class="page-title" style="font-size: 24px">{{ s.username }} is on the team</h1>
            <p class="page-sub">Share these sign-in details with them. They’re shown only here, so copy the password now.</p>
            <dl class="kv card" style="margin: 20px 0">
              <div><dt>Email</dt><dd>{{ s.email }}</dd></div>
              <div><dt>Department</dt><dd>{{ labels[s.department] }}</dd></div>
              <div><dt>Password</dt><dd><span class="secret"><span>{{ lastPassword }}</span><button type="button" class="btn btn-outline btn-sm" (click)="copy()"><app-icon name="copy" [size]="14" /> {{ copied() ? 'Copied' : 'Copy' }}</button></span></dd></div>
            </dl>
            <div class="row">
              <button type="button" class="btn btn-outline" (click)="another()">Add another</button>
              <a class="btn btn-primary" routerLink="/admin/staff">Back to directory</a>
            </div>
          </div>
        </section>
      } @else {
        <div class="page-head">
          <div>
            <h1 class="page-title">Add a staff member</h1>
            <p class="page-sub">They’ll be able to sign in and work on tickets assigned to them. New staff start as active.</p>
          </div>
        </div>

        @if (error()) {
          <div class="banner banner-error" role="alert" style="margin-bottom: 18px"><app-icon name="alert" /><span class="grow">{{ error() }}</span></div>
        }

        <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="card-body">
            <div class="field-row">
              <div class="field">
                <label class="label" for="username">Username <span class="optional">5 to 10 characters</span></label>
                <input id="username" class="input" formControlName="username" maxlength="10" autocomplete="off" [class.invalid]="show('username')" />
                @if (show('username')) { <span class="error-text">{{ form.controls.username.errors?.['server'] ?? 'Use between 5 and 10 characters.' }}</span> }
              </div>
              <div class="field">
                <label class="label" for="department">Department</label>
                <select id="department" class="select" formControlName="department" [class.invalid]="show('department')">
                  <option value="" disabled>Choose a department</option>
                  @for (d of departments; track d) { <option [value]="d">{{ labels[d] }}</option> }
                </select>
                @if (show('department')) { <span class="error-text">{{ form.controls.department.errors?.['server'] ?? 'Pick a department.' }}</span> }
              </div>
            </div>
            <div class="field">
              <label class="label" for="email">Work email</label>
              <input id="email" class="input" type="email" formControlName="email" autocomplete="off" [class.invalid]="show('email')" />
              @if (show('email')) { <span class="error-text">{{ form.controls.email.errors?.['server'] ?? 'Enter a valid email address.' }}</span> }
            </div>
            <div class="field">
              <label class="label" for="password">Temporary password <span class="optional">8 characters or more</span></label>
              <div class="input-wrap">
                <input id="password" class="input" [type]="reveal() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" style="padding-right: 112px" [class.invalid]="show('password')" />
                <span class="adorn row" style="gap: 2px">
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="generate()" aria-label="Generate a password"><app-icon name="refresh" [size]="16" /></button>
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="reveal.set(!reveal())" [attr.aria-label]="reveal() ? 'Hide password' : 'Show password'"><app-icon [name]="reveal() ? 'eyeOff' : 'eye'" [size]="16" /></button>
                </span>
              </div>
              @if (show('password')) { <span class="error-text">{{ form.controls.password.errors?.['server'] ?? 'Use at least 8 characters.' }}</span> }
            </div>
          </div>
          <div class="card-head" style="border-top: 1px solid var(--line); border-bottom: 0; justify-content: flex-end">
            <a class="btn btn-ghost" routerLink="/admin/staff">Cancel</a>
            <button class="btn btn-primary" type="submit" [disabled]="submitting()">
              @if (submitting()) { <span class="spinner"></span> Creating } @else { <app-icon name="userPlus" [size]="16" /> Create staff account }
            </button>
          </div>
        </form>
      }
    </div>
  `,
})
export class StaffForm {
  private readonly api = inject(AdminApi);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly departments = STAFF_DEPARTMENTS;
  protected readonly labels = DEPARTMENT_LABELS;
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(5), Validators.maxLength(10)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    department: new FormControl<(typeof STAFF_DEPARTMENTS)[number] | ''>('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly reveal = signal(false);
  protected readonly created = signal<Staff | null>(null);
  protected readonly copied = signal(false);
  protected lastPassword = '';

  protected show(name: 'username' | 'email' | 'password' | 'department'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected generate(): void {
    this.form.controls.password.setValue(randomPassword());
    this.form.controls.password.markAsDirty();
    this.reveal.set(true);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    const v = this.form.getRawValue();
    if (this.form.invalid || this.submitting() || !v.department) return;
    this.submitting.set(true);
    this.error.set('');
    this.api.createStaff({ username: v.username.trim(), email: v.email.trim(), password: v.password, department: v.department }).subscribe({
      next: (staff) => {
        this.submitting.set(false);
        this.lastPassword = v.password;
        this.created.set(staff);
        this.toasts.success(`${staff.username} added to ${DEPARTMENT_LABELS[staff.department]}.`);
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        for (const [name, message] of Object.entries(fieldErrors(err))) this.form.get(name)?.setErrors({ server: message });
        this.error.set(errorMessage(err, 'We couldn’t create the account.'));
      },
    });
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.lastPassword);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.toasts.error('Copy didn’t work. Select the password and copy it manually.');
    }
  }

  protected another(): void {
    this.created.set(null);
    this.lastPassword = '';
    this.form.reset({ username: '', email: '', password: '', department: '' });
    this.reveal.set(false);
  }

  protected goBack(): void {
    void this.router.navigate(['/admin/staff']);
  }
}
