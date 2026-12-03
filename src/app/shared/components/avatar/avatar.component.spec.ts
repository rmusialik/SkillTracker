import { TestBed } from '@angular/core/testing';
import { AvatarComponent } from './avatar.component';

describe('AvatarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AvatarComponent],
    }).compileComponents();
  });

  it('renders first and last initials for multi-word names', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name', 'Alex Jordan Rivera');
    fixture.detectChanges();

    expect(fixture.componentInstance.initials()).toBe('AR');
    expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe('AR');
  });

  it('renders first two characters for single-word names and ? for blank names', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name', 'Samira');
    fixture.detectChanges();
    expect(fixture.componentInstance.initials()).toBe('SA');

    fixture.componentRef.setInput('name', '   ');
    fixture.detectChanges();
    expect(fixture.componentInstance.initials()).toBe('?');
  });

  it('applies size modifier class when size is sm or lg', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name', 'Alex Rivera');
    fixture.componentRef.setInput('size', 'lg');
    fixture.detectChanges();

    const el = (fixture.nativeElement as HTMLElement).querySelector('.avatar') as HTMLElement;
    expect(el.classList.contains('lg')).toBe(true);
  });
});
