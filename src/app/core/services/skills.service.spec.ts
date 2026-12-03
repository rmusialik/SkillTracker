import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GradientPreset } from '../../shared/utils/color-gradient';
import { MemberSkill, RoleSkillPreset, SkillDefinition } from '../models/skill.model';
import { SkillsService } from './skills.service';

describe('SkillsService', () => {
  let service: SkillsService;
  let httpMock: HttpTestingController;

  const skillA: SkillDefinition = { id: 's-1', name: 'Angular', categories: ['Frontend'] };
  const skillB: SkillDefinition = { id: 's-2', name: 'Node.js', categories: ['Backend'] };
  const memberSkillA: MemberSkill = { userId: 'u-1', skillId: 's-1', level: 7 };
  const presetA: RoleSkillPreset = {
    id: 'rp-1',
    name: 'Frontend Lead',
    requirements: [{ skillId: 's-1', targetLevel: 8 }],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SkillsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads definitions, memberSkills, and presets and computes skillNameMap', () => {
    service.loadSkills().subscribe();

    const req = httpMock.expectOne('/api/skills');
    expect(req.request.method).toBe('GET');
    req.flush({
      definitions: [skillA, skillB],
      memberSkills: [memberSkillA],
      presets: [presetA],
    });

    expect(service.definitions()).toEqual([skillA, skillB]);
    expect(service.memberSkills()).toEqual([memberSkillA]);
    expect(service.presets()).toEqual([presetA]);
    expect(service.skillNameMap()).toEqual({ 's-1': 'Angular', 's-2': 'Node.js' });
  });

  it('returns stored skill level from getLevel and 0 when unrated', () => {
    service.loadSkills().subscribe();
    httpMock.expectOne('/api/skills').flush({
      definitions: [skillA],
      memberSkills: [memberSkillA],
      presets: [],
    });

    expect(service.getLevel('u-1', 's-1')).toBe(7);
    expect(service.getLevel('u-1', 's-missing')).toBe(0);
  });

  it('inserts a new memberSkill entry when updating a previously unrated skill', () => {
    const created: MemberSkill = { userId: 'u-2', skillId: 's-1', level: 5 };

    service.updateSkillLevel(created).subscribe();

    const req = httpMock.expectOne('/api/skills');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(created);
    req.flush(created);

    expect(service.memberSkills()).toEqual([created]);
  });

  it('updates an existing memberSkill entry in place when already present', () => {
    service.loadSkills().subscribe();
    httpMock.expectOne('/api/skills').flush({
      definitions: [skillA],
      memberSkills: [memberSkillA],
      presets: [],
    });

    const updated: MemberSkill = { userId: 'u-1', skillId: 's-1', level: 9 };
    service.updateSkillLevel(updated).subscribe();

    const req = httpMock.expectOne('/api/skills');
    expect(req.request.method).toBe('PATCH');
    req.flush(updated);

    expect(service.memberSkills()).toEqual([updated]);
  });

  it('creates a role skill preset via POST /api/skill-presets', () => {
    const payload = {
      name: 'Fullstack',
      requirements: [{ skillId: 's-1', targetLevel: 6 as const }],
    };
    const created: RoleSkillPreset = { id: 'rp-2', ...payload };

    service.createPreset(payload).subscribe();

    const req = httpMock.expectOne('/api/skill-presets');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush(created);

    expect(service.presets()).toEqual([created]);
  });

  it('loads, saves, and deletes custom heatmap presets', () => {
    const savePayload: Omit<GradientPreset, 'id'> = {
      label: 'Ocean',
      lowColor: '#ffffff',
      highColor: '#0055ff',
    };
    const preset: GradientPreset = { id: 'hm-1', ...savePayload };

    service.loadHeatmapPresets().subscribe();
    const loadReq = httpMock.expectOne('/api/heatmap-presets');
    expect(loadReq.request.method).toBe('GET');
    loadReq.flush([]);
    expect(service.customHeatmapPresets()).toEqual([]);

    service.saveHeatmapPreset(savePayload).subscribe();
    const saveReq = httpMock.expectOne('/api/heatmap-presets');
    expect(saveReq.request.method).toBe('POST');
    saveReq.flush(preset);
    expect(service.customHeatmapPresets()).toEqual([preset]);

    service.deleteHeatmapPreset('hm-1').subscribe();
    const delReq = httpMock.expectOne('/api/heatmap-presets/hm-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null, { status: 204, statusText: 'No Content' });
    expect(service.customHeatmapPresets()).toEqual([]);
  });

  it('creates and updates skill definitions in place', () => {
    service.createSkill({ name: 'Angular', categories: ['Frontend'] }).subscribe();
    const createReq = httpMock.expectOne('/api/skills');
    expect(createReq.request.method).toBe('POST');
    createReq.flush(skillA);
    expect(service.definitions()).toEqual([skillA]);

    const renamed: SkillDefinition = { id: 's-1', name: 'Angular 22', categories: ['Frontend'] };
    service.updateSkill('s-1', { name: 'Angular 22', categories: ['Frontend'] }).subscribe();
    const updateReq = httpMock.expectOne('/api/skills/s-1');
    expect(updateReq.request.method).toBe('PATCH');
    updateReq.flush(renamed);

    expect(service.definitions()).toEqual([renamed]);
  });

  it('deletes a skill definition and removes its memberSkills entries', () => {
    const otherMemberSkill: MemberSkill = { userId: 'u-1', skillId: 's-2', level: 4 };
    service.loadSkills().subscribe();
    httpMock.expectOne('/api/skills').flush({
      definitions: [skillA, skillB],
      memberSkills: [memberSkillA, otherMemberSkill],
      presets: [],
    });

    service.deleteSkill('s-1').subscribe();

    const req = httpMock.expectOne('/api/skills/s-1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.definitions()).toEqual([skillB]);
    expect(service.memberSkills()).toEqual([otherMemberSkill]);
  });

  it('creates a tag in sorted order without duplicates and assigns it to selected skills', () => {
    service.loadSkills().subscribe();
    httpMock.expectOne('/api/skills').flush({
      definitions: [skillA, skillB],
      memberSkills: [],
      presets: [],
    });

    service.loadTags().subscribe();
    httpMock.expectOne('/api/tags').flush(['Frontend']);

    service.createTag('Architecture', ['s-2']).subscribe();
    const req = httpMock.expectOne('/api/tags');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ name: 'Architecture', skillIds: ['s-2'] });
    req.flush({ name: 'Architecture' });

    expect(service.tags()).toEqual(['Architecture', 'Frontend']);
    expect(service.definitions().find((s) => s.id === 's-2')?.categories).toEqual([
      'Backend',
      'Architecture',
    ]);
    expect(service.definitions().find((s) => s.id === 's-1')?.categories).toEqual(['Frontend']);
  });

  it('encodes tag name in DELETE /api/tags/:name and strips tag from all definitions', () => {
    const skillWithSpecialTag: SkillDefinition = {
      id: 's-3',
      name: 'C++',
      categories: ['Systems', 'C/C++'],
    };
    service.loadSkills().subscribe();
    httpMock.expectOne('/api/skills').flush({
      definitions: [skillWithSpecialTag],
      memberSkills: [],
      presets: [],
    });

    service.loadTags().subscribe();
    httpMock.expectOne('/api/tags').flush(['Systems', 'C/C++']);

    service.deleteTag('C/C++').subscribe();

    const req = httpMock.expectOne('/api/tags/C%2FC%2B%2B');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.tags()).toEqual(['Systems']);
    expect(service.definitions()[0].categories).toEqual(['Systems']);
  });

  it('clears all skill, preset, and tag signals on reset', () => {
    service.loadSkills().subscribe();
    httpMock.expectOne('/api/skills').flush({
      definitions: [skillA],
      memberSkills: [memberSkillA],
      presets: [presetA],
    });
    service.loadTags().subscribe();
    httpMock.expectOne('/api/tags').flush(['Frontend']);

    service.reset();

    expect(service.definitions()).toEqual([]);
    expect(service.memberSkills()).toEqual([]);
    expect(service.presets()).toEqual([]);
    expect(service.customHeatmapPresets()).toEqual([]);
    expect(service.tags()).toEqual([]);
  });
});
