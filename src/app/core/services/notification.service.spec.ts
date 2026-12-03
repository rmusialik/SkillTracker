import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  describe('in browser platform', () => {
    let service: NotificationService;

    beforeEach(() => {
      vi.useFakeTimers();
      TestBed.configureTestingModule({
        providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
      });
      service = TestBed.inject(NotificationService);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('starts with an empty toast list', () => {
      expect(service.toasts()).toEqual([]);
    });

    it('adds an error toast and auto-dismisses it after 6000ms', () => {
      service.showError('Save failed');

      expect(service.toasts()).toHaveLength(1);
      expect(service.toasts()[0]).toMatchObject({ kind: 'error', text: 'Save failed' });

      vi.advanceTimersByTime(5999);
      expect(service.toasts()).toHaveLength(1);

      vi.advanceTimersByTime(1);
      expect(service.toasts()).toEqual([]);
    });

    it('adds a success toast and auto-dismisses it after 3500ms', () => {
      service.showSuccess('Saved');

      expect(service.toasts()).toHaveLength(1);
      expect(service.toasts()[0]).toMatchObject({ kind: 'success', text: 'Saved' });

      vi.advanceTimersByTime(3499);
      expect(service.toasts()).toHaveLength(1);

      vi.advanceTimersByTime(1);
      expect(service.toasts()).toEqual([]);
    });

    it('dismisses only the targeted toast by id', () => {
      service.showError('First');
      service.showSuccess('Second');
      const firstId = service.toasts()[0].id;

      service.dismiss(firstId);

      expect(service.toasts()).toHaveLength(1);
      expect(service.toasts()[0].text).toBe('Second');
    });

    it('retains at most 4 toasts, evicting the oldest', () => {
      service.showError('One');
      service.showError('Two');
      service.showError('Three');
      service.showError('Four');
      service.showError('Five');

      expect(service.toasts().map((t) => t.text)).toEqual(['Two', 'Three', 'Four', 'Five']);
    });
  });

  describe('in server platform', () => {
    it('does not schedule auto-dismiss timers on SSR', () => {
      vi.useFakeTimers();
      TestBed.configureTestingModule({
        providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
      });
      const service = TestBed.inject(NotificationService);

      service.showError('SSR warning');
      vi.advanceTimersByTime(10000);

      expect(service.toasts()).toHaveLength(1);
      vi.useRealTimers();
    });
  });
});
