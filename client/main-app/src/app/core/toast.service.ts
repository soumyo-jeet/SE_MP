import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  message: string;
  kind: 'success' | 'error' | 'info';
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private next = 0;

  success(message: string): void {
    this.push(message, 'success', 4500);
  }

  error(message: string): void {
    this.push(message, 'error', 8000);
  }

  info(message: string): void {
    this.push(message, 'info', 5000);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private push(message: string, kind: Toast['kind'], ms: number): void {
    const id = ++this.next;
    this.toasts.update((list) => [...list.slice(-3), { id, message, kind }]);
    setTimeout(() => this.dismiss(id), ms);
  }
}
