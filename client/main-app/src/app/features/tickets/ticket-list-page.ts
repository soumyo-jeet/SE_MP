import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AdminApi, StaffApi, UserApi } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { ConfirmService } from '../../core/confirm.service';
import { errorMessage, isNetworkError } from '../../core/errors';
import {
  CATEGORY_GROUPS,
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  Role,
  statusGroupOf,
  StatusGroup,
  STATUS_GROUPS,
  Ticket,
  TICKET_PRIORITIES,
  TicketCategory,
  TicketPriority,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AssignDialog } from '../admin/assign-dialog';
import { Icon } from '../../shared/icon';
import { EmptyState, ErrorBanner, ListSkeleton } from '../../shared/states';
import { TicketList } from '../../shared/ticket-list';

type Sort = 'newest' | 'oldest' | 'priority';
const PAGE = 15;

const COPY: Record<Role, { title: string; sub: string }> = {
  USER: { title: 'My tickets', sub: 'Everything you’ve raised, newest first.' },
  STAFF: { title: 'Assigned tickets', sub: 'Tickets an administrator has assigned to you.' },
  ADMIN: { title: 'All tickets', sub: 'Every ticket in the help desk. Assign, reassign or remove them here.' },
};

@Component({
  selector: 'app-ticket-list-page',
  imports: [RouterLink, Icon, TicketList, EmptyState, ErrorBanner, ListSkeleton, AssignDialog],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">{{ copy.title }}</h1>
          <p class="page-sub">{{ copy.sub }}</p>
        </div>
        @if (role === 'USER') {
          <div class="page-actions"><a class="btn btn-primary" routerLink="/user/new"><app-icon name="plus" [size]="16" /> New ticket</a></div>
        }
      </div>

      @if (error()) {
        <app-error-banner [message]="error()" (retry)="load()" />
      } @else {
        <section class="card">
          <div class="toolbar">
            <div class="input-wrap has-icon search">
              <span class="lead"><app-icon name="search" [size]="17" /></span>
              <input class="input" type="search" style="padding-right: 12px" placeholder="Search tickets or #id" aria-label="Search tickets" [value]="search()" (input)="search.set($any($event.target).value); limit.set(PAGE)" />
            </div>
            <select class="select" aria-label="Filter by priority" [value]="priority()" (change)="priority.set($any($event.target).value); limit.set(PAGE)">
              <option value="">Any priority</option>
              @for (p of priorities; track p) {
                <option [value]="p">{{ priorityLabels[p] }}</option>
              }
            </select>
            <select class="select" aria-label="Filter by category" [value]="category()" (change)="category.set($any($event.target).value); limit.set(PAGE)">
              <option value="">Any category</option>
              @for (g of categoryGroups; track g.label) {
                <optgroup [label]="g.label">
                  @for (c of g.items; track c) {
                    <option [value]="c">{{ categoryLabels[c] }}</option>
                  }
                </optgroup>
              }
            </select>
            @if (role === 'ADMIN') {
              <select class="select" aria-label="Filter by assignment" [value]="assignment()" (change)="assignment.set($any($event.target).value); limit.set(PAGE)">
                <option value="all">Assigned or not</option>
                <option value="unassigned">Unassigned only</option>
                <option value="assigned">Assigned only</option>
              </select>
            }
            <select class="select" aria-label="Sort tickets" [value]="sort()" (change)="sort.set($any($event.target).value)">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="priority">Highest priority</option>
            </select>
          </div>
          <div class="toolbar" style="padding-top: 10px">
            <div class="seg" role="group" aria-label="Filter by status">
              <button type="button" [attr.aria-pressed]="group() === 'all'" (click)="setGroup('all')">All <span class="n">{{ tickets().length }}</span></button>
              @for (g of groups; track g.id) {
                <button type="button" [attr.aria-pressed]="group() === g.id" (click)="setGroup(g.id)">{{ g.label }} <span class="n">{{ counts()[g.id] }}</span></button>
              }
            </div>
          </div>

          @if (loading()) {
            <app-skeleton [count]="6" />
          } @else if (tickets().length === 0) {
            @switch (role) {
              @case ('USER') {
                <app-empty icon="ticket" heading="You haven’t raised a ticket yet" message="When something breaks or you need something set up, tell us here.">
                  <a class="btn btn-primary" routerLink="/user/new"><app-icon name="plus" [size]="16" /> Raise your first ticket</a>
                </app-empty>
              }
              @case ('STAFF') {
                <app-empty icon="inbox" heading="Nothing assigned to you yet" message="New assignments from an administrator will show up here." />
              }
              @default {
                <app-empty icon="inbox" heading="No tickets have been raised" message="Tickets from requesters will appear here as soon as they’re submitted." />
              }
            }
          } @else if (filtered().length === 0) {
            <app-empty icon="search" heading="No tickets match these filters" message="Try a different search, or clear the filters to see everything.">
              <button type="button" class="btn btn-outline" (click)="clear()">Clear filters</button>
            </app-empty>
          } @else {
            <div class="result-line" aria-live="polite">
              <span>Showing {{ visible().length }} of {{ filtered().length }} {{ filtered().length === 1 ? 'ticket' : 'tickets' }}</span>
              @if (filtersActive()) {
                <button type="button" class="link-btn" (click)="clear()">Clear filters</button>
              }
            </div>
            <app-ticket-list [tickets]="visible()" [role]="role" [showRequester]="role !== 'USER'" (assign)="assigning.set($event)" (remove)="remove($event)" />
            @if (filtered().length > visible().length) {
              <div class="tlist-foot"><button type="button" class="btn btn-outline" (click)="limit.set(limit() + PAGE)">Show more</button></div>
            }
          }
        </section>
      }
    </div>

    @if (assigning(); as t) {
      <app-assign-dialog [ticket]="t" (dismiss)="assigning.set(null)" (assigned)="onAssigned($event)" />
    }
  `,
})
export class TicketListPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly userApi = inject(UserApi);
  private readonly staffApi = inject(StaffApi);
  private readonly adminApi = inject(AdminApi);
  private readonly confirm = inject(ConfirmService);
  private readonly toasts = inject(ToastService);

  protected readonly role: Role = this.auth.role() ?? 'USER';
  protected readonly copy = COPY[this.role];
  protected readonly PAGE = PAGE;
  protected readonly groups = STATUS_GROUPS;
  protected readonly priorities = TICKET_PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly categoryGroups = CATEGORY_GROUPS;
  protected readonly categoryLabels = CATEGORY_LABELS;

  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly group = signal<StatusGroup | 'all'>('all');
  protected readonly priority = signal<TicketPriority | ''>('');
  protected readonly category = signal<TicketCategory | ''>('');
  protected readonly assignment = signal<'all' | 'assigned' | 'unassigned'>('all');
  protected readonly sort = signal<Sort>('newest');
  protected readonly limit = signal(PAGE);
  protected readonly assigning = signal<Ticket | null>(null);

  protected readonly counts = computed(() => {
    const c: Record<StatusGroup, number> = { open: 0, active: 0, waiting: 0, done: 0 };
    for (const t of this.tickets()) c[statusGroupOf(t.status)]++;
    return c;
  });

  protected readonly filtered = computed(() => {
    const needle = this.search().trim().toLowerCase().replace(/^#/, '');
    const group = this.group();
    const priority = this.priority();
    const category = this.category();
    const assignment = this.assignment();
    const list = this.tickets().filter((t) => {
      if (group !== 'all' && statusGroupOf(t.status) !== group) return false;
      if (priority && t.priority !== priority) return false;
      if (category && t.category !== category) return false;
      if (assignment === 'assigned' && t.staffId === null) return false;
      if (assignment === 'unassigned' && t.staffId !== null) return false;
      if (!needle) return true;
      return (
        String(t.id) === needle ||
        `${t.title} ${t.description} ${t.userName} ${t.userEmail} ${t.staffName ?? ''}`.toLowerCase().includes(needle)
      );
    });
    const time = (t: Ticket) => t.createdAt?.getTime() ?? 0;
    switch (this.sort()) {
      case 'oldest':
        return list.sort((a, b) => time(a) - time(b));
      case 'priority':
        return list.sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] || time(a) - time(b));
      default:
        return list.sort((a, b) => time(b) - time(a));
    }
  });

  protected readonly visible = computed(() => this.filtered().slice(0, this.limit()));
  protected readonly filtersActive = computed(
    () => this.search() !== '' || this.group() !== 'all' || this.priority() !== '' || this.category() !== '' || this.assignment() !== 'all',
  );

  ngOnInit(): void {
    // Dashboard links arrive as ?status=open or ?priority=critical.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const status = params.get('status');
      const priority = params.get('priority');
      this.group.set(STATUS_GROUPS.some((g) => g.id === status) ? (status as StatusGroup) : 'all');
      this.priority.set(TICKET_PRIORITIES.includes(priority as TicketPriority) ? (priority as TicketPriority) : '');
      this.assignment.set(params.get('assigned') === 'no' ? 'unassigned' : 'all');
      this.limit.set(PAGE);
    });
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    const request: Observable<Ticket[]> =
      this.role === 'ADMIN' ? this.adminApi.tickets() : this.role === 'STAFF' ? this.staffApi.tickets() : this.userApi.tickets();
    request.subscribe({
      next: (tickets) => {
        this.tickets.set(tickets);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err, 'We couldn’t load the tickets.'));
        this.loading.set(false);
      },
    });
  }

  protected setGroup(g: StatusGroup | 'all'): void {
    this.group.set(g);
    this.limit.set(PAGE);
  }

  protected clear(): void {
    this.search.set('');
    this.group.set('all');
    this.priority.set('');
    this.category.set('');
    this.assignment.set('all');
    this.limit.set(PAGE);
  }

  protected onAssigned(updated: Ticket): void {
    this.tickets.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
    this.assigning.set(null);
  }

  private deleteMessage(err: unknown): string {
    // The requester delete endpoint currently fails on the server; say so plainly.
    if (this.role === 'USER' && !isNetworkError(err)) {
      return 'The server couldn’t delete this ticket. Ask an administrator to remove it.';
    }
    return errorMessage(err, 'The ticket couldn’t be deleted.');
  }

  protected async remove(ticket: Ticket): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Delete ticket #${ticket.id}?`,
      message: `“${ticket.title}” will be removed for good. This can’t be undone.`,
      confirmLabel: 'Delete ticket',
      tone: 'danger',
    });
    if (!ok) return;
    const request = this.role === 'ADMIN' ? this.adminApi.deleteTicket(ticket.id) : this.userApi.deleteTicket(ticket.id);
    request.subscribe({
      next: () => {
        this.tickets.update((list) => list.filter((t) => t.id !== ticket.id));
        this.toasts.success(`Ticket #${ticket.id} deleted.`);
      },
      error: (err: unknown) => this.toasts.error(this.deleteMessage(err)),
    });
  }
}
