import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, concatMap, EMPTY, forkJoin, Subject } from 'rxjs';
import { getErrorMessage } from '../../core/models/api-error';
import {
  CreateRolePresetRequest,
  getSkillTier,
  SKILL_LEVELS,
  SkillLevel,
  UpdateSkillRequest,
} from '../../core/models/skill.model';
import { User } from '../../core/models/user.model';
import { AuthService } from '../../core/services/auth.service';
import { CourseService } from '../../core/services/course.service';
import { NotificationService } from '../../core/services/notification.service';
import { SkillsService } from '../../core/services/skills.service';
import { TeamService } from '../../core/services/team.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { SearchInputComponent } from '../../shared/components/search-input/search-input.component';
import { SkillBadgeComponent } from '../../shared/components/skill-badge/skill-badge.component';
import { GRADIENT_PRESETS, interpolateSkillColor } from '../../shared/utils/color-gradient';
import { calculateRoleFitScore } from '../../shared/utils/role-fit';
import {
  HeatmapControlsComponent,
  MatrixViewMode,
} from './components/heatmap-controls/heatmap-controls.component';
import { RolePresetBuilderComponent } from './components/role-preset-builder/role-preset-builder.component';

export interface RankedMember {
  member: User;
  fitScore: number | null;
}

@Component({
  selector: 'app-skills-matrix',
  imports: [
    RouterLink,
    AvatarComponent,
    SearchInputComponent,
    SkillBadgeComponent,
    RolePresetBuilderComponent,
    HeatmapControlsComponent,
  ],
  templateUrl: './skills-matrix.component.html',
  styleUrl: './skills-matrix.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillsMatrixComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly teamService = inject(TeamService);
  protected readonly skillsService = inject(SkillsService);
  private readonly courseService = inject(CourseService);
  private readonly notifications = inject(NotificationService);

  private readonly skillUpdates$ = new Subject<UpdateSkillRequest>();

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly selectedCategory = signal<string>('all');
  readonly selectedSkillId = signal<string>('all');
  readonly minLevel = signal<SkillLevel>(0);
  readonly memberQuery = signal('');

  readonly activeRolePresetId = signal<string>('none');
  readonly showOnlyDesiredSkills = signal(false);
  readonly sortBySkill = signal<{ skillId: string; direction: 'desc' | 'asc' } | null>(null);
  readonly showPresetForm = signal(false);
  readonly showOptions = signal(true);
  readonly isSavingPreset = signal(false);
  readonly presetSaveError = signal<string | null>(null);

  readonly viewMode = signal<MatrixViewMode>('badges');
  readonly applyPresetToBadges = signal(false);
  readonly selectedGradientId = signal<string>(GRADIENT_PRESETS[0].id);
  readonly lowColor = signal<string>(GRADIENT_PRESETS[0].lowColor);
  readonly highColor = signal<string>(GRADIENT_PRESETS[0].highColor);
  readonly midpoint = signal<number>(50);

  readonly levelOptions: { value: SkillLevel; label: string }[] = SKILL_LEVELS.map((value) => ({
    value,
    label: `${value} — ${getSkillTier(value).label}`,
  }));

  readonly allCategories = computed(() => {
    const set = new Set<string>();
    for (const skill of this.skillsService.definitions()) {
      for (const cat of skill.categories) {
        set.add(cat);
      }
    }
    return Array.from(set).sort();
  });

  readonly activeRolePreset = computed(() => {
    const id = this.activeRolePresetId();
    if (id === 'none') {
      return null;
    }
    return this.skillsService.presets().find((p) => p.id === id) ?? null;
  });

  readonly visibleSkills = computed(() => {
    const category = this.selectedCategory();
    const skillId = this.selectedSkillId();
    const preset = this.activeRolePreset();
    const onlyDesired = this.showOnlyDesiredSkills() && preset !== null;
    const desiredIds = new Set(preset?.requirements.map((r) => r.skillId) ?? []);

    return this.skillsService.definitions().filter((skill) => {
      if (skillId !== 'all' && skill.id !== skillId) {
        return false;
      }
      if (category !== 'all' && !skill.categories.includes(category)) {
        return false;
      }
      if (onlyDesired && !desiredIds.has(skill.id)) {
        return false;
      }
      return true;
    });
  });

  readonly rankedMembers = computed<RankedMember[]>(() => {
    const min = this.minLevel();
    const query = this.memberQuery().trim().toLowerCase();
    const skillsToCheck = this.visibleSkills();
    const currentUser = this.auth.currentUser();
    const members = this.auth.isManager()
      ? this.teamService.members()
      : currentUser
        ? [currentUser]
        : [];
    const preset = this.activeRolePreset();

    const filtered = members.filter((member) => {
      const matchesQuery =
        !query ||
        member.name.toLowerCase().includes(query) ||
        member.title.toLowerCase().includes(query);
      const matchesMin =
        min === 0 ||
        skillsToCheck.some((skill) => this.skillsService.getLevel(member.id, skill.id) >= min);
      return matchesQuery && matchesMin;
    });

    const mapped = filtered.map((member) => ({
      member,
      fitScore: preset
        ? calculateRoleFitScore(preset.requirements, (skillId) =>
            this.skillsService.getLevel(member.id, skillId),
          )
        : null,
    }));

    const skillSort = this.sortBySkill();
    if (skillSort) {
      return mapped.sort((a, b) => {
        const diff =
          this.skillsService.getLevel(a.member.id, skillSort.skillId) -
          this.skillsService.getLevel(b.member.id, skillSort.skillId);
        return skillSort.direction === 'desc' ? -diff : diff;
      });
    }

    if (!preset) {
      return mapped;
    }

    return mapped.sort((a, b) => (b.fitScore ?? 0) - (a.fitScore ?? 0));
  });

  constructor() {
    // Queue level edits in order; catch inside concatMap so a failed PATCH keeps the stream alive
    this.skillUpdates$
      .pipe(
        concatMap((payload) =>
          this.skillsService.updateSkillLevel(payload).pipe(
            catchError((err: unknown) => {
              this.notifications.showError(getErrorMessage(err, 'Could not update skill level.'));
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  ngOnInit(): void {
    this.loadMatrix();
  }

  loadMatrix(): void {
    this.loading.set(true);
    this.error.set(null);

    if (this.auth.isManager()) {
      forkJoin([
        this.teamService.loadMembers(),
        this.skillsService.loadSkills(),
        this.skillsService.loadHeatmapPresets(),
        this.courseService.loadTeamCourses(),
      ]).subscribe({
        next: () => this.loading.set(false),
        error: () => {
          this.loading.set(false);
          this.error.set('Could not load skills matrix.');
        },
      });
      return;
    }

    forkJoin([
      this.skillsService.loadSkills(),
      this.skillsService.loadHeatmapPresets(),
      this.courseService.loadMyCourses(),
    ]).subscribe({
      next: () => this.loading.set(false),
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load your skills matrix.');
      },
    });
  }

  completedCourseCount(userId: string, skillId: string): number {
    const courses = this.auth.isManager()
      ? this.courseService.teamCourses()
      : this.courseService.myCourses();
    return courses.filter(
      (c) =>
        c.userId === userId && c.status === 'completed' && (c.skillIds ?? []).includes(skillId),
    ).length;
  }

  totalSkillCompletedCourses(skillId: string): number {
    return this.courseService
      .teamCourses()
      .filter((c) => c.status === 'completed' && (c.skillIds ?? []).includes(skillId)).length;
  }

  targetForSkill(skillId: string): SkillLevel | null {
    const req = this.activeRolePreset()?.requirements.find((r) => r.skillId === skillId);
    return req ? req.targetLevel : null;
  }

  toggleCategoryTag(category: string): void {
    this.selectedCategory.set(this.selectedCategory() === category ? 'all' : category);
    this.selectedSkillId.set('all');
  }

  onSortDropdownChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (!value) {
      this.sortBySkill.set(null);
      return;
    }
    const [skillId, direction] = value.split(':') as [string, 'desc' | 'asc'];
    this.sortBySkill.set({ skillId, direction });
  }

  sortDropdownValue(): string {
    const current = this.sortBySkill();
    return current ? `${current.skillId}:${current.direction}` : '';
  }

  onCategoryChange(event: Event): void {
    this.selectedCategory.set((event.target as HTMLSelectElement).value);
    this.selectedSkillId.set('all');
  }

  onSkillFilterChange(event: Event): void {
    this.selectedSkillId.set((event.target as HTMLSelectElement).value);
  }

  onMinLevelChange(event: Event): void {
    const level = Number((event.target as HTMLSelectElement).value) as SkillLevel;
    this.minLevel.set(level);
  }

  onRolePresetChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.activeRolePresetId.set(id);
    this.sortBySkill.set(null);
    if (id === 'none') {
      this.showOnlyDesiredSkills.set(false);
    }
  }

  onOnlyDesiredChange(event: Event): void {
    this.showOnlyDesiredSkills.set((event.target as HTMLInputElement).checked);
  }

  toggleSkillSort(skillId: string): void {
    const current = this.sortBySkill();
    if (!current || current.skillId !== skillId) {
      this.sortBySkill.set({ skillId, direction: 'desc' });
    } else if (current.direction === 'desc') {
      this.sortBySkill.set({ skillId, direction: 'asc' });
    } else {
      this.sortBySkill.set(null);
    }
  }

  sortDirectionFor(skillId: string): 'ascending' | 'descending' | 'none' {
    const current = this.sortBySkill();
    if (!current || current.skillId !== skillId) {
      return 'none';
    }
    return current.direction === 'asc' ? 'ascending' : 'descending';
  }

  onLevelChange(userId: string, skillId: string, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const level = Number(select.value) as SkillLevel;
    // Revert DOM state until server confirms the PATCH
    select.value = String(this.skillsService.getLevel(userId, skillId));
    this.skillUpdates$.next({ userId, skillId, level });
  }

  togglePresetForm(): void {
    const next = !this.showPresetForm();
    this.showPresetForm.set(next);
    if (next) {
      this.showOptions.set(true);
    }
  }

  onSavePreset(payload: CreateRolePresetRequest): void {
    this.isSavingPreset.set(true);
    this.presetSaveError.set(null);

    this.skillsService.createPreset(payload).subscribe({
      next: (created) => {
        this.isSavingPreset.set(false);
        this.showPresetForm.set(false);
        this.activeRolePresetId.set(created.id);
      },
      error: () => {
        this.isSavingPreset.set(false);
        this.presetSaveError.set('Could not save preset.');
      },
    });
  }

  readonly customHeatmapPresets = this.skillsService.customHeatmapPresets;

  onGradientPresetChange(presetId: string): void {
    this.selectedGradientId.set(presetId);
    const preset =
      GRADIENT_PRESETS.find((p) => p.id === presetId) ??
      this.customHeatmapPresets().find((p) => p.id === presetId);
    if (preset) {
      this.lowColor.set(preset.lowColor);
      this.highColor.set(preset.highColor);
      this.midpoint.set(preset.midpoint ?? 50);
    }
  }

  onSaveHeatmapPreset(name: string): void {
    this.skillsService
      .saveHeatmapPreset({
        label: name,
        lowColor: this.lowColor(),
        highColor: this.highColor(),
        midpoint: this.midpoint(),
      })
      .subscribe({
        next: (created) => {
          this.selectedGradientId.set(created.id);
          this.notifications.showSuccess('Accessibility preset saved.');
        },
        error: (err: unknown) =>
          this.notifications.showError(
            getErrorMessage(err, 'Could not save accessibility preset.'),
          ),
      });
  }

  onDeleteHeatmapPreset(id: string): void {
    this.skillsService.deleteHeatmapPreset(id).subscribe({
      next: () => {
        this.selectedGradientId.set(GRADIENT_PRESETS[0].id);
        this.lowColor.set(GRADIENT_PRESETS[0].lowColor);
        this.highColor.set(GRADIENT_PRESETS[0].highColor);
        this.midpoint.set(50);
      },
      error: (err: unknown) =>
        this.notifications.showError(
          getErrorMessage(err, 'Could not delete accessibility preset.'),
        ),
    });
  }

  onLowColorChange(color: string): void {
    this.lowColor.set(color);
    this.selectedGradientId.set('custom');
  }

  onHighColorChange(color: string): void {
    this.highColor.set(color);
    this.selectedGradientId.set('custom');
  }

  onMidpointChange(value: number): void {
    this.midpoint.set(value);
    this.selectedGradientId.set('custom');
  }

  cellBackground(level: SkillLevel): string | null {
    if (this.viewMode() !== 'heatmap' && !this.applyPresetToBadges()) {
      return null;
    }
    return interpolateSkillColor(level, this.lowColor(), this.highColor(), this.midpoint())
      .background;
  }
}
