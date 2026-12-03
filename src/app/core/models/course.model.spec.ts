import { computeCourseProgress } from './course.model';

describe('computeCourseProgress', () => {
  it('uses chapter count when at least one chapter has no time', () => {
    const progress = computeCourseProgress([
      { id: '1', title: 'Intro', durationMinutes: 30, completed: true },
      { id: '2', title: 'Practice', completed: false },
    ]);
    expect(progress).toBe(50);
  });

  it('uses completed minutes / total minutes when all chapters have time', () => {
    const progress = computeCourseProgress([
      { id: '1', title: 'Short', durationMinutes: 20, completed: true },
      { id: '2', title: 'Long', durationMinutes: 80, completed: false },
    ]);
    expect(progress).toBe(20);
  });
});
