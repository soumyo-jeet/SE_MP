import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { timeAgo } from '../core/dates';
import { CATEGORY_LABELS, isFinished, Role, Ticket } from '../core/models';
import { Avatar, PriorityBadge, StatusBadge } from './badges';
import { Icon } from './icon';

/** One ticket per row: priority spine, title, status, priority, owner and (for admins) actions. */
@Component({
  selector: 'app-ticket-list',
  imports: [RouterLink, DatePipe, Icon, Avatar, StatusBadge, PriorityBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--aw]': "role() === 'ADMIN' ? '156px' : '44px'" },
  template: `
    <div class="tlist-head" aria-hidden="true">
      <span>Ticket</span>
      <span>Status</span>
      <span>Priority</span>
      <span>Assigned to</span>
      <span></span>
    </div>
    <ul role="list">
      @for (t of tickets(); track t.id) {
        <li class="trow" [class]="'pri-' + t.priority.toLowerCase()" [class.is-done]="finished(t)">
          <span class="spine" aria-hidden="true"></span>
          <div class="tmain">
            <a class="ttitle" [routerLink]="[base(), t.id]">{{ t.title }}</a>
            <div class="tmeta">
              <span class="id">#{{ t.id }}</span>
              <span>{{ categories[t.category] }}</span>
              @if (showRequester()) {
                <span>{{ t.userName }}</span>
              }
              <span [attr.title]="(t.createdAt | date: 'medium') ?? ''">{{ ago(t) }}</span>
            </div>
          </div>
          <div class="cellgroup">
            <div class="tstatus"><app-status [value]="t.status" /></div>
            <div class="tpri"><app-priority [value]="t.priority" /></div>
            @if (t.staffName) {
              <div class="tassignee"><app-avatar [name]="t.staffName" size="sm" /><span class="truncate">{{ t.staffName }}</span></div>
            } @else {
              <div class="tassignee none">Unassigned</div>
            }
          </div>
          <div class="tactions">
            @if (role() === 'ADMIN') {
              <button type="button" class="btn btn-outline btn-sm" (click)="assign.emit(t)">
                {{ t.staffId === null ? 'Assign' : 'Reassign' }}
              </button>
              <button type="button" class="btn btn-ghost btn-icon btn-sm" [attr.aria-label]="'Delete ticket ' + t.id" (click)="remove.emit(t)">
                <app-icon name="trash" [size]="16" />
              </button>
            } @else {
              <a class="btn btn-ghost btn-icon btn-sm" [routerLink]="[base(), t.id]" [attr.aria-label]="'Open ticket ' + t.id">
                <app-icon name="chevronRight" [size]="18" />
              </a>
            }
          </div>
        </li>
      }
    </ul>
  `,
})
export class TicketList {
  readonly tickets = input.required<Ticket[]>();
  readonly role = input.required<Role>();
  readonly showRequester = input(true);
  readonly assign = output<Ticket>();
  readonly remove = output<Ticket>();

  protected readonly categories = CATEGORY_LABELS;
  protected readonly base = computed(() => `/${this.role().toLowerCase()}/tickets`);

  protected finished(t: Ticket): boolean {
    return isFinished(t.status);
  }

  protected ago(t: Ticket): string {
    return timeAgo(t.createdAt);
  }
}
