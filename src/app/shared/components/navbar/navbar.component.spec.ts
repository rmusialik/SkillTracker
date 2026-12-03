import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { User } from '../../../core/models/user.model';
import { AuthService } from '../../../core/services/auth.service';
import { NavbarComponent } from './navbar.component';

describe('NavbarComponent', () => {
  let currentUserSignal: ReturnType<typeof signal<User | null>>;
  let isManagerSignal: ReturnType<typeof signal<boolean>>;
  let logoutSpy: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    currentUserSignal = signal<User | null>({
      id: 'u-2',
      name: 'Samira Patel',
      email: 'samira@company.dev',
      role: 'member',
      title: 'Developer',
    });
    isManagerSignal = signal(false);
    logoutSpy = vi.fn();

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: currentUserSignal,
            isManager: isManagerSignal,
            logout: logoutSpy,
          },
        },
      ],
    }).compileComponents();
  });

  it('hides manager-only navigation links for regular members', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('My Learning');
    expect(text).toContain('Skills Matrix');
    expect(text).not.toContain('Team Overview');
    expect(text).not.toContain('Course Catalog');
    expect(text).not.toContain('Skills Catalog');
  });

  it('shows manager navigation links when isManager is true', () => {
    isManagerSignal.set(true);
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Team Overview');
    expect(text).toContain('Course Catalog');
    expect(text).toContain('Skills Catalog');
  });

  it('displays current user name and role and calls logout on Sign Out click', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Samira Patel');
    expect(el.textContent).toContain('member');

    (el.querySelector('.btn-logout') as HTMLButtonElement).click();
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
