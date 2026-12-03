import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, Observable, of, switchMap, throwError } from 'rxjs';
import { AdminApi, StaffApi, UserApi } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { errorMessage, fieldErrors, isNetworkError } from '../../core/errors';
import { CATEGORY_LABELS, Role, STATUS_LABELS, Ticket, TICKET_STATUSES, TicketStatus } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AssignDialog } from '../admin/assign-dialog';
import { Avatar, PriorityBadge, StatusBadge } from '../../shared/badges';
import { Icon } from '../../shared/icon';
import { ErrorBanner } from '../../shared/states';

interface Step {
  title: string;
  note: string;
  state: 'done' | 'current' | 'paused' | 'todo';
}

interface Template {
  label: string;
  status: TicketStatus;
  body: (name: string) => string;
}

const TEMPLATES: Template[] = [
  {
    label: 'Started working',
    status: 'IN_PROGRESS',
    body: (n) => `Hi ${n},\n\nI’ve picked up your ticket and I’m working on it now. I’ll update you as soon as I have news.`,
  },
  {
    label: 'Need more details',
    status: 'WAITING_FOR_USER',
    body: (n) => `Hi ${n},\n\nTo move forward I need a little more information from you. Could you reply with:\n- \n- \n\nThanks!`,
  },
  {
    label: 'Waiting for approval',
    status: 'WAITING_FOR_APPROVAL',
    body: (n) => `Hi ${n},\n\nYour request needs an approval before we can continue. I’ve sent it on and will confirm once it’s through.`,
  },
  {
    label: 'Resolved',
    status: 'RESOLVED',
    body: (n) => `Hi ${n},\n\nThis should now be fixed. Please check on your side and let us know if anything still isn’t right.`,
  },
  {
    label: 'Close ticket',
    status: 'CLOSED',
    body: (n) => `Hi ${n},\n\nI’m closing this ticket as the work is complete. Raise a new one any time you need us.`,
  },
];

