import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SkillDefinition } from '../../../core/models/skill.model';
import { SkillMultiSelectComponent } from './skill-multi-select.component';

describe('SkillMultiSelectComponent', () => {
  const skills: SkillDefinition[] = [
    { id: 's-1', name: 'Angular', categories: ['Frontend'] },
    { id: 's-2', name: 'Docker', categories: ['DevOps'] },
    { id: 's-3', name: 'PostgreSQL', categories: ['Database'] },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SkillMultiSelectComponent],
    }).compileComponents();
  });

  it('renders all skills, checked state, and selected count', () => {
    const fixture = TestBed.createComponent(SkillMultiSelectComponent);
    fixture.componentRef.setInput('skills', skills);
    fixture.componentRef.setInput('selectedIds', new Set(['s-1', 's-3']));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const checkboxes = el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect(checkboxes).toHaveLength(3);
    expect(checkboxes[0].checked).toBe(true);
    expect(checkboxes[1].checked).toBe(false);
    expect(checkboxes[2].checked).toBe(true);
    expect(el.querySelector('.ms-count')?.textContent).toContain('2 selected');
  });

  it('filters skills by name or category and shows empty message when none match', () => {
    const fixture = TestBed.createComponent(SkillMultiSelectComponent);
    fixture.componentRef.setInput('skills', skills);
    fixture.componentRef.setInput('selectedIds', new Set<string>());
    fixture.detectChanges();

    fixture.componentInstance.query.set('devops');
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredSkills().map((s) => s.id)).toEqual(['s-2']);

    fixture.componentInstance.query.set('nonexistent');
    fixture.detectChanges();
    expect(fixture.componentInstance.filteredSkills()).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No matching skills.');
  });

  it('emits a new Set adding an unselected skill without mutating input Set', () => {
    const initial = new Set(['s-1']);
    const fixture = TestBed.createComponent(SkillMultiSelectComponent);
    fixture.componentRef.setInput('skills', skills);
    fixture.componentRef.setInput('selectedIds', initial);
    fixture.detectChanges();

    const emitSpy = vi.spyOn(fixture.componentInstance.selectionChange, 'emit');
    fixture.componentInstance.toggle('s-2');

    expect(emitSpy).toHaveBeenCalledWith(new Set(['s-1', 's-2']));
    expect(Array.from(initial)).toEqual(['s-1']);
  });

  it('emits a new Set removing a currently selected skill', () => {
    const fixture = TestBed.createComponent(SkillMultiSelectComponent);
    fixture.componentRef.setInput('skills', skills);
    fixture.componentRef.setInput('selectedIds', new Set(['s-1', 's-2']));
    fixture.detectChanges();

    const emitSpy = vi.spyOn(fixture.componentInstance.selectionChange, 'emit');
    fixture.componentInstance.toggle('s-1');

    expect(emitSpy).toHaveBeenCalledWith(new Set(['s-2']));
  });
});
