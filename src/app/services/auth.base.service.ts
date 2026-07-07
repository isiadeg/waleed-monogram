import { Observable } from 'rxjs';
import { UserProfile } from '../models/types';

export abstract class AuthBaseService {
  abstract signUp(email: string, password: string): Promise<UserProfile>;
  abstract login(email: string, password: string): Promise<UserProfile>;
  abstract loginWithGoogle(): Promise<UserProfile>;
  abstract logout(): Promise<void>;
  abstract getCurrentUser(): Observable<UserProfile | null>;
  abstract isAdmin(): Observable<boolean>;
}
