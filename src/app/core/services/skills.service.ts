import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  CreateRolePresetRequest,
  MemberSkill,
  RoleSkillPreset,
  SkillDefinition,
  SkillLevel,
  UpdateSkillRequest,
} from '../models/skill.model';
import { GradientPreset } from '../../shared/utils/color-gradient';

interface SkillsApiResponse {
  definitions: SkillDefinition[];
  memberSkills: MemberSkill[];
  presets: RoleSkillPreset[];
}

@Injectable({ providedIn: 'root' })
export class SkillsService {
  private readonly http = inject(HttpClient);

  private readonly _definitions = signal<SkillDefinition[]>([]);
  private readonly _memberSkills = signal<MemberSkill[]>([]);
  private readonly _presets = signal<RoleSkillPreset[]>([]);
  private readonly _customHeatmapPresets = signal<GradientPreset[]>([]);
  private readonly _tags = signal<string[]>([]);

  readonly definitions = this._definitions.asReadonly();
  readonly memberSkills = this._memberSkills.asReadonly();
  readonly presets = this._presets.asReadonly();
  readonly customHeatmapPresets = this._customHeatmapPresets.asReadonly();
  readonly tags = this._tags.asReadonly();

  readonly skillNameMap = computed(() => {
    const map: Record<string, string> = {};
    for (const s of this.definitions()) {
      map[s.id] = s.name;
    }
    return map;
  });

  loadSkills(): Observable<SkillsApiResponse> {
    return this.http.get<SkillsApiResponse>('/api/skills').pipe(
      tap((res) => {
        this._definitions.set(res.definitions);
        this._memberSkills.set(res.memberSkills);
        this._presets.set(res.presets);
      }),
    );
  }

  getLevel(userId: string, skillId: string): SkillLevel {
    return (
      this.memberSkills().find((s) => s.userId === userId && s.skillId === skillId)?.level ?? 0
    );
  }

  updateSkillLevel(payload: UpdateSkillRequest): Observable<MemberSkill> {
    return this.http.patch<MemberSkill>('/api/skills', payload).pipe(
      tap((updated) => {
        this._memberSkills.update((list) => {
          const exists = list.some(
            (s) => s.userId === updated.userId && s.skillId === updated.skillId,
          );
          if (exists) {
            return list.map((s) =>
              s.userId === updated.userId && s.skillId === updated.skillId ? updated : s,
            );
          }
          return [...list, updated];
        });
      }),
    );
  }

  createPreset(payload: CreateRolePresetRequest): Observable<RoleSkillPreset> {
    return this.http
      .post<RoleSkillPreset>('/api/skill-presets', payload)
      .pipe(tap((created) => this._presets.update((list) => [...list, created])));
  }

  loadHeatmapPresets(): Observable<GradientPreset[]> {
    return this.http
      .get<GradientPreset[]>('/api/heatmap-presets')
      .pipe(tap((list) => this._customHeatmapPresets.set(list)));
  }

  saveHeatmapPreset(payload: Omit<GradientPreset, 'id'>): Observable<GradientPreset> {
    return this.http
      .post<GradientPreset>('/api/heatmap-presets', payload)
      .pipe(tap((created) => this._customHeatmapPresets.update((list) => [...list, created])));
  }

  deleteHeatmapPreset(id: string): Observable<void> {
    return this.http
      .delete<void>(`/api/heatmap-presets/${id}`)
      .pipe(
        tap(() => this._customHeatmapPresets.update((list) => list.filter((p) => p.id !== id))),
      );
  }

  createSkill(payload: { name: string; categories: string[] }): Observable<SkillDefinition> {
    return this.http
      .post<SkillDefinition>('/api/skills', payload)
      .pipe(tap((created) => this._definitions.update((list) => [...list, created])));
  }

  updateSkill(
    id: string,
    payload: { name: string; categories: string[] },
  ): Observable<SkillDefinition> {
    return this.http
      .patch<SkillDefinition>(`/api/skills/${id}`, payload)
      .pipe(
        tap((updated) =>
          this._definitions.update((list) => list.map((s) => (s.id === id ? updated : s))),
        ),
      );
  }

  deleteSkill(id: string): Observable<void> {
    return this.http.delete<void>(`/api/skills/${id}`).pipe(
      tap(() => {
        this._definitions.update((list) => list.filter((s) => s.id !== id));
        this._memberSkills.update((list) => list.filter((ms) => ms.skillId !== id));
      }),
    );
  }

  loadTags(): Observable<string[]> {
    return this.http.get<string[]>('/api/tags').pipe(tap((list) => this._tags.set(list)));
  }

  createTag(name: string, skillIds: string[]): Observable<{ name: string }> {
    return this.http.post<{ name: string }>('/api/tags', { name, skillIds }).pipe(
      tap((created) => {
        this._tags.update((list) =>
          list.includes(created.name) ? list : [...list, created.name].sort(),
        );
        if (skillIds.length > 0) {
          const targetSet = new Set(skillIds);
          this._definitions.update((list) =>
            list.map((s) =>
              targetSet.has(s.id) && !s.categories.includes(created.name)
                ? { ...s, categories: [...s.categories, created.name] }
                : s,
            ),
          );
        }
      }),
    );
  }

  deleteTag(name: string): Observable<void> {
    return this.http.delete<void>(`/api/tags/${encodeURIComponent(name)}`).pipe(
      tap(() => {
        this._tags.update((list) => list.filter((t) => t !== name));
        this._definitions.update((list) =>
          list.map((s) => ({
            ...s,
            categories: s.categories.filter((c) => c !== name),
          })),
        );
      }),
    );
  }

  reset(): void {
    this._definitions.set([]);
    this._memberSkills.set([]);
    this._presets.set([]);
    this._customHeatmapPresets.set([]);
    this._tags.set([]);
  }
}
