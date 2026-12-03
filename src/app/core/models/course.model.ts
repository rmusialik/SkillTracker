export type CourseStatus = 'not-started' | 'in-progress' | 'completed';

export interface CourseChapter {
  id: string;
  title: string;
  durationMinutes?: number;
  completed: boolean;
}

export interface Course {
  id: string;
  userId: string;
  title: string;
  category: string;
  skillIds: string[];
  chapters: CourseChapter[];
  status: CourseStatus;
  progressPercent: number;
  dueDate: string;
  assignedBy?: string;
}

export interface CreateCourseChapterInput {
  title: string;
  durationMinutes?: number;
}

export interface CourseTemplate {
  id: string;
  title: string;
  category: string;
  skillIds: string[];
  chapters: CreateCourseChapterInput[];
}

export interface CreateCourseRequest {
  userId: string;
  title: string;
  category: string;
  skillIds: string[];
  chapters: CreateCourseChapterInput[];
  dueDate: string;
}

export interface UpdateCourseRequest {
  chapters?: CourseChapter[];
  status?: CourseStatus;
  progressPercent?: number;
}

/**
 * Computes 0..100 completion percentage:
 * - If every chapter has a positive durationMinutes, uses completed minutes / total minutes.
 * - Otherwise, uses completed chapters / total chapters.
 */
export function computeCourseProgress(chapters: CourseChapter[]): number {
  if (chapters.length === 0) {
    return 0;
  }

  const allHaveTime = chapters.every(
    (ch) => typeof ch.durationMinutes === 'number' && ch.durationMinutes > 0,
  );

  if (allHaveTime) {
    const totalMinutes = chapters.reduce((sum, ch) => sum + (ch.durationMinutes ?? 0), 0);
    const doneMinutes = chapters.reduce(
      (sum, ch) => sum + (ch.completed ? (ch.durationMinutes ?? 0) : 0),
      0,
    );
    return totalMinutes > 0 ? Math.round((doneMinutes / totalMinutes) * 100) : 0;
  }

  const doneCount = chapters.filter((ch) => ch.completed).length;
  return Math.round((doneCount / chapters.length) * 100);
}
