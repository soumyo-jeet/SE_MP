import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApi } from '../../core/api';
import { errorMessage } from '../../core/errors';
import {
  DEPARTMENT_LABELS,
  STAFF_DEPARTMENTS,
  STAFF_TICKET_LIMIT,
  StaffDepartment,
  Staff,
  SUGGESTED_DEPARTMENT,
  Ticket,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { Avatar, WorkloadMeter } from '../../shared/badges';
import { Modal } from '../../shared/modal';

/** Pick a department, then one of its active staff, to assign or reassign a ticket. */
@Component({
  selector: 'app-assign-dialog',
  imports: [FormsModule, Modal, Avatar, WorkloadMeter],
  template: `
    <app-modal labelledBy="assign-title" (dismiss)="dismiss.emit()">
      <div class="modal-head">
        <h2 id="assign-title">{{ reassigning() ? 'Reassign' : 'Assign' }} ticket #{{ ticket().id }}</h2>
        <p>{{ ticket().title }}</p>
      </div>
      <div class="modal-body">
        @if (error()) {
          <div class="banner banner-error" role="alert" style="margin-bottom: 14px"><span class="grow">{{ error() }}</span></div>
        }
        <div class="field">
          <label class="label" for="dept">Department</label>
          <select id="dept" class="select" [ngModel]="department()" (ngModelChange)="pickDepartment($event)">
            <option value="" disabled>Choose a department</option>
            @for (d of departments; track d) {
              <option [value]="d">{{ labels[d] }}{{ d === suggested ? ' (suggested)' : '' }}</option>
            }
          </select>
        </div>

        @if (department()) {
          <div class="field">
            <span class="label">Staff member <span class="optional">Active staff only</span></span>
            @if (loading()) {
              <div class="skeleton" style="height: 56px"></div>
              <div class="skeleton" style="height: 56px"></div>
            } @else if (staff().length === 0) {
              <p class="muted" style="padding: 12px 0">No active staff in this department. Try another one.</p>
            } @else {
              <div class="pick-list" role="radiogroup" aria-label="Staff member">
                @for (s of staff(); track s.id) {
                  <label class="pick pick-row" [class.disabled]="atCapacity(s)">
                    <input type="radio" name="staff" [value]="s.id" [disabled]="atCapacity(s)" [checked]="selected() === s.id" (change)="selected.set(s.id)" />
                    <app-avatar [name]="s.username" />
                    <span class="grow">
                      <span class="person-name">{{ s.username }}</span>
                      <span class="hint" style="display: block">{{ atCapacity(s) ? 'At capacity' : s.email }}</span>
                    </span>
                    <app-meter [used]="load(s)" [limit]="limit" />
                  </label>
                }
              </div>
            }
          </div>
        }
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-outline" (click)="dismiss.emit()">Cancel</button>
        <button type="button" class="btn btn-primary" [disabled]="!selected() || saving()" (click)="save()">
          @if (saving()) { <span class="spinner"></span> Saving } @else { {{ reassigning() ? 'Reassign ticket' : 'Assign ticket' }} }
        </button>
      </div>
    </app-modal>
  `,
})
export class AssignDialog implements OnInit {
  private readonly api = inject(AdminApi);
  private readonly toasts = inject(ToastService);

  readonly ticket = input.required<Ticket>();
  readonly assigned = output<Ticket>();
  readonly dismiss = output<void>();

  protected readonly departments = STAFF_DEPARTMENTS;
  protected readonly labels = DEPARTMENT_LABELS;
  protected readonly limit = STAFF_TICKET_LIMIT;
  protected readonly department = signal<StaffDepartment | ''>('');
  protected readonly staff = signal<Staff[]>([]);
  protected readonly loads = signal<Map<number, number>>(new Map());
  protected readonly selected = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly reassigning = computed(() => this.ticket().staffId !== null);
  protected suggested: StaffDepartment = 'IT_HELP_DESK';

  ngOnInit(): void {
    this.suggested = SUGGESTED_DEPARTMENT[this.ticket().category];
    // Count how many tickets each person already holds, so full staff can be flagged.
    this.api.tickets().subscribe({
      next: (tickets) => {
        const map = new Map<number, number>();
        for (const t of tickets) if (t.staffId !== null) map.set(t.staffId, (map.get(t.staffId) ?? 0) + 1);
        this.loads.set(map);
      },
      error: () => undefined,
    });
    this.pickDepartment(this.suggested);
  }

  protected load(s: Staff): number {
    return this.loads().get(s.id) ?? 0;
  }

  /** The server blocks first-time assignment to anyone holding three tickets; reassignment isn't capped. */
  protected atCapacity(s: Staff): boolean {
    return !this.reassigning() && this.load(s) >= STAFF_TICKET_LIMIT;
  }

  protected pickDepartment(d: StaffDepartment | ''): void {
    this.department.set(d);
    this.selected.set(null);
    this.staff.set([]);
    this.error.set('');
    if (!d) return;
    this.loading.set(true);
    this.api.activeStaffIn(d).subscribe({
      next: (list) => {
        if (this.department() !== d) return;
        this.staff.set(list);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }

  protected save(): void {
    const staffId = this.selected();
    if (staffId === null || this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    const t = this.ticket();
    const request = this.reassigning() ? this.api.reassign(t.id, staffId) : this.api.assign(t.id, staffId);
    request.subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.toasts.success(`Ticket #${updated.id} ${this.reassigning() ? 'reassigned' : 'assigned'} to ${updated.staffName}.`);
        this.assigned.emit(updated);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(err, 'The assignment didn’t go through.'));
      },
    });
  }
}
