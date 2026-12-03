import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserApi } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/errors';
import { statusGroupOf, Ticket } from '../../core/models';
import { Icon } from '../../shared/icon';
import { StatusPipeline } from '../../shared/pipeline';
import { EmptyState, ErrorBanner, ListSkeleton } from '../../shared/states';
import { TicketList } from '../../shared/ticket-list';
import { greeting } from './greeting';

@Component({
  selector: 'app-user-dashboard',
  imports: [RouterLink, Icon, TicketList, StatusPipeline, EmptyState, ErrorBanner, ListSkeleton],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">{{ hello }}</h1>
          <p class="page-sub">Here’s where your requests stand.</p>
        </div>
        <div class="page-actions"><a class="btn btn-primary" routerLink="/user/new"><app-icon name="plus" [size]="16" /> New ticket</a></div>
      </div>

      @if (error()) {
        <app-error-banner [message]="error()" (retry)="load()" />
      } @else {
        <div class="card stats">
          <a class="stat" routerLink="/user/tickets" [queryParams]="{ status: 'open' }"><span class="stat-value">{{ count().open }}</span><span class="stat-label">Waiting to be picked up</span></a>
          <a class="stat" routerLink="/user/tickets" [queryParams]="{ status: 'active' }"><span class="stat-value">{{ count().active }}</span><span class="stat-label">Being worked on</span></a>
          <a class="stat" [class.alert]="replyNeeded() > 0" routerLink="/user/tickets" [queryParams]="{ status: 'waiting' }">
            <span class="stat-value">{{ count().waiting }}</span><span class="stat-label">Waiting</span>
            @if (replyNeeded() > 0) { <span class="stat-note">{{ replyNeeded() }} need{{ replyNeeded() === 1 ? 's' : '' }} your reply</span> }
          </a>
          <a class="stat" routerLink="/user/tickets" [queryParams]="{ status: 'done' }"><span class="stat-value">{{ count().done }}</span><span class="stat-label">Resolved or closed</span></a>
        </div>

        <div class="stack">
          <section class="card">
            <div class="card-head"><h2>Where your tickets are</h2></div>
            <div class="card-body"><app-pipeline [tickets]="tickets()" listPath="/user/tickets" /></div>
          </section>

          <section class="card">
            <div class="card-head"><h2>Latest tickets</h2><a routerLink="/user/tickets">See all</a></div>
            @if (loading()) {
              <app-skeleton [count]="3" />
            } @else if (recent().length === 0) {
              <app-empty icon="ticket" heading="No tickets yet" message="Raise one when something breaks or you need something set up.">
                <a class="btn btn-primary" routerLink="/user/new">Raise a ticket</a>
              </app-empty>
            } @else {
              <app-ticket-list [tickets]="recent()" role="USER" [showRequester]="false" />
            }
          </section>
        </div>
      }
    </div>
  `,
})
export class UserDashboard implements OnInit {
  private readonly api = inject(UserApi);
  protected readonly hello = greeting(inject(AuthService).displayName());
  protected readonly tickets = signal<Ticket[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly count = computed(() => {
    const c = { open: 0, active: 0, waiting: 0, done: 0 };
    for (const t of this.tickets()) c[statusGroupOf(t.status)]++;
    return c;
  });
  protected readonly replyNeeded = computed(() => this.tickets().filter((t) => t.status === 'WAITING_FOR_USER').length);
  protected readonly recent = computed(() =>
    [...this.tickets()].sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)).slice(0, 5),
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
        this.error.set(errorMessage(err, 'We couldn’t load your tickets.'));
        this.loading.set(false);
      },
    });
  }
}
