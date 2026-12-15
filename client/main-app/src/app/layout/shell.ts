import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { labelize } from '../core/models';
import { ThemeService } from '../core/theme.service';
import { Avatar } from '../shared/badges';
import { BrandMark } from '../shared/brand-mark';
import { Icon } from '../shared/icon';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  exact: boolean;
}

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Avatar, BrandMark],
  template: `
    <div class="app" [class.nav-open]="navOpen()">
      <header class="mobilebar">
        <button type="button" class="btn btn-ghost btn-icon" aria-label="Open menu" [attr.aria-expanded]="navOpen()" aria-controls="sidebar" (click)="navOpen.set(true)">
          <app-icon name="menu" [size]="22" />
        </button>
        <a class="brand" [routerLink]="auth.homeFor()"><app-brand-mark /> Helpdesk</a>
      </header>

      <aside class="sidebar" id="sidebar">
        <a class="brand" [routerLink]="auth.homeFor()"><app-brand-mark /> Helpdesk</a>
        <p class="nav-label">{{ workspace() }}</p>
        <nav class="nav" aria-label="Main" (click)="navOpen.set(false)">
          @for (item of items(); track item.link) {
            <a [routerLink]="item.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: item.exact }">
              <app-icon [name]="item.icon" /> {{ item.label }}
            </a>
          }
        </nav>
        <div class="side-foot">
          <div class="me">
            <app-avatar [name]="auth.displayName()" />
            <div class="me-text">
              <div class="me-name truncate">{{ auth.displayName() }}</div>
              <div class="me-sub truncate" [attr.title]="auth.name() || auth.displayName()">{{ roleLabel() }} · {{ auth.name() || auth.displayName() }}</div>
            </div>
          </div>
          <div class="side-actions">
            <button type="button" class="side-btn square" (click)="theme.toggle()" [attr.aria-label]="theme.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'">
              <app-icon [name]="theme.theme() === 'dark' ? 'sun' : 'moon'" />
            </button>
            <button type="button" class="side-btn" (click)="auth.logout()"><app-icon name="logout" /> Sign out</button>
          </div>
        </div>
      </aside>
      <div class="scrim" (click)="navOpen.set(false)"></div>

      <main class="main"><router-outlet /></main>
    </div>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly navOpen = signal(false);
  private readonly router = inject(Router);

  protected readonly roleLabel = computed(() => labelize(this.auth.role()));
  protected readonly workspace = computed(() => {
    switch (this.auth.role()) {
      case 'ADMIN':
        return 'Administration';
      case 'STAFF':
        return 'Support workspace';
      default:
        return 'Your requests';
    }
  });

  protected readonly items = computed<NavItem[]>(() => {
    switch (this.auth.role()) {
      case 'ADMIN':
        return [
          { label: 'Overview', icon: 'dashboard', link: '/admin', exact: true },
          { label: 'All tickets', icon: 'ticket', link: '/admin/tickets', exact: false },
          { label: 'Staff directory', icon: 'users', link: '/admin/staff', exact: true },
          { label: 'Add staff member', icon: 'userPlus', link: '/admin/staff/new', exact: true },
          { label: 'Add administrator', icon: 'shield', link: '/admin/administrators/new', exact: true },
        ];
      case 'STAFF':
        return [
          { label: 'Overview', icon: 'dashboard', link: '/staff', exact: true },
          { label: 'Assigned tickets', icon: 'ticket', link: '/staff/tickets', exact: false },
        ];
      default:
        return [
          { label: 'Overview', icon: 'dashboard', link: '/user', exact: true },
          { label: 'My tickets', icon: 'ticket', link: '/user/tickets', exact: false },
          { label: 'New ticket', icon: 'plus', link: '/user/new', exact: true },
        ];
    }
  });
}
