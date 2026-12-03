import { TestBed } from '@angular/core/testing';
import { SkillBadgeComponent } from './skill-badge.component';

describe('SkillBadgeComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SkillBadgeComponent],
    }).compileComponents();
  });

  it('renders level and tier label with default tier colors when bgColor is omitted', () => {
    const fixture = TestBed.createComponent(SkillBadgeComponent);
    fixture.componentRef.setInput('level', 7);
    fixture.detectChanges();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.badge') as HTMLElement;
    expect(badge.textContent?.trim()).toBe('7/10 · Advanced');
    expect(badge.classList.contains('outlined-gradient-text')).toBe(false);
    expect(badge.style.backgroundColor).toBe('rgb(220, 252, 231)');
    expect(badge.style.color).toBe('rgb(21, 128, 61)');
  });

  it('applies custom background color and outlined-gradient-text class when bgColor is set', () => {
    const fixture = TestBed.createComponent(SkillBadgeComponent);
    fixture.componentRef.setInput('level', 9);
    fixture.componentRef.setInput('bgColor', '#123456');
    fixture.detectChanges();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.badge') as HTMLElement;
    expect(badge.classList.contains('outlined-gradient-text')).toBe(true);
    expect(badge.style.backgroundColor).toBe('rgb(18, 52, 86)');
    expect(badge.style.color).toBe('');
  });

  it('treats whitespace-only bgColor as unset and falls back to tier styling', () => {
    const fixture = TestBed.createComponent(SkillBadgeComponent);
    fixture.componentRef.setInput('level', 0);
    fixture.componentRef.setInput('bgColor', '   ');
    fixture.detectChanges();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.badge') as HTMLElement;
    expect(fixture.componentInstance.hasCustomBg()).toBe(false);
    expect(badge.textContent?.trim()).toBe('0/10 · None');
    expect(badge.style.backgroundColor).toBe('rgb(241, 245, 249)');
  });
});
