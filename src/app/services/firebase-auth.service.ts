import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthBaseService } from './auth.base.service';
import { UserProfile } from '../models/types';
import { Observable, BehaviorSubject, from, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { fbAuth, fbDb } from './firebase-init';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signInWithPopup,
  GoogleAuthProvider,
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';

@Injectable({
  providedIn: 'root'
})
export class FirebaseAuthService extends AuthBaseService {
  private currentUserSubject = new BehaviorSubject<UserProfile | null>(null);
  private isMockMode = false;

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    super();
    this.isMockMode = !fbAuth || !fbDb;
    this.monitorAuthState();
  }

  private monitorAuthState(): void {
    if (this.isMockMode) {
      if (isPlatformBrowser(this.platformId)) {
        console.warn('Firebase SDK is not configured. Falling back to LocalStorage Mock Auth.');
        // Initialize mock database users if empty
        this.initMockUsers();
        
        const storedUser = localStorage.getItem('monogram_mock_current_user');
        if (storedUser) {
          try {
            this.currentUserSubject.next(JSON.parse(storedUser));
          } catch (e) {
            this.currentUserSubject.next(null);
          }
        } else {
          this.currentUserSubject.next(null);
        }
      } else {
        this.currentUserSubject.next(null);
      }
      return;
    }

    onAuthStateChanged(fbAuth, async (user: FirebaseUser | null) => {
      if (user) {
        try {
          const userDocRef = doc(fbDb, 'users', user.uid);
          const userSnap = await getDoc(userDocRef);
          
          if (userSnap.exists()) {
            this.currentUserSubject.next(userSnap.data() as UserProfile);
          } else {
            // Document might not have been created yet (during signup)
            // Create a temporary profile or wait for the signup method to create it
            const tempProfile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              role: user.email?.toLowerCase().startsWith('admin@') ? 'admin' : 'user',
              createdAt: new Date()
            };
            this.currentUserSubject.next(tempProfile);
          }
        } catch (error) {
          console.error('Error fetching user profile from Firestore:', error);
          this.currentUserSubject.next(null);
        }
      } else {
        this.currentUserSubject.next(null);
      }
    });
  }

  private initMockUsers(): void {
    if (isPlatformBrowser(this.platformId)) {
      if (!localStorage.getItem('monogram_mock_users')) {
        const defaultUsers: Record<string, UserProfile & { password?: string }> = {
          'admin@store.com': {
            uid: 'mock_admin',
            email: 'admin@store.com',
            role: 'admin',
            createdAt: new Date().toISOString(),
            password: 'admin123'
          },
          'user@store.com': {
            uid: 'mock_user',
            email: 'user@store.com',
            role: 'user',
            createdAt: new Date().toISOString(),
            password: 'password123'
          }
        };
        localStorage.setItem('monogram_mock_users', JSON.stringify(defaultUsers));
      }
    }
  }

  signUp(email: string, password: string): Promise<UserProfile> {
    if (this.isMockMode) {
      this.initMockUsers();
      const users = JSON.parse(localStorage.getItem('monogram_mock_users') || '{}');
      if (users[email.toLowerCase()]) {
        return Promise.reject(new Error('User already exists in mock database.'));
      }

      const role: 'user' | 'admin' = email.toLowerCase().startsWith('admin@') ? 'admin' : 'user';
      const profile: UserProfile = {
        uid: 'mock_user_' + Math.random().toString(36).substr(2, 9),
        email: email,
        role: role,
        createdAt: new Date().toISOString()
      };

      users[email.toLowerCase()] = { ...profile, password };
      localStorage.setItem('monogram_mock_users', JSON.stringify(users));
      localStorage.setItem('monogram_mock_current_user', JSON.stringify(profile));
      this.currentUserSubject.next(profile);
      return Promise.resolve(profile);
    }

    return createUserWithEmailAndPassword(fbAuth, email, password)
      .then(async (userCredential) => {
        const user = userCredential.user;
        const role: 'user' | 'admin' = email.toLowerCase().startsWith('admin@') ? 'admin' : 'user';
        
        const profile: UserProfile = {
          uid: user.uid,
          email: email,
          role: role,
          createdAt: new Date() // Will write serverTimestamp to Firestore
        };

        // Save profile to Firestore
        await setDoc(doc(fbDb, 'users', user.uid), {
          uid: profile.uid,
          email: profile.email,
          role: profile.role,
          createdAt: serverTimestamp()
        });

        this.currentUserSubject.next(profile);
        return profile;
      });
  }

  login(email: string, password: string): Promise<UserProfile> {
    if (this.isMockMode) {
      this.initMockUsers();
      const users = JSON.parse(localStorage.getItem('monogram_mock_users') || '{}');
      const user = users[email.toLowerCase()];

      if (!user || user.password !== password) {
        return Promise.reject(new Error('Invalid email or password in mock database.'));
      }

      const profile: UserProfile = {
        uid: user.uid,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt
      };

      localStorage.setItem('monogram_mock_current_user', JSON.stringify(profile));
      this.currentUserSubject.next(profile);
      return Promise.resolve(profile);
    }

    return signInWithEmailAndPassword(fbAuth, email, password)
      .then(async (userCredential) => {
        const user = userCredential.user;
        const userDocRef = doc(fbDb, 'users', user.uid);
        const userSnap = await getDoc(userDocRef);
        
        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          this.currentUserSubject.next(profile);
          return profile;
        } else {
          // If the profile document doesn't exist for some reason, create it
          const role: 'user' | 'admin' = email.toLowerCase().startsWith('admin@') ? 'admin' : 'user';
          const profile: UserProfile = {
            uid: user.uid,
            email: email,
            role: role,
            createdAt: new Date()
          };
          
          await setDoc(doc(fbDb, 'users', user.uid), {
            uid: profile.uid,
            email: profile.email,
            role: profile.role,
            createdAt: serverTimestamp()
          });
          
          this.currentUserSubject.next(profile);
          return profile;
        }
      });
  }

  loginWithGoogle(): Promise<UserProfile> {
    if (this.isMockMode) {
      const profile: UserProfile = {
        uid: 'mock_google_user',
        email: 'google-user@gmail.com',
        role: 'user',
        createdAt: new Date().toISOString()
      };
      localStorage.setItem('monogram_mock_current_user', JSON.stringify(profile));
      this.currentUserSubject.next(profile);
      return Promise.resolve(profile);
    }

    const provider = new GoogleAuthProvider();
    return signInWithPopup(fbAuth, provider)
      .then(async (userCredential) => {
        const user = userCredential.user;
        const userDocRef = doc(fbDb, 'users', user.uid);
        
        try {
          const userSnap = await getDoc(userDocRef);
          
          if (userSnap.exists()) {
            const profile = userSnap.data() as UserProfile;
            this.currentUserSubject.next(profile);
            return profile;
          } else {
            // New Google user, create profile
            const profile: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              role: 'user',
              createdAt: new Date()
            };
            
            await setDoc(doc(fbDb, 'users', user.uid), {
              uid: profile.uid,
              email: profile.email,
              role: profile.role,
              createdAt: serverTimestamp()
            });
            
            this.currentUserSubject.next(profile);
            return profile;
          }
        } catch (dbError: any) {
          console.error('Firestore profile fetch failed (offline or permission):', dbError);
          // Return local profile so user is logged in even if Firestore is syncing
          const localProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            role: 'user',
            createdAt: new Date()
          };
          this.currentUserSubject.next(localProfile);
          return localProfile;
        }
      });
  }

  logout(): Promise<void> {
    if (this.isMockMode) {
      localStorage.removeItem('monogram_mock_current_user');
      this.currentUserSubject.next(null);
      return Promise.resolve();
    }

    if (!fbAuth) return Promise.resolve();
    return signOut(fbAuth).then(() => {
      this.currentUserSubject.next(null);
    });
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
