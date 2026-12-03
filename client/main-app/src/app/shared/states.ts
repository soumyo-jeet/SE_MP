import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-empty',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="empty">
    <span class="empty-icon"><app-icon [name]="icon()" [size]="24" /></span>
    <h3>{{ heading() }}</h3>
    @if (message()) {
      <p>{{ message() }}</p>
    }
    <ng-content />
  </div>`,
})
export class EmptyState {
  readonly icon = input('inbox');
  readonly heading = input.required<string>();
  readonly message = input('');
}

@Component({
  selector: 'app-error-banner',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="banner banner-error" role="alert">
    <app-icon name="alert" />
    <span class="grow">{{ message() }}</span>
    @if (retryable()) {
      <button type="button" class="link-btn" (click)="retry.emit()">Try again</button>
    }
  </div>`,
})
export class ErrorBanner {
  readonly message = input.required<string>();
  readonly retryable = input(true);
  readonly retry = output<void>();
}

@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (row of rows(); track row) {
    <div class="sk-row" aria-hidden="true">
      <div class="skeleton" style="height: 16px; width: 46%"></div>
      <div class="skeleton" style="height: 12px; width: 28%"></div>
    </div>
  }
  <span class="sr-only" role="status">Loading</span>`,
})
export class ListSkeleton {
  readonly count = input(5);
  protected rows() {
    return Array.from({ length: this.count() }, (_, i) => i);
  }
}
