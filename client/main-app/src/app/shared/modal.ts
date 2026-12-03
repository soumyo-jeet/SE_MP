import { afterNextRender, Component, ElementRef, input, output, viewChild } from '@angular/core';

/** Thin wrapper over the native <dialog>: focus trapping, Esc and inert background come free. */
@Component({
  selector: 'app-modal',
  template: `<dialog
    #dlg
    class="modal"
    [class.wide]="wide()"
    [attr.aria-labelledby]="labelledBy()"
    (cancel)="$event.preventDefault(); dismiss.emit()"
    (click)="onBackdrop($event)"
  >
    <ng-content />
  </dialog>`,
})
export class Modal {
  readonly wide = input(false);
  readonly labelledBy = input<string | null>(null);
  readonly dismiss = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    afterNextRender(() => {
      const el = this.dialog().nativeElement;
      if (!el.open) el.showModal();
    });
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dismiss.emit();
  }
}
