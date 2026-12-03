import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  const mockAuthService = {
    login: vi.fn(),
  };

  beforeEach(async () => {
    mockAuthService.login.mockReset();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideRouter([{ path: 'my-learning', component: LoginComponent }]),
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compileComponents();
  });

  it('fills demo credentials and submits valid form', () => {
    mockAuthService.login.mockReturnValue(
      of({
        user: {
          id: 'u-1',
          name: 'Alex Rivera',
          email: 'alex.manager@company.dev',
          role: 'manager',
          title: 'Engineering Team Lead',
        },
      }),
    );

    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    component.fillDemo('manager');
    expect(component.form.controls.password.value).toBe('');
    component.form.controls.password.setValue('FrontendAcademy2026');
    component.onSubmit();

    expect(mockAuthService.login).toHaveBeenCalledWith({
      email: 'alex.manager@company.dev',
      password: 'FrontendAcademy2026',
    });
  });

  it('does not call login when form is invalid', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    component.onSubmit();

    expect(mockAuthService.login).not.toHaveBeenCalled();
    expect(component.form.invalid).toBe(true);
  });

  it('shows error message when login fails', () => {
    mockAuthService.login.mockReturnValue(
      throwError(() => ({ error: { message: 'Invalid email or password' } })),
    );

    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    component.fillDemo('member');
    component.form.controls.password.setValue('FrontendAcademy2026');
    component.onSubmit();

    expect(component.errorMessage()).toBe('Invalid email or password');
  });
});
