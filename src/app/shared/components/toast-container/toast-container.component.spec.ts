import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { NotificationService, ToastMessage } from '../../../core/services/notification.service';
import { ToastContainerComponent } from './toast-container.component';

describe('ToastContainerComponent', () => {
  let toastsSignal: ReturnType<typeof signal<ToastMessage[]>>;
  let dismissSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    toastsSignal = signal<ToastMessage[]>([]);
    dismissSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [ToastContainerComponent],
      providers: [
        {
          provide: NotificationService,
          useValue: { toasts: toastsSignal, dismiss: dismissSpy },
        },
      ],
    }).compileComponents();
  });

  it('renders nothing when there are no active toasts', () => {
    const fixture = TestBed.createComponent(ToastContainerComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.toast-stack')).toBeNull();
  });

  it('renders error and success toasts with matching ARIA roles', () => {
    toastsSignal.set([
      { id: 't-1', kind: 'error', text: 'Failed to save' },
      { id: 't-2', kind: 'success', text: 'Saved successfully' },
    ]);

    const fixture = TestBed.createComponent(ToastContainerComponent);
    fixture.detectChanges();

    const toasts = (fixture.nativeElement as HTMLElement).querySelectorAll('.toast');
    expect(toasts).toHaveLength(2);
    expect(toasts[0].getAttribute('role')).toBe('alert');
    expect(toasts[0].textContent).toContain('Failed to save');
    expect(toasts[1].getAttribute('role')).toBe('status');
    expect(toasts[1].textContent).toContain('Saved successfully');
  });

  it('calls NotificationService.dismiss with toast id when close button is clicked', () => {
    toastsSignal.set([{ id: 't-1', kind: 'error', text: 'Failed to save' }]);

    const fixture = TestBed.createComponent(ToastContainerComponent);
    fixture.detectChanges();

    const closeBtn = (fixture.nativeElement as HTMLElement).querySelector(
      '.toast-close',
    ) as HTMLButtonElement;
    closeBtn.click();

    expect(dismissSpy).toHaveBeenCalledWith('t-1');
  });
});
