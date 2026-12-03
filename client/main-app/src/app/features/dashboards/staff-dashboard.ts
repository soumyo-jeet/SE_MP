import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StaffApi } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/errors';
import { isFinished, PRIORITY_WEIGHT, statusGroupOf, STAFF_TICKET_LIMIT, Ticket } from '../../core/models';
import { WorkloadMeter } from '../../shared/badges';
import { StatusPipeline } from '../../shared/pipeline';
import { EmptyState, ErrorBanner, ListSkeleton } from '../../shared/states';
import { TicketList } from '../../shared/ticket-list';
import { greeting } from './greeting';

@Component({
  selector: 'app-staff-dashboard',
  imports: [RouterLink, TicketList, StatusPipeline, WorkloadMeter, EmptyState, ErrorBanner, ListSkeleton],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">{{ hello }}</h1>
          <p class="page-sub">{{ queue().length === 0 ? 'Your queue is clear.' : queue().length + (queue().length === 1 ? ' ticket needs' : ' tickets need') + ' your attention, most urgent first.' }}</p>
        </div>
      </div>

      @if (error()) {
        <app-error-banner [message]="error()" (retry)="load()" />
      } @else {
        <div class="card stats">
          <a class="stat" routerLink="/staff/tickets"><span class="stat-value">{{ tickets().length }}</span><span class="stat-label">Assigned to you</span></a>
          <a class="stat" routerLink="/staff/tickets" [queryParams]="{ status: 'active' }"><span class="stat-value">{{ count().active + count().open }}</span><span class="stat-label">To work on</span></a>
          <a class="stat" routerLink="/staff/tickets" [queryParams]="{ status: 'waiting' }"><span class="stat-value">{{ count().waiting }}</span><span class="stat-label">Waiting on someone</span></a>
          <a class="stat" routerLink="/staff/tickets" [queryParams]="{ status: 'done' }"><span class="stat-value">{{ count().done }}</span><span class="stat-label">Finished</span></a>
        </div>

        <div class="stack">
          <div class="grid-2">
            <section class="card">
              <div class="card-head"><h2>Workflow</h2></div>
              <div class="card-body"><app-pipeline [tickets]="tickets()" listPath="/staff/tickets" /></div>
            </section>
            <section class="card">
              <div class="card-head"><div><h2>Assignment slots</h2><p class="sub">Administrators can assign up to {{ limit }} tickets to you.</p></div></div>
              <div class="card-body row">
                <app-meter [used]="tickets().length" [limit]="limit" />
                <strong>{{ tickets().length }} of {{ limit }} used</strong>
              </div>
              @if (tickets().length >= limit) {
                <p class="hint" style="padding: 0 20px 18px">You’re at the limit, so new tickets can’t be assigned to you right now.</p>
              }
            </section>
          </div>

          <section class="card">
            <div class="card-head"><div><h2>Up next</h2><p class="sub">Highest priority first, then oldest.</p></div><a routerLink="/staff/tickets">All assigned</a></div>
            @if (loading()) {
              <app-skeleton [count]="3" />
            } @else if (queue().length === 0) {
              <app-empty icon="checkCircle" heading="Nothing waiting on you" message="When an administrator assigns you a ticket, it lands here." />
            } @else {
              <app-ticket-list [tickets]="queue()" role="STAFF" />
            }
          </section>
        </div>
      }
    </div>
  `,
})
export class StaffDashboard implements OnInit {
  private readonly api = inject(StaffApi);
  protected readonly hello = greeting(inject(AuthService).displayName());
  protected readonly limit = STAFF_TICKET_LIMIT;
  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly count = computed(() => {
    const c = { open: 0, active: 0, waiting: 0, done: 0 };
    for (const t of this.tickets()) c[statusGroupOf(t.status)]++;
    return c;
  });
  protected readonly queue = computed(() =>
    this.tickets()
      .filter((t) => !isFinished(t.status) && statusGroupOf(t.status) !== 'waiting')
      .sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0))
      .slice(0, 6),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.tickets().subscribe({
      next: (t) => {
        this.tickets.set(t);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err, 'We couldn’t load your assigned tickets.'));
        this.loading.set(false);
      },
    });
  }
}
