import { Routes } from '@angular/router';
import { homeRedirect, guestGuard, roleGuard } from './core/guards';
import { Shell } from './layout/shell';

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [homeRedirect], children: [] },

  // Public
  {
    path: 'login',
    title: 'Sign in · Helpdesk',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'signup',
    title: 'Create account · Helpdesk',
    canActivate: [guestGuard],
    data: { admin: false },
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
  },
  {
    path: 'admin/register',
    title: 'Register administrator · Helpdesk',
    canActivate: [guestGuard],
    data: { admin: true },
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
  },

  // Requesters
  {
    path: 'user',
    component: Shell,
    canActivate: [roleGuard('USER')],
    data: { role: 'USER' },
    children: [
      { path: '', title: 'Overview · Helpdesk', loadComponent: () => import('./features/dashboards/user-dashboard').then((m) => m.UserDashboard) },
      { path: 'tickets', title: 'My tickets · Helpdesk', loadComponent: () => import('./features/tickets/ticket-list-page').then((m) => m.TicketListPage) },
      { path: 'tickets/:id', title: 'Ticket · Helpdesk', loadComponent: () => import('./features/tickets/ticket-detail-page').then((m) => m.TicketDetailPage) },
      { path: 'new', title: 'New ticket · Helpdesk', loadComponent: () => import('./features/tickets/ticket-new-page').then((m) => m.TicketNewPage) },
    ],
  },

  // Support staff
  {
    path: 'staff',
    component: Shell,
    canActivate: [roleGuard('STAFF')],
    data: { role: 'STAFF' },
    children: [
      { path: '', title: 'Overview · Helpdesk', loadComponent: () => import('./features/dashboards/staff-dashboard').then((m) => m.StaffDashboard) },
      { path: 'tickets', title: 'Assigned tickets · Helpdesk', loadComponent: () => import('./features/tickets/ticket-list-page').then((m) => m.TicketListPage) },
      { path: 'tickets/:id', title: 'Ticket · Helpdesk', loadComponent: () => import('./features/tickets/ticket-detail-page').then((m) => m.TicketDetailPage) },
    ],
  },

  // Administrators
  {
    path: 'admin',
    component: Shell,
    canActivate: [roleGuard('ADMIN')],
    data: { role: 'ADMIN' },
    children: [
      { path: '', title: 'Overview · Helpdesk', loadComponent: () => import('./features/dashboards/admin-dashboard').then((m) => m.AdminDashboard) },
      { path: 'tickets', title: 'All tickets · Helpdesk', loadComponent: () => import('./features/tickets/ticket-list-page').then((m) => m.TicketListPage) },
      { path: 'tickets/:id', title: 'Ticket · Helpdesk', loadComponent: () => import('./features/tickets/ticket-detail-page').then((m) => m.TicketDetailPage) },
      { path: 'staff', title: 'Staff directory · Helpdesk', loadComponent: () => import('./features/admin/staff-directory').then((m) => m.StaffDirectory) },
      { path: 'staff/new', title: 'Add staff member · Helpdesk', loadComponent: () => import('./features/admin/staff-form').then((m) => m.StaffForm) },
      { path: 'administrators/new', title: 'Add administrator · Helpdesk', loadComponent: () => import('./features/admin/admin-form').then((m) => m.AdminForm) },
    ],
  },

  { path: '**', title: 'Not found · Helpdesk', loadComponent: () => import('./features/auth/not-found').then((m) => m.NotFound) },
];
