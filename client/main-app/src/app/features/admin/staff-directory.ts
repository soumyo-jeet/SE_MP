import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AdminApi } from '../../core/api';
import { errorMessage } from '../../core/errors';
import {
  DEPARTMENT_LABELS,
  Staff,
  STAFF_DEPARTMENTS,
  STAFF_STATUS_LABELS,
  STAFF_STATUSES,
  STAFF_TICKET_LIMIT,
  StaffDepartment,
  StaffStatus,
} from '../../core/models';
import { Avatar, StaffStatusBadge, WorkloadMeter } from '../../shared/badges';
import { Icon } from '../../shared/icon';
import { EmptyState, ErrorBanner, ListSkeleton } from '../../shared/states';

@Component({
  selector: 'app-staff-directory',
  imports: [RouterLink, Icon, Avatar, StaffStatusBadge, WorkloadMeter, EmptyState, ErrorBanner, ListSkeleton],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1 class="page-title">Staff directory</h1>
          <p class="page-sub">Everyone who can be assigned tickets, with how many they hold right now.</p>
        </div>
        <div class="page-actions"><a class="btn btn-primary" routerLink="/admin/staff/new"><app-icon name="userPlus" [size]="16" /> Add staff member</a></div>
      </div>

      @if (error()) {
        <app-error-banner [message]="error()" (retry)="reload()" />
      } @else {
        <section class="card">
          <div class="toolbar">
            <div class="input-wrap has-icon search">
              <span class="lead"><app-icon name="search" [size]="17" /></span>
              <input class="input" type="search" style="padding-right: 12px" placeholder="Search by name or email" aria-label="Search staff" [value]="search()" (input)="search.set($any($event.target).value)" />
            </div>
            <select class="select" aria-label="Filter by department" [value]="department()" (change)="department.set($any($event.target).value)">
              <option value="">All departments</option>
              @for (d of departments; track d) { <option [value]="d">{{ labels[d] }}</option> }
            </select>
            <select class="select" aria-label="Filter by status" [value]="status()" (change)="status.set($any($event.target).value)">
              <option value="">Any status</option>
              @for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }
            </select>
          </div>

          @if (loading()) {
            <app-skeleton [count]="4" />
          } @else if (staffs().length === 0) {
            <app-empty icon="users" heading="No staff members yet" message="Add staff so you can assign them tickets.">
              <a class="btn btn-primary" routerLink="/admin/staff/new">Add staff member</a>
            </app-empty>
          } @else if (visible().length === 0) {
            <app-empty icon="search" heading="No one matches these filters" message="Try another department or status.">
              <button type="button" class="btn btn-outline" (click)="clear()">Clear filters</button>
            </app-empty>
          } @else {
            <div class="result-line"><span>{{ visible().length }} of {{ staffs().length }} staff members</span></div>
            <div class="staff-grid">
              @for (s of visible(); track s.id) {
                <article class="staff-card">
                  <div class="top">
                    <app-avatar [name]="s.username" size="lg" />
                    <div style="min-width: 0">
                      <div class="person-name truncate">{{ s.username }}</div>
                      <a class="truncate" style="display: block; font-size: 13.5px" [href]="'mailto:' + s.email">{{ s.email }}</a>
                    </div>
                  </div>
                  <div class="row row-wrap">
                    <span class="tag">{{ labels[s.department] }}</span>
                    <app-staff-status [value]="s.status" />
                  </div>
                  <div class="meta">
                    <span>{{ load(s) }} of {{ limit }} tickets held</span>
                    <app-meter [used]="load(s)" [limit]="limit" />
                  </div>
                </article>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class StaffDirectory implements OnInit {
  private readonly api = inject(AdminApi);
  protected readonly departments = STAFF_DEPARTMENTS;
  protected readonly labels = DEPARTMENT_LABELS;
  protected readonly statuses = STAFF_STATUSES;
  protected readonly statusLabels = STAFF_STATUS_LABELS;
  protected readonly limit = STAFF_TICKET_LIMIT;

  protected readonly staffs = signal<Staff[]>([]);
  protected readonly loads = signal(new Map<number, number>());
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly department = signal<StaffDepartment | ''>('');
  protected readonly status = signal<StaffStatus | ''>('');

  protected readonly visible = computed(() => {
    const needle = this.search().trim().toLowerCase();
    return this.staffs().filter(
      (s) =>
        (!this.department() || s.department === this.department()) &&
        (!this.status() || s.status === this.status()) &&
        (!needle || `${s.username} ${s.email}`.toLowerCase().includes(needle)),
    );
  });

  ngOnInit(): void {
    this.reload();
  }

  protected load(s: Staff): number {
    return this.loads().get(s.id) ?? 0;
  }

  protected reload(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({ staffs: this.api.staffs(), tickets: this.api.tickets() }).subscribe({
      next: ({ staffs, tickets }) => {
        const loads = new Map<number, number>();
        for (const t of tickets) if (t.staffId !== null) loads.set(t.staffId, (loads.get(t.staffId) ?? 0) + 1);
        this.loads.set(loads);
        this.staffs.set(staffs);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(errorMessage(err, 'We couldn’t load the staff directory.'));
        this.loading.set(false);
      },
    });
  }


  protected clear(): void {
    this.search.set('');
    this.department.set('');
    this.status.set('');
  }
}
