import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AdminApi } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/errors';
import {
  DEPARTMENT_LABELS,
  isFinished,
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  Staff,
  STAFF_TICKET_LIMIT,
  statusGroupOf,
  Ticket,
  TICKET_PRIORITIES,
} from '../../core/models';
import { Avatar, PriorityBadge, StaffStatusBadge, StatusBadge, WorkloadMeter } from '../../shared/badges';
import { StatusPipeline } from '../../shared/pipeline';
import { EmptyState, ErrorBanner, ListSkeleton } from '../../shared/states';
import { AssignDialog } from '../admin/assign-dialog';
import { greeting } from './greeting';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, StatusPipeline, WorkloadMeter, Avatar, PriorityBadge, StatusBadge, StaffStatusBadge, EmptyState, ErrorBanner, ListSkeleton, AssignDialog],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">{{ hello }}</h1>
          <p class="page-sub">
            {{ unassigned().length === 0 ? 'Every active ticket has an owner.' : unassigned().length + (unassigned().length === 1 ? ' ticket is' : ' tickets are') + ' waiting for an owner.' }}
          </p>
        </div>
        <div class="page-actions">
          <a class="btn btn-outline" routerLink="/admin/staff/new">Add staff member</a>
          <a class="btn btn-primary" routerLink="/admin/tickets">All tickets</a>
        </div>
      </div>

      @if (error()) {
        <app-error-banner [message]="error()" (retry)="load()" />
      } @else {
        <div class="card stats">
          <a class="stat" routerLink="/admin/tickets"><span class="stat-value">{{ tickets().length }}</span><span class="stat-label">Tickets in total</span></a>
          <a class="stat" [class.alert]="unassigned().length > 0" routerLink="/admin/tickets" [queryParams]="{ assigned: 'no', status: 'open' }">
            <span class="stat-value">{{ unassigned().length }}</span><span class="stat-label">Need an owner</span>
          </a>
          <a class="stat" [class.danger]="urgent() > 0" routerLink="/admin/tickets" [queryParams]="{ priority: 'critical' }">
            <span class="stat-value">{{ urgent() }}</span><span class="stat-label">Critical and still open</span>
          </a>
          <a class="stat" routerLink="/admin/staff"><span class="stat-value">{{ activeStaff() }}</span><span class="stat-label">Active staff</span><span class="stat-note">of {{ staffs().length }}</span></a>
        </div>

        <div class="stack">
          <section class="card">
            <div class="card-head">
              <div><h2>Needs an owner</h2><p class="sub">Unassigned tickets, most urgent first.</p></div>
            </div>
            @if (loading()) {
              <app-skeleton [count]="3" />
            } @else if (unassigned().length === 0) {
              <app-empty icon="checkCircle" heading="Nothing waiting" message="New tickets that need an owner will appear here." />
            } @else {
              <ul role="list">
                @for (t of unassigned().slice(0, 6); track t.id) {
                  <li class="trow" [class]="'pri-' + t.priority.toLowerCase()" style="grid-template-columns: 5px minmax(0, 1fr) 150px 112px auto">
                    <span class="spine"></span>
                    <div class="tmain">
                      <a class="ttitle" [routerLink]="['/admin/tickets', t.id]">{{ t.title }}</a>
                      <div class="tmeta"><span class="id">#{{ t.id }}</span><span>{{ t.userName }}</span></div>
                    </div>
                    <div class="cellgroup"><div class="tstatus"><app-status [value]="t.status" /></div><div class="tpri"><app-priority [value]="t.priority" /></div></div>
                    <div class="tactions"><button type="button" class="btn btn-outline btn-sm" (click)="assigning.set(t)">Assign</button></div>
                  </li>
                }
              </ul>
              @if (unassigned().length > 6) {
                <div class="tlist-foot"><a class="btn btn-outline" routerLink="/admin/tickets" [queryParams]="{ assigned: 'no', status: 'open' }">See all {{ unassigned().length }}</a></div>
              }
            }
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><h2>Workflow</h2></div>
              <div class="card-body"><app-pipeline [tickets]="tickets()" listPath="/admin/tickets" /></div>
            </section>
            <section class="card">
              <div class="card-head"><h2>By priority</h2></div>
              <div class="card-body dist">
                @for (p of priorities; track p) {
                  <div class="dist-row" [class]="'pri-' + p.toLowerCase()">
                    <span>{{ priorityLabels[p] }}</span>
                    <span class="dist-track"><i [style.width.%]="share(p)"></i></span>
                    <b>{{ byPriority()[p] }}</b>
                  </div>
                }
              </div>
            </section>
          </div>

          <section class="card">
            <div class="card-head"><div><h2>Team workload</h2><p class="sub">Tickets held by each staff member. Three is the limit for new assignments.</p></div><a routerLink="/admin/staff">Directory</a></div>
            @if (loading()) {
              <app-skeleton [count]="3" />
            } @else if (staffs().length === 0) {
              <app-empty icon="users" heading="No staff yet" message="Add your first staff member so tickets can be assigned.">
                <a class="btn btn-primary" routerLink="/admin/staff/new">Add staff member</a>
              </app-empty>
            } @else {
              <ul role="list">
                @for (s of workload(); track s.staff.id) {
                  <li class="row" style="padding: 12px 20px; border-bottom: 1px solid var(--line)">
                    <app-avatar [name]="s.staff.username" />
                    <div class="grow" style="flex: 1; min-width: 0"><div class="person-name truncate">{{ s.staff.username }}</div><div class="hint">{{ departments[s.staff.department] }}</div></div>
                    <app-staff-status [value]="s.staff.status" />
                    <app-meter [used]="s.load" [limit]="limit" />
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      }
    </div>

    @if (assigning(); as t) {
      <app-assign-dialog [ticket]="t" (dismiss)="assigning.set(null)" (assigned)="onAssigned($event)" />
    }
  `,
})
export class AdminDashboard implements OnInit {
  private readonly api = inject(AdminApi);
  protected readonly hello = greeting(inject(AuthService).displayName());
  protected readonly priorities = TICKET_PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly departments = DEPARTMENT_LABELS;
  protected readonly limit = STAFF_TICKET_LIMIT;

  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly staffs = signal<Staff[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly assigning = signal<Ticket | null>(null);

  protected readonly unassigned = computed(() =>
    this.tickets()
      .filter((t) => t.staffId === null && !isFinished(t.status))
      .sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)),
  );
  protected readonly urgent = computed(() => this.tickets().filter((t) => t.priority === 'CRITICAL' && !isFinished(t.status)).length);
  protected readonly activeStaff = computed(() => this.staffs().filter((s) => s.status === 'ACTIVE').length);
  protected readonly byPriority = computed(() => {
    const c = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    for (const t of this.tickets()) c[t.priority]++;
    return c;
  });
  protected readonly workload = computed(() => {
    const loads = new Map<number, number>();
    for (const t of this.tickets()) if (t.staffId !== null) loads.set(t.staffId, (loads.get(t.staffId) ?? 0) + 1);
    return this.staffs()
      .map((staff) => ({ staff, load: loads.get(staff.id) ?? 0 }))
      .sort((a, b) => b.load - a.load || a.staff.username.localeCompare(b.staff.username))
      .slice(0, 8);
  });

  ngOnInit(): void {
    this.load();
  }

  protected share(p: keyof ReturnType<typeof this.byPriority>): number {
    const total = this.tickets().length;
    return total ? (this.byPriority()[p] / total) * 100 : 0;
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({ tickets: this.api.tickets(), staffs: this.api.staffs() }).subscribe({
      next: ({ tickets, staffs }) => {
        this.tickets.set(tickets);
        this.staffs.set(staffs);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err, 'We couldn’t load the dashboard.'));
        this.loading.set(false);
      },
    });
  }

  protected onAssigned(updated: Ticket): void {
    this.tickets.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
    this.assigning.set(null);
  }
}
