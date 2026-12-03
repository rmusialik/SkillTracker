import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { SkillDefinition, SkillLevel } from '../../../../core/models/skill.model';
import { RolePresetBuilderComponent } from './role-preset-builder.component';

describe('RolePresetBuilderComponent', () => {
  const definitions: SkillDefinition[] = [
    { id: 's-1', name: 'Angular', categories: ['Frontend'] },
    { id: 's-2', name: 'Node.js', categories: ['Backend'] },
  ];
  const levelOptions: { value: SkillLevel; label: string }[] = [
    { value: 0, label: 'Not required' },
    { value: 5, label: '5 - Intermediate' },
    { value: 8, label: '8 - Advanced' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RolePresetBuilderComponent],
    }).compileComponents();
  });

  function createConfiguredComponent() {
    const fixture = TestBed.createComponent(RolePresetBuilderComponent);
    fixture.componentRef.setInput('definitions', definitions);
    fixture.componentRef.setInput('levelOptions', levelOptions);
    fixture.detectChanges();
    return fixture;
  }

  it('marks nameControl touched and blocks savePreset when preset name is invalid', () => {
    const fixture = createConfiguredComponent();
    const saveSpy = vi.spyOn(fixture.componentInstance.savePreset, 'emit');

    fixture.componentInstance.onSave();

    expect(fixture.componentInstance.nameControl.touched).toBe(true);
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('shows validationError when saving without any skill requirement above 0', () => {
    const fixture = createConfiguredComponent();
    const saveSpy = vi.spyOn(fixture.componentInstance.savePreset, 'emit');

    fixture.componentInstance.nameControl.setValue('Frontend Lead');
    fixture.componentInstance.onSave();
    fixture.detectChanges();

    expect(fixture.componentInstance.validationError()).toBe(
      'Select a target level (1–10) for at least one skill.',
    );
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Select a target level (1–10) for at least one skill.',
    );
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('clears validationError when a target level changes', () => {
    const fixture = createConfiguredComponent();
    fixture.componentInstance.validationError.set(
      'Select a target level (1–10) for at least one skill.',
    );

    fixture.componentInstance.onTargetChange('s-1', {
      target: { value: '8' },
    } as unknown as Event);

    expect(fixture.componentInstance.validationError()).toBeNull();
    expect(fixture.componentInstance.draftTargets()).toEqual({ 's-1': 8 });
  });

  it('emits savePreset with only requirements whose targetLevel is greater than 0', () => {
    const fixture = createConfiguredComponent();
    const saveSpy = vi.spyOn(fixture.componentInstance.savePreset, 'emit');

    fixture.componentInstance.nameControl.setValue('Frontend Lead');
    fixture.componentInstance.onTargetChange('s-1', { target: { value: '8' } } as unknown as Event);
    fixture.componentInstance.onTargetChange('s-2', { target: { value: '0' } } as unknown as Event);
    fixture.componentInstance.onSave();

    expect(saveSpy).toHaveBeenCalledWith({
      name: 'Frontend Lead',
      requirements: [{ skillId: 's-1', targetLevel: 8 }],
    });
  });
});