@Component({
  selector: 'app-ticket-detail-page',
  imports: [DatePipe, RouterLink, ReactiveFormsModule, Icon, StatusBadge, PriorityBadge, Avatar, ErrorBanner, AssignDialog],
  template: `
    <div class="page">
      <a class="back" [routerLink]="listPath"><app-icon name="arrowLeft" [size]="16" /> {{ role === 'STAFF' ? 'Assigned tickets' : role === 'ADMIN' ? 'All tickets' : 'My tickets' }}</a>

      @if (loading()) {
        <div class="stack" aria-busy="true">
          <div class="skeleton" style="height: 34px; width: 52%"></div>
          <div class="grid-main">
            <div class="skeleton" style="height: 220px"></div>
            <div class="skeleton" style="height: 220px"></div>
          </div>
        </div>
      } @else if (error()) {
        <app-error-banner [message]="error()" [retryable]="networkDown()" (retry)="load()" />
      } @else if (ticket(); as t) {
        <div class="page-head">
          <div class="detail-title">
            <div class="badges"><span class="tag">#{{ t.id }}</span><app-status [value]="t.status" /><app-priority [value]="t.priority" /></div>
            <h1>{{ t.title }}</h1>
          </div>
          <div class="page-actions">
            @if (role === 'ADMIN') {
              <button type="button" class="btn btn-outline" (click)="assigning.set(true)"><app-icon name="users" [size]="16" /> {{ t.staffId === null ? 'Assign' : 'Reassign' }}</button>
            }
            @if (role !== 'STAFF') {
              <button type="button" class="btn btn-danger" (click)="remove(t)"><app-icon name="trash" [size]="16" /> Delete</button>
            }
          </div>
        </div>

        <div class="grid-main">
          <div class="stack">
            @if (role === 'USER' && t.status === 'WAITING_FOR_USER') {
              <div class="banner banner-warn" role="status"><app-icon name="clock" /><span class="grow"><strong>Support is waiting to hear from you.</strong> Check your email for their question and reply to it.</span></div>
            }
            @if (role === 'USER' && t.status === 'RESOLVED') {
              <div class="banner banner-success" role="status"><app-icon name="checkCircle" /><span class="grow"><strong>Marked as resolved.</strong> If it isn’t fixed, reply to the update email so the team can reopen it.</span></div>
            }

            <section class="card">
              <div class="card-head"><h2>Description</h2></div>
              <div class="card-body"><p class="prose">{{ t.description }}</p></div>
            </section>

            @if (role === 'STAFF') {
              <section class="card">
                <div class="card-head">
                  <div><h2>Update this ticket</h2><p class="sub">Changes the status and emails {{ t.userName }} so they’re kept in the loop.</p></div>
                </div>
                <div class="card-body">
                  @if (updateError()) {
                    <div class="banner banner-error" role="alert" style="margin-bottom: 16px"><app-icon name="alert" /><span class="grow">{{ updateError() }}</span></div>
                  }
                  <div class="templates" role="group" aria-label="Quick replies">
                    @for (tpl of templates; track tpl.label) {
                      @if (tpl.status !== t.status) {
                        <button type="button" class="chip" (click)="applyTemplate(tpl, t)">{{ tpl.label }}</button>
                      }
                    }
                  </div>
                  <form [formGroup]="updateForm" (ngSubmit)="submitUpdate(t)" novalidate>
                    <div class="field">
                      <label class="label" for="status">New status</label>
                      <select id="status" class="select" formControlName="ticketStatus" [class.invalid]="showUpdate('ticketStatus')">
                        <option value="" disabled>Choose a status</option>
                        @for (s of nextStatuses(); track s) {
                          <option [value]="s">{{ statusLabels[s] }}</option>
                        }
                      </select>
                      @if (showUpdate('ticketStatus')) { <span class="error-text">{{ updateForm.controls.ticketStatus.errors?.['server'] ?? 'Choose the new status.' }}</span> }
                    </div>
                    <div class="field">
                      <label class="label" for="subject">Email subject</label>
                      <input id="subject" class="input" formControlName="emailSubject" [class.invalid]="showUpdate('emailSubject')" />
                      @if (showUpdate('emailSubject')) { <span class="error-text">{{ updateForm.controls.emailSubject.errors?.['server'] ?? 'Add a subject line.' }}</span> }
                    </div>
                    <div class="field">
                      <label class="label" for="body">Message</label>
                      <textarea id="body" class="textarea" rows="6" formControlName="emailBody" placeholder="Tell {{ t.userName }} what’s changed" [class.invalid]="showUpdate('emailBody')"></textarea>
                      @if (showUpdate('emailBody')) { <span class="error-text">{{ updateForm.controls.emailBody.errors?.['server'] ?? 'Write a message for the requester.' }}</span> }
                    </div>
                    <div class="row" style="justify-content: flex-end; margin-top: 20px">
                      <button type="submit" class="btn btn-primary" [disabled]="saving()">
                        @if (saving()) { <span class="spinner"></span> Sending } @else { <app-icon name="send" [size]="16" /> Update and send email }
                      </button>
                    </div>
                  </form>
                </div>
              </section>
            }
          </div>

          <div class="stack">
            <section class="card">
              <div class="card-head"><h2>Details</h2></div>
              <dl class="kv" style="margin: 0">
                <div><dt>Category</dt><dd>{{ categories[t.category] }}</dd></div>
                <div><dt>Raised</dt><dd>{{ t.createdAt | date: 'MMM d, y, h:mm a' }}</dd></div>
                @if (role !== 'USER') {
                  <div>
                    <dt>Requester</dt>
                    <dd class="person"><app-avatar [name]="t.userName" /><span><span class="person-name">{{ t.userName }}</span><small><a [href]="'mailto:' + t.userEmail">{{ t.userEmail }}</a></small></span></dd>
                  </div>
                }
                @if (role !== 'STAFF') {
                  <div>
                    <dt>Assigned to</dt>
                    @if (t.staffName) {
                      <dd class="person"><app-avatar [name]="t.staffName" /><span><span class="person-name">{{ t.staffName }}</span>@if (t.staffEmail) {<small><a [href]="'mailto:' + t.staffEmail">{{ t.staffEmail }}</a></small>}</span></dd>
                    } @else {
                      <dd class="muted">Waiting for an administrator to assign someone</dd>
                    }
                  </div>
                }
              </dl>
            </section>

            <section class="card">
              <div class="card-head"><h2>Progress</h2></div>
              <ol class="stepper" style="list-style: none; margin: 0">
                @for (s of steps(); track s.title) {
                  <li class="step" [class]="s.state">
                    <span class="node"></span>
                    <div><div class="s-title">{{ s.title }}</div>@if (s.note) {<div class="s-note">{{ s.note }}</div>}</div>
                  </li>
                }
              </ol>
            </section>
          </div>
        </div>

        @if (assigning()) {
          <app-assign-dialog [ticket]="t" (dismiss)="assigning.set(false)" (assigned)="onAssigned($event)" />
        }
      }
    </div>
  `,
})
export class TicketDetailPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userApi = inject(UserApi);
  private readonly staffApi = inject(StaffApi);
  private readonly adminApi = inject(AdminApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  protected readonly role: Role = this.auth.role() ?? 'USER';
  protected readonly listPath = `/${this.role.toLowerCase()}/tickets`;
  protected readonly categories = CATEGORY_LABELS;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly templates = TEMPLATES;

  protected readonly ticket = signal<Ticket | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly networkDown = signal(false);
  protected readonly assigning = signal(false);
  protected readonly saving = signal(false);
  protected readonly updateError = signal('');
  private id = 0;

  protected readonly updateForm = new FormGroup({
    ticketStatus: new FormControl<TicketStatus | ''>('', { nonNullable: true, validators: [Validators.required] }),
    emailSubject: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    emailBody: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  /** The server rejects OPEN as a target and "already updated" for the current status. */
  protected readonly nextStatuses = computed(() => TICKET_STATUSES.filter((s) => s !== 'OPEN' && s !== this.ticket()?.status));

  protected readonly steps = computed<Step[]>(() => {
    const t = this.ticket();
    if (!t) return [];
    const at: Record<TicketStatus, number> = {
      OPEN: 0, REOPENED: 0, ASSIGNED: 1, IN_PROGRESS: 2, WAITING_FOR_USER: 2, WAITING_FOR_APPROVAL: 2, RESOLVED: 3, CLOSED: 4,
    };
    const current = at[t.status];
    const paused = t.status === 'WAITING_FOR_USER' || t.status === 'WAITING_FOR_APPROVAL';
    const notes: string[] = [
      t.status === 'REOPENED' ? 'Reopened and back in the queue' : t.status === 'OPEN' ? 'Waiting for someone to pick it up' : '',
      t.staffName ? `Handled by ${t.staffName}` : '',
      t.status === 'WAITING_FOR_USER' ? 'Paused: waiting for the requester to reply' : t.status === 'WAITING_FOR_APPROVAL' ? 'Paused: waiting for approval' : '',
      '',
      '',
    ];
    return ['Submitted', 'Assigned', 'In progress', 'Resolved', 'Closed'].map((title, i) => {
      let state: Step['state'] = i < current ? 'done' : i === current ? 'current' : 'todo';
      if (t.status === 'CLOSED') state = 'done';
      if (i === current && paused) state = 'paused';
      return { title, note: i <= current ? notes[i] : '', state };
    });
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.id = Number(params.get('id'));
      this.load();
    });
  }

  protected load(): void {
    if (!Number.isInteger(this.id) || this.id <= 0) {
      this.loading.set(false);
      this.error.set('That isn’t a valid ticket number.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.fetch(this.id).subscribe({
      next: (t) => {
        this.setTicket(t);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.networkDown.set(isNetworkError(err));
        this.error.set(this.loadMessage(err));
        this.loading.set(false);
      },
    });
  }

  private fetch(id: number): Observable<Ticket> {
    switch (this.role) {
      case 'ADMIN':
        return this.adminApi.ticket(id);
      case 'STAFF':
        return this.staffApi.ticket(id);
      default:
        // The server's single-ticket endpoint for requesters is unreliable; fall back to their own list.
        return this.userApi.ticket(id).pipe(
          catchError((err: unknown) =>
            isNetworkError(err)
              ? throwError(() => err)
              : this.userApi.tickets().pipe(
                  map((list) => list.find((t) => t.id === id)),
                  switchMap((found) => (found ? of(found) : throwError(() => new Error('missing')))),
                ),
          ),
        );
    }
  }

  private loadMessage(err: unknown): string {
    if (isNetworkError(err)) return errorMessage(err);
    if (this.role === 'STAFF') return 'This ticket isn’t assigned to you, or it doesn’t exist.';
    if (this.role === 'USER') return 'We couldn’t find that ticket in your list.';
    return errorMessage(err, 'We couldn’t load that ticket.');
  }

  private setTicket(t: Ticket): void {
    this.ticket.set(t);
    this.updateForm.reset({ ticketStatus: '', emailSubject: `Update on your ticket #${t.id}: ${t.title}`, emailBody: '' });
    this.updateError.set('');
  }

  protected showUpdate(name: 'ticketStatus' | 'emailSubject' | 'emailBody'): boolean {
    const c = this.updateForm.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  protected applyTemplate(tpl: Template, t: Ticket): void {
    this.updateForm.patchValue({ ticketStatus: tpl.status, emailBody: tpl.body(t.userName) });
  }

  protected async submitUpdate(t: Ticket): Promise<void> {
    this.updateForm.markAllAsTouched();
    if (this.updateForm.invalid || this.saving()) return;
    const value = this.updateForm.getRawValue();
    if (!value.ticketStatus) return;
    const next = value.ticketStatus;
    const ok = await this.confirm.ask({
      title: `Mark as ${STATUS_LABELS[next].toLowerCase()}?`,
      message: `This updates ticket #${t.id} and emails ${t.userName} with your message.`,
      confirmLabel: 'Update and send',
    });
    if (!ok) return;
    this.saving.set(true);
    this.updateError.set('');
    this.staffApi
      .updateStatus(t.id, { ticketStatus: next, emailSubject: value.emailSubject.trim(), emailBody: value.emailBody.trim() })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.setTicket(updated);
          this.toasts.success(`Status changed to ${STATUS_LABELS[updated.status].toLowerCase()} and email sent.`);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          for (const [name, message] of Object.entries(fieldErrors(err))) this.updateForm.get(name)?.setErrors({ server: message });
          this.updateError.set(errorMessage(err, 'The update didn’t go through.'));
        },
      });
  }

  protected onAssigned(updated: Ticket): void {
    this.ticket.set(updated);
    this.assigning.set(false);
  }

  private deleteMessage(err: unknown): string {
    // The requester delete endpoint currently fails on the server; say so plainly.
    if (this.role === 'USER' && !isNetworkError(err)) {
      return 'The server couldn’t delete this ticket. Ask an administrator to remove it.';
    }
    return errorMessage(err, 'The ticket couldn’t be deleted.');
  }

  protected async remove(t: Ticket): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete ticket #${t.id}?`,
      message: `“${t.title}” will be removed for good. This can’t be undone.`,
      confirmLabel: 'Delete ticket',
      tone: 'danger',
    });
    if (!ok) return;
    const request = this.role === 'ADMIN' ? this.adminApi.deleteTicket(t.id) : this.userApi.deleteTicket(t.id);
    request.subscribe({
      next: () => {
        this.toasts.success(`Ticket #${t.id} deleted.`);
        void this.router.navigate([this.listPath]);
      },
      error: (err: unknown) => this.toasts.error(this.deleteMessage(err)),
    });
  }
}
