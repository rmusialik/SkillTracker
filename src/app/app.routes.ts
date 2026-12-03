import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'my-learning',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/my-learning/my-learning.component').then((m) => m.MyLearningComponent),
  },
  {
    path: 'team',
    canActivate: [authGuard, roleGuard(['manager'])],
    loadComponent: () =>
      import('./features/team-overview/team-overview.component').then(
        (m) => m.TeamOverviewComponent,
      ),
  },
  {
    path: 'manage-skills',
    canActivate: [authGuard, roleGuard(['manager'])],
    loadComponent: () =>
      import('./features/manage-skills/manage-skills.component').then(
        (m) => m.ManageSkillsComponent,
      ),
  },
  {
    path: 'manage-courses',
    canActivate: [authGuard, roleGuard(['manager'])],
    loadComponent: () =>
      import('./features/manage-courses/manage-courses.component').then(
        (m) => m.ManageCoursesComponent,
      ),
  },
  {
    path: 'skills-matrix',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/skills-matrix/skills-matrix.component').then(
        (m) => m.SkillsMatrixComponent,
      ),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'my-learning',
  },
  {
    path: '**',
    redirectTo: 'my-learning',
  },
];
