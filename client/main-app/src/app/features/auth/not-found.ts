import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { BrandMark } from '../../shared/brand-mark';
import { Icon } from '../../shared/icon';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, BrandMark, Icon],
  template: `
    <main class="auth-main" style="min-height: 100dvh">
      <div class="auth-card" style="text-align: center">
        <a class="brand" style="color: var(--ink); justify-content: center; padding: 0 0 28px" routerLink="/"><app-brand-mark /> Helpdesk</a>
        <h1>This page doesn’t exist</h1>
        <p class="lede">The link may be old, or the page may have moved.</p>
        <a class="btn btn-primary" [routerLink]="auth.isAuthenticated() ? auth.homeFor() : '/login'">
          <app-icon name="arrowLeft" [size]="16" /> {{ auth.isAuthenticated() ? 'Back to your workspace' : 'Back to sign in' }}
        </a>
      </div>
    </main>
  `,
})
export class NotFound {
  protected readonly auth = inject(AuthService);
}
