import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ApiError } from '../../core/models/api-error';
import { SkillDefinition } from '../../core/models/skill.model';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { ManageSkillsComponent } from './manage-skills.component';

describe('ManageSkillsComponent', () => {
  const definitions: SkillDefinition[] = [
    { id: 's-1', name: 'Angular', categories: ['Frontend'] },
    { id: 's-2', name: 'PostgreSQL', categories: ['Database'] },
  ];

  let skillsServiceMock: {
    definitions: ReturnType<typeof signal<SkillDefinition[]>>;
    tags: ReturnType<typeof signal<string[]>>;
    loadSkills: ReturnType<typeof vi.fn>;
    loadTags: ReturnType<typeof vi.fn>;
    createTag: ReturnType<typeof vi.fn>;
    deleteTag: ReturnType<typeof vi.fn>;
    createSkill: ReturnType<typeof vi.fn>;
    updateSkill: ReturnType<typeof vi.fn>;
    deleteSkill: ReturnType<typeof vi.fn>;
  };
  let notificationsMock: { showError: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    skillsServiceMock = {
      definitions: signal(definitions),
      tags: signal(['Frontend', 'Database']),
      loadSkills: vi.fn().mockReturnValue(of({ definitions, memberSkills: [], presets: [] })),
      loadTags: vi.fn().mockReturnValue(of(['Frontend', 'Database'])),
      createTag: vi.fn().mockReturnValue(of({ name: 'Cloud' })),
      deleteTag: vi.fn().mockReturnValue(of(void 0)),
      createSkill: vi.fn().mockReturnValue(of(definitions[0])),
      updateSkill: vi.fn().mockReturnValue(of(definitions[0])),
      deleteSkill: vi.fn().mockReturnValue(of(void 0)),
    };
    notificationsMock = { showError: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ManageSkillsComponent],
      providers: [
        { provide: SkillsService, useValue: skillsServiceMock },
        { provide: NotificationService, useValue: notificationsMock },
      ],
    }).compileComponents();
  });

  it('loads skills and tags on init and reports error toast if loading fails', () => {
    skillsServiceMock.loadSkills.mockReturnValueOnce(
      throwError(() => new ApiError('Catalog unavailable', 500)),
    );

    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.loading()).toBe(false);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Catalog unavailable');
  });

  it('filters skills by name or category', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    fixture.componentInstance.query.set('database');
    expect(fixture.componentInstance.filteredSkills().map((s) => s.id)).toEqual(['s-2']);
  });

  it('validates newTagControl and resets tag creator on createTag success', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    fixture.componentInstance.onCreateTag();
    expect(fixture.componentInstance.newTagControl.touched).toBe(true);
    expect(skillsServiceMock.createTag).not.toHaveBeenCalled();

    fixture.componentInstance.showTagCreator.set(true);
    fixture.componentInstance.newTagControl.setValue('  Cloud  ');
    fixture.componentInstance.newTagSkillIds.set(new Set(['s-1']));
    fixture.componentInstance.onCreateTag();

    expect(skillsServiceMock.createTag).toHaveBeenCalledWith('Cloud', ['s-1']);
    expect(fixture.componentInstance.savingTag()).toBe(false);
    expect(fixture.componentInstance.showTagCreator()).toBe(false);
    expect(fixture.componentInstance.newTagControl.value).toBe('');
  });

  it('removes deleted tag from selectedCategories on success and keeps it on failure', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectedCategories.set(new Set(['Frontend', 'Database']));
    skillsServiceMock.deleteTag.mockReturnValueOnce(
      throwError(() => new ApiError('Delete tag failed', 500)),
    );

    fixture.componentInstance.onDeleteTag('Frontend');

    expect(Array.from(fixture.componentInstance.selectedCategories())).toEqual([
      'Frontend',
      'Database',
    ]);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Delete tag failed');

    fixture.componentInstance.onDeleteTag('Frontend');
    expect(Array.from(fixture.componentInstance.selectedCategories())).toEqual(['Database']);
  });

  it('requires at least one selected tag before submitting a valid skill name', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    fixture.componentInstance.form.controls.name.setValue('Docker');
    fixture.componentInstance.selectedCategories.set(new Set());
    fixture.componentInstance.onSubmit();

    expect(fixture.componentInstance.categoryError()).toBe('Select at least one tag.');
    expect(skillsServiceMock.createSkill).not.toHaveBeenCalled();
  });

  it('creates a new skill when editingId is null and closes form on success', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    fixture.componentInstance.startNew();
    fixture.componentInstance.form.controls.name.setValue('  TypeScript  ');
    fixture.componentInstance.onSubmit();

    expect(skillsServiceMock.createSkill).toHaveBeenCalledWith({
      name: 'TypeScript',
      categories: ['Frontend'],
    });
    expect(fixture.componentInstance.saving()).toBe(false);
    expect(fixture.componentInstance.showForm()).toBe(false);
  });

  it('updates an existing skill when editingId is set and shows error toast on failure', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    fixture.componentInstance.startEdit(definitions[0]);
    skillsServiceMock.updateSkill.mockReturnValueOnce(
      throwError(() => new ApiError('Update failed', 400)),
    );

    fixture.componentInstance.onSubmit();

    expect(skillsServiceMock.updateSkill).toHaveBeenCalledWith('s-1', {
      name: 'Angular',
      categories: ['Frontend'],
    });
    expect(fixture.componentInstance.saving()).toBe(false);
    expect(fixture.componentInstance.showForm()).toBe(true);
    expect(notificationsMock.showError).toHaveBeenCalledWith('Update failed');
  });

  it('calls deleteSkill and shows error toast when delete fails', () => {
    const fixture = TestBed.createComponent(ManageSkillsComponent);
    fixture.detectChanges();

    skillsServiceMock.deleteSkill.mockReturnValueOnce(
      throwError(() => new ApiError('Not found', 404)),
    );

    fixture.componentInstance.onDelete('s-1');

    expect(skillsServiceMock.deleteSkill).toHaveBeenCalledWith('s-1');
    expect(notificationsMock.showError).toHaveBeenCalledWith('Not found');
  });
});
