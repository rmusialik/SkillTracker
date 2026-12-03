import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { Course } from '../../../core/models/course.model';
import { CourseCardComponent } from './course-card.component';

describe('CourseCardComponent', () => {
  const sampleCourse: Course = {
    id: 'c-1',
    userId: 'u-2',
    title: 'Angular Signals',
    category: 'Frontend',
    skillIds: ['s-angular'],
    chapters: [
      { id: 'ch-1', title: 'Intro', durationMinutes: 30, completed: true },
      { id: 'ch-2', title: 'Deep Dive', durationMinutes: 30, completed: false },
    ],
    status: 'in-progress',
    progressPercent: 50,
    dueDate: '2026-12-30',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CourseCardComponent],
    }).compileComponents();
  });

  it('renders course title, status, and chapter progress', () => {
    const fixture = TestBed.createComponent(CourseCardComponent);
    fixture.componentRef.setInput('course', sampleCourse);
    fixture.componentRef.setInput('skillMap', { 's-angular': 'Angular' });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Angular Signals');
    expect(el.textContent).toContain('In Progress');
    expect(el.textContent).toContain('30/60 min · 50%');
    expect(el.textContent).toContain('Angular');
  });

  it('emits chaptersChange when editable chapter checkbox toggles', () => {
    const fixture = TestBed.createComponent(CourseCardComponent);
    fixture.componentRef.setInput('course', sampleCourse);
    fixture.componentRef.setInput('editable', true);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(fixture.componentInstance.chaptersChange, 'emit');
    const checkboxes = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'input[type="checkbox"]',
    );
    const secondCheckbox = checkboxes[1] as HTMLInputElement;

    secondCheckbox.checked = true;
    secondCheckbox.dispatchEvent(new Event('change'));

    expect(emitSpy).toHaveBeenCalledWith([
      { id: 'ch-1', title: 'Intro', durationMinutes: 30, completed: true },
      { id: 'ch-2', title: 'Deep Dive', durationMinutes: 30, completed: true },
    ]);
  });
});
