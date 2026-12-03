import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { UserApi } from '../../core/api';
import { errorMessage, fieldErrors } from '../../core/errors';
import {
  CATEGORY_GROUPS,
  CATEGORY_LABELS,
  PRIORITY_HINTS,
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  TICKET_PRIORITIES,
  TicketCategory,
  TicketPriority,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { PriorityBadge } from '../../shared/badges';
import { Icon } from '../../shared/icon';

// The server stores title and description in varchar(255) columns.
const MAX = 255;

@Component({
  selector: 'app-ticket-new-page',
  imports: [ReactiveFormsModule, RouterLink, Icon, PriorityBadge],
  template: `
    <div class="page narrow">
      <a class="back" routerLink="/user/tickets"><app-icon name="arrowLeft" [size]="16" /> My tickets</a>
      <div class="page-head">
        <div>
          <h1 class="page-title">Raise a ticket</h1>
          <p class="page-sub">Describe what’s happening. The clearer the details, the faster someone can help.</p>
        </div>
      </div>

      @if (error()) {
        <div class="banner banner-error" role="alert" style="margin-bottom: 18px"><app-icon name="alert" /><span class="grow">{{ error() }}</span></div>
      }

      <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="card-body">
          <div class="field">
            <label class="label" for="title">Title <span class="counter" [class.over]="titleLen() > max">{{ titleLen() }}/{{ max }}</span></label>
            <input id="title" class="input" formControlName="title" placeholder="e.g. Laptop won’t connect to office Wi-Fi" [attr.maxlength]="max" [class.invalid]="show('title')" />
            @if (show('title')) {
              <span class="error-text">{{ form.controls.title.errors?.['server'] ?? 'Give the ticket a short title.' }}</span>
            }
          </div>

          <div class="field">
            <label class="label" for="description">What happened? <span class="counter" [class.over]="descLen() > max">{{ descLen() }}/{{ max }}</span></label>
            <textarea id="description" class="textarea" rows="5" formControlName="description" [attr.maxlength]="max" placeholder="What were you doing, what did you expect, and what happened instead?" [class.invalid]="show('description')"></textarea>
            @if (show('description')) {
              <span class="error-text">{{ form.controls.description.errors?.['server'] ?? 'Describe the problem so we can help.' }}</span>
            }
          </div>

          <div class="field">
            <label class="label" for="cat">Category</label>
            <select id="cat" class="select" formControlName="cat" [class.invalid]="show('cat')">
              <option value="" disabled>Choose what this is about</option>
              @for (g of groups; track g.label) {
                <optgroup [label]="g.label">
                  @for (c of g.items; track c) {
                    <option [value]="c">{{ categoryLabels[c] }}</option>
                  }
                </optgroup>
              }
            </select>
            @if (show('cat')) {
              <span class="error-text">{{ form.controls.cat.errors?.['server'] ?? 'Pick a category.' }}</span>
            }
          </div>

          <fieldset class="field" style="border: 0; padding: 0; margin: 18px 0 0">
            <legend class="label" style="padding: 0; margin-bottom: 6px">How urgent is it?</legend>
            <div class="picker" role="radiogroup">
              @for (p of priorities; track p) {
                <label class="pick" [class]="'pri-' + p.toLowerCase()">
                  <input type="radio" formControlName="priority" [value]="p" />
                  <app-priority [value]="p" />
                  <span class="hint">{{ hints[p] }}</span>
                </label>
              }
            </div>
            @if (show('priority')) {
              <span class="error-text">{{ form.controls.priority.errors?.['server'] ?? 'Choose how urgent this is.' }}</span>
            }
          </fieldset>
        </div>
        <div class="card-head" style="border-top: 1px solid var(--line); border-bottom: 0; justify-content: flex-end">
          <a class="btn btn-ghost" routerLink="/user/tickets">Cancel</a>
          <button class="btn btn-primary" type="submit" [disabled]="submitting()">
            @if (submitting()) { <span class="spinner"></span> Submitting } @else { <app-icon name="send" [size]="16" /> Submit ticket }
          </button>
        </div>
      </form>
    </div>
  `,
})
export class TicketNewPage {
  private readonly api = inject(UserApi);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);

  protected readonly max = MAX;
  protected readonly groups = CATEGORY_GROUPS;
  protected readonly categoryLabels = CATEGORY_LABELS;
  protected readonly priorities = TICKET_PRIORITIES;
  protected readonly hints = PRIORITY_HINTS;
  protected readonly priorityLabels = PRIORITY_LABELS;

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX), noBlank] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(MAX), noBlank] }),
    cat: new FormControl<TicketCategory | ''>('', { nonNullable: true, validators: [Validators.required] }),
    priority: new FormControl<TicketPriority | ''>('MEDIUM', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  private readonly titleValue = signal('');
  private readonly descValue = signal('');
  protected readonly titleLen = computed(() => this.titleValue().length);
  protected readonly descLen = computed(() => this.descValue().length);
  protected readonly weight = PRIORITY_WEIGHT;

  constructor() {
    this.form.controls.title.valueChanges.subscribe((v) => this.titleValue.set(v));
    this.form.controls.description.valueChanges.subscribe((v) => this.descValue.set(v));
  }

  protected show(name: 'title' | 'description' | 'cat' | 'priority'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    const value = this.form.getRawValue();
    if (this.form.invalid || this.submitting() || !value.cat || !value.priority) return;
    this.submitting.set(true);
    this.error.set('');
    this.api
      .createTicket({ title: value.title.trim(), description: value.description.trim(), cat: value.cat, priority: value.priority })
      .subscribe({
        next: (ticket) => {
          this.toasts.success(`Ticket #${ticket.id} raised. We’ll email you as it progresses.`);
          void this.router.navigate(['/user/tickets', ticket.id]);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          for (const [name, message] of Object.entries(fieldErrors(err))) this.form.get(name)?.setErrors({ server: message });
          this.error.set(errorMessage(err, 'We couldn’t submit the ticket.'));
        },
      });
  }
}

function noBlank(control: { value: string }) {
  return control.value.trim().length === 0 ? { blank: true } : null;
}
