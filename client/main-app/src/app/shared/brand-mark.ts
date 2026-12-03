import { Component } from '@angular/core';

/** Ticket stub with signal bars: the product's logo. */
@Component({
  selector: 'app-brand-mark',
  template: `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#34c1ae" />
    <rect x="8" y="17" width="3.6" height="7" rx="1" fill="#06211d" />
    <rect x="14.2" y="13" width="3.6" height="11" rx="1" fill="#06211d" />
    <rect x="20.4" y="8" width="3.6" height="16" rx="1" fill="#06211d" />
  </svg>`,
  styles: `:host { display: inline-flex; line-height: 0; }`,
})
export class BrandMark {}
