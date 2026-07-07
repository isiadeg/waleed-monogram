import { Injectable } from '@angular/core';
import { AuthBaseService } from './auth.base.service';
import { UserProfile } from '../models/types';
import { Observable, BehaviorSubject, from } from 'rxjs';
import { map } from 'rxjs/operators';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class SupabaseAuthService extends AuthBaseService {
  private currentUserSubject = new BehaviorSubject<UserProfile | null>(null);

  constructor(private supabase: SupabaseService) {
    super();
    this.monitorAuthState();
  }

  private monitorAuthState(): void {
    const client = this.supabase.client;
    
    // Check initial session
    client.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        this.fetchProfile(session.user.id, session.user.email);
      } else {
        this.currentUserSubject.next(null);
      }
    });

    // Listen for auth changes
    client.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        this.fetchProfile(session.user.id, session.user.email);
      } else {
        this.currentUserSubject.next(null);
      }
    });
  }

  private async fetchProfile(uid: string, email: string | undefined): Promise<void> {
    const { data, error } = await this.supabase.client
      .from('users')
      .select('*')
      .eq('id', uid)
      .single();

    if (data) {
      this.currentUserSubject.next({
        uid: data.id,
        email: data.email,
        role: data.role,
        createdAt: new Date(data.created_at)
      });
    } else if (email) {
      // In case signup triggered auth change before profile was fully inserted
      const role: 'user' | 'admin' = 'user';
      this.currentUserSubject.next({
        uid: uid,
        email: email,
        role: role,
        createdAt: new Date()
      });
    }
  }

  async signUp(email: string, password: string): Promise<UserProfile> {
    const { data, error } = await this.supabase.client.auth.signUp({
      email,
      password,
    });

    if (error) throw error;
    if (!data.user) {
      throw new Error('EmailAlreadyRegisteredError');
    }

    const role: 'user' | 'admin' = 'user';
    const profile: UserProfile = {
      uid: data.user.id,
      email: email,
      role: role,
      createdAt: new Date()
    };

    // Save profile to Supabase users table
    const { error: dbError } = await this.supabase.client
      .from('users')
      .insert([
        { id: data.user.id, email: profile.email, role: profile.role }
      ]);

    if (dbError) {
      console.error('Error inserting user profile:', dbError);
    }

    this.currentUserSubject.next(profile);
    return profile;
  }

  async login(email: string, password: string): Promise<UserProfile> {
    const { data, error } = await this.supabase.client.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
    if (!data.user) throw new Error('Login failed');

    const { data: userData, error: dbError } = await this.supabase.client
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single();

    let profile: UserProfile;

    if (userData) {
      profile = {
        uid: userData.id,
        email: userData.email,
        role: userData.role,
        createdAt: new Date(userData.created_at)
      };
    } else {
      // Create user row if it doesn't exist
      const role: 'user' | 'admin' = 'user';
      profile = {
        uid: data.user.id,
        email: email,
        role: role,
        createdAt: new Date()
      };
      
      await this.supabase.client
        .from('users')
        .insert([{ id: profile.uid, email: profile.email, role: profile.role }]);
    }

    this.currentUserSubject.next(profile);
    return profile;
  }

  async loginWithGoogle(): Promise<UserProfile> {
    const { data, error } = await this.supabase.client.auth.signInWithOAuth({
      provider: 'google',
    });
    if (error) throw error;
    
    // Note: OAuth login redirects by default. The auth state change listener will handle the profile.
    // Return a dummy profile immediately, but it's rarely used before the redirect.
    return {
      uid: '',
      email: '',
      role: 'user',
      createdAt: new Date()
    };
  }

  async logout(): Promise<void> {
    const { error } = await this.supabase.client.auth.signOut();
    if (error) throw error;
    this.currentUserSubject.next(null);
  }

  async resendVerificationEmail(email: string): Promise<void> {
    const { error } = await this.supabase.client.auth.resend({
      type: 'signup',
      email: email,
    });
    if (error) throw error;
  }

  getCurrentUser(): Observable<UserProfile | null> {
    return this.currentUserSubject.asObservable();
  }

  isAdmin(): Observable<boolean> {
    return this.getCurrentUser().pipe(
      map(user => user !== null && user.role === 'admin')
    );
  }
}
