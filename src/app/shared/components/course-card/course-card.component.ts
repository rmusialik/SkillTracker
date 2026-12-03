import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Course, CourseChapter, CourseStatus } from '../../../core/models/course.model';

const STATUS_LABELS: Record<CourseStatus, string> = {
  'not-started': 'Not Started',
  'in-progress': 'In Progress',
  completed: 'Completed',
};

@Component({
  selector: 'app-course-card',
  templateUrl: './course-card.component.html',
  styleUrl: './course-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourseCardComponent {
  readonly course = input.required<Course>();
  readonly skillMap = input<Record<string, string>>({});
  readonly editable = input(false);
  readonly chaptersChange = output<CourseChapter[]>();
  readonly chapterToggle = output<{ chapterId: string; completed: boolean }>();

  readonly attachedSkills = computed(() => {
    const map = this.skillMap();
    return (this.course().skillIds ?? []).map((id) => map[id] ?? id);
  });

  readonly progressSummary = computed(() => {
    const chapters = this.course().chapters ?? [];
    if (chapters.length === 0) {
      return `${this.course().progressPercent}%`;
    }

    const allHaveTime = chapters.every(
      (ch) => typeof ch.durationMinutes === 'number' && ch.durationMinutes > 0,
    );

    if (allHaveTime) {
      const total = chapters.reduce((s, ch) => s + (ch.durationMinutes ?? 0), 0);
      const done = chapters.reduce(
        (s, ch) => s + (ch.completed ? (ch.durationMinutes ?? 0) : 0),
        0,
      );
      return `${done}/${total} min · ${this.course().progressPercent}%`;
    }

    const doneCount = chapters.filter((ch) => ch.completed).length;
    return `${doneCount}/${chapters.length} chapters · ${this.course().progressPercent}%`;
  });

  protected statusLabel(status: CourseStatus): string {
    return STATUS_LABELS[status];
  }

  protected onToggleChapter(chapterId: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const checked = input.checked;
    // Revert DOM state until parent/server confirms the PATCH
    input.checked = !checked;
    const updated = this.course().chapters.map((ch) =>
      ch.id === chapterId ? { ...ch, completed: checked } : ch,
    );
    this.chapterToggle.emit({ chapterId, completed: checked });
    this.chaptersChange.emit(updated);
  }
}
