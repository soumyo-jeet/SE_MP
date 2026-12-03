import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { statusGroupOf, StatusGroup, STATUS_GROUPS, Ticket } from '../core/models';

/** A segmented bar showing where tickets sit in the workflow; each segment links to the filtered list. */
@Component({
  selector: 'app-pipeline',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pipeline-bar" role="img" [attr.aria-label]="summary()">
      @if (total() === 0) {
        <span class="empty"></span>
      } @else {
        @for (g of groups(); track g.id) {
          @if (g.count > 0) {
            <span [class]="'g-' + g.id" [style.flex-grow]="g.count"></span>
          }
        }
      }
    </div>
    <div class="pipeline-legend">
      @for (g of groups(); track g.id) {
        <a [routerLink]="listPath()" [queryParams]="{ status: g.id }">
          <span class="lg-top"><span class="dot" [class]="'g-' + g.id"></span>{{ g.label }}</span>
          <strong>{{ g.count }}</strong>
        </a>
      }
    </div>
  `,
})
export class StatusPipeline {
  readonly tickets = input.required<Ticket[]>();
  readonly listPath = input.required<string>();

  protected readonly groups = computed(() => {
    const counts: Record<StatusGroup, number> = { open: 0, active: 0, waiting: 0, done: 0 };
    for (const t of this.tickets()) counts[statusGroupOf(t.status)]++;
    return STATUS_GROUPS.map((g) => ({ id: g.id, label: g.label, count: counts[g.id] }));
  });
  protected readonly total = computed(() => this.tickets().length);
  protected readonly summary = computed(() =>
    this.groups()
      .map((g) => `${g.count} ${g.label.toLowerCase()}`)
      .join(', '),
  );
}
