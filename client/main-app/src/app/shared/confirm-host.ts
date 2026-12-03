import { Component, inject } from '@angular/core';
import { ConfirmService } from '../core/confirm.service';
import { Modal } from './modal';

@Component({
  selector: 'app-confirm-host',
  imports: [Modal],
  template: `
    @if (confirm.request(); as req) {
      <app-modal labelledBy="confirm-title" (dismiss)="confirm.answer(false)">
        <div class="modal-head">
          <h2 id="confirm-title">{{ req.title }}</h2>
          <p>{{ req.message }}</p>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-outline" (click)="confirm.answer(false)">{{ req.cancelLabel ?? 'Cancel' }}</button>
          <button
            type="button"
            class="btn"
            [class.btn-danger-solid]="req.tone === 'danger'"
            [class.btn-primary]="req.tone !== 'danger'"
            (click)="confirm.answer(true)"
          >
            {{ req.confirmLabel ?? 'Confirm' }}
          </button>
        </div>
      </app-modal>
    }
  `,
})
export class ConfirmHost {
  protected readonly confirm = inject(ConfirmService);
}
