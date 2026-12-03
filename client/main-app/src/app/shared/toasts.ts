import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { Icon } from './icon';

@Component({
  selector: 'app-toasts',
  imports: [Icon],
  template: `<div class="toasts" aria-live="polite" aria-relevant="additions">
    @for (t of toastService.toasts(); track t.id) {
      <div class="toast" [class]="t.kind" [attr.role]="t.kind === 'error' ? 'alert' : 'status'">
        <app-icon class="t-ico" [name]="t.kind === 'success' ? 'checkCircle' : t.kind === 'error' ? 'alert' : 'info'" />
        <span class="grow">{{ t.message }}</span>
        <button type="button" aria-label="Dismiss" (click)="toastService.dismiss(t.id)"><app-icon name="x" [size]="16" /></button>
      </div>
    }
  </div>`,
})
export class Toasts {
  protected readonly toastService = inject(ToastService);
}
