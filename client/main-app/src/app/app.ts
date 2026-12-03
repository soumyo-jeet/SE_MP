import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmHost } from './shared/confirm-host';
import { Toasts } from './shared/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toasts, ConfirmHost],
  template: `<router-outlet /><app-toasts /><app-confirm-host />`,
})
export class App {}
