export type UserRole = 'member' | 'manager';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
}

export interface SessionResponse {
  user: User | null;
}
