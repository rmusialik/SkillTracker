import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CourseTemplate } from '../../../core/models/course.model';
import { CourseFormComponent } from './course-form.component';

describe('CourseFormComponent', () => {
  const sampleTemplate: CourseTemplate = {
    id: 'tpl-1',
    title: 'RxJS Essentials',
    category: 'Frontend',
    skillIds: ['s-rxjs'],
    chapters: [
      { title: 'Streams', durationMinutes: 25 },
      { title: 'Operators', durationMinutes: 40 },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CourseFormComponent],
    }).compileComponents();
  });

  it('marks controls touched and does not emit when submitting an invalid form', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.componentRef.setInput('defaultUserId', 'u-1');
    fixture.detectChanges();

    const submitSpy = vi.spyOn(fixture.componentInstance.submitCourse, 'emit');
    const templateSpy = vi.spyOn(fixture.componentInstance.saveTemplate, 'emit');

    fixture.componentInstance.onSubmit();

    expect(fixture.componentInstance.form.controls.title.touched).toBe(true);
    expect(fixture.componentInstance.form.controls.dueDate.touched).toBe(true);
    expect(submitSpy).not.toHaveBeenCalled();
    expect(templateSpy).not.toHaveBeenCalled();
  });

  it('does not emit submitCourse when neither userId nor defaultUserId is provided', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.detectChanges();

    const submitSpy = vi.spyOn(fixture.componentInstance.submitCourse, 'emit');
    fixture.componentInstance.form.patchValue({
      title: 'Valid Course',
      category: 'Frontend',
      dueDate: '2099-12-31',
    });
    fixture.componentInstance.chapters.at(0).patchValue({ title: 'Chapter 1' });

    fixture.componentInstance.onSubmit();

    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('emits normalized submitCourse payload with trimmed chapters and rounded positive durations', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.componentRef.setInput('defaultUserId', 'u-2');
    fixture.detectChanges();

    const submitSpy = vi.spyOn(fixture.componentInstance.submitCourse, 'emit');
    const templateSpy = vi.spyOn(fixture.componentInstance.saveTemplate, 'emit');

    fixture.componentInstance.selectedSkillIds.set(new Set(['s-1']));
    fixture.componentInstance.form.patchValue({
      title: 'Angular Architecture',
      category: 'Frontend',
      dueDate: '2099-12-31',
    });
    fixture.componentInstance.chapters.at(0).patchValue({
      title: '  Signals  ',
      durationMinutes: 44.6,
    });
    fixture.componentInstance.addChapter();
    fixture.componentInstance.chapters.at(1).patchValue({
      title: 'Routing',
      durationMinutes: 0,
    });

    fixture.componentInstance.onSubmit();

    expect(submitSpy).toHaveBeenCalledWith({
      userId: 'u-2',
      title: 'Angular Architecture',
      category: 'Frontend',
      skillIds: ['s-1'],
      chapters: [{ title: 'Signals', durationMinutes: 45 }, { title: 'Routing' }],
      dueDate: '2099-12-31',
    });
    expect(templateSpy).not.toHaveBeenCalled();
  });

  it('emits both saveTemplate and submitCourse when saveAsTemplate is enabled', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.componentRef.setInput('defaultUserId', 'u-2');
    fixture.detectChanges();

    const submitSpy = vi.spyOn(fixture.componentInstance.submitCourse, 'emit');
    const templateSpy = vi.spyOn(fixture.componentInstance.saveTemplate, 'emit');

    fixture.componentInstance.saveAsTemplate.set(true);
    fixture.componentInstance.form.patchValue({
      title: 'Testing Course',
      category: 'QA',
      dueDate: '2099-12-31',
    });
    fixture.componentInstance.chapters.at(0).patchValue({ title: 'Intro', durationMinutes: 20 });

    fixture.componentInstance.onSubmit();

    expect(templateSpy).toHaveBeenCalledWith({
      title: 'Testing Course',
      category: 'QA',
      skillIds: [],
      chapters: [{ title: 'Intro', durationMinutes: 20 }],
    });
    expect(submitSpy).toHaveBeenCalledTimes(1);
  });

  it('clears dueDate validation and emits only saveTemplate in templateOnly mode', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.componentRef.setInput('templateOnly', true);
    fixture.detectChanges();

    const submitSpy = vi.spyOn(fixture.componentInstance.submitCourse, 'emit');
    const templateSpy = vi.spyOn(fixture.componentInstance.saveTemplate, 'emit');

    fixture.componentInstance.form.patchValue({
      title: 'Reusable Template',
      category: 'Backend',
    });
    fixture.componentInstance.chapters.at(0).patchValue({ title: 'Setup' });

    fixture.componentInstance.onSubmit();

    expect(fixture.componentInstance.form.controls.dueDate.valid).toBe(true);
    expect(templateSpy).toHaveBeenCalledWith({
      title: 'Reusable Template',
      category: 'Backend',
      skillIds: [],
      chapters: [{ title: 'Setup' }],
    });
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('populates form fields, skills, and chapters from initialTemplate and resets saveAsTemplate', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.componentInstance.saveAsTemplate.set(true);
    fixture.componentRef.setInput('initialTemplate', sampleTemplate);
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.title.value).toBe('RxJS Essentials');
    expect(fixture.componentInstance.form.controls.category.value).toBe('Frontend');
    expect(Array.from(fixture.componentInstance.selectedSkillIds())).toEqual(['s-rxjs']);
    expect(fixture.componentInstance.chapters.length).toBe(2);
    expect(fixture.componentInstance.chapters.at(0).value).toEqual({
      title: 'Streams',
      durationMinutes: 25,
    });
    expect(fixture.componentInstance.saveAsTemplate()).toBe(false);
  });

  it('adds chapters and prevents removing the final remaining chapter', () => {
    const fixture = TestBed.createComponent(CourseFormComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.chapters.length).toBe(1);
    fixture.componentInstance.removeChapter(0);
    expect(fixture.componentInstance.chapters.length).toBe(1);

    fixture.componentInstance.addChapter();
    expect(fixture.componentInstance.chapters.length).toBe(2);

    fixture.componentInstance.removeChapter(0);
    expect(fixture.componentInstance.chapters.length).toBe(1);
  });
});
