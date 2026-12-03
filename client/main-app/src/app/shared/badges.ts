import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  PRIORITY_LABELS,
  PRIORITY_WEIGHT,
  STAFF_STATUS_LABELS,
  STATUS_LABELS,
  StaffStatus,
  TicketPriority,
  TicketStatus,
} from '../core/models';

@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'st-' + value().toLowerCase()">{{ label() }}</span>`,
})
export class StatusBadge {
  readonly value = input.required<TicketStatus>();
  protected readonly label = computed(() => STATUS_LABELS[this.value()]);
}

@Component({
  selector: 'app-staff-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="'sst-' + value().toLowerCase()">{{ label() }}</span>`,
})
export class StaffStatusBadge {
  readonly value = input.required<StaffStatus>();
  protected readonly label = computed(() => STAFF_STATUS_LABELS[this.value()]);
}

/** Signal-strength bars plus a text label, so priority never relies on colour alone. */
@Component({
  selector: 'app-priority',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="pri" [class]="'pri-' + value().toLowerCase()" [attr.data-level]="level()">
    <span class="bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
    {{ label() }}
  </span>`,
})
export class PriorityBadge {
  readonly value = input.required<TicketPriority>();
  protected readonly label = computed(() => PRIORITY_LABELS[this.value()]);
  protected readonly level = computed(() => PRIORITY_WEIGHT[this.value()]);
}

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="avatar" [class]="size() + ' c' + tone()" aria-hidden="true">{{ initials() }}</span>`,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  protected readonly initials = computed(() => {
    const parts = this.name().trim().split(/[\s._@-]+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '?') + (parts.length > 1 ? (parts[1]?.[0] ?? '') : '')).toUpperCase();
  });
  protected readonly tone = computed(() => {
    let hash = 0;
    for (const ch of this.name()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return (hash % 5) + 1;
  });
}

@Component({
  selector: 'app-meter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="meter" [class.full]="used() >= limit()" [attr.title]="used() + ' of ' + limit() + ' ticket slots used'">
    @for (slot of slots(); track $index) {
      <i [class.on]="slot < used()"></i>
    }
  </span>`,
})
export class WorkloadMeter {
  readonly used = input.required<number>();
  readonly limit = input(3);
  protected readonly slots = computed(() => Array.from({ length: this.limit() }, (_, i) => i));
}
