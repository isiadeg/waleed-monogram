import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { CategoryBaseService } from './category.base.service';
import { AppCategory } from '../models/types';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { fbDb, fbStorage } from './firebase-init';
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  query, 
  orderBy, 
  onSnapshot,
  serverTimestamp,
  getDocs,
  updateDoc
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

@Injectable({
  providedIn: 'root'
})
export class FirebaseCategoryService extends CategoryBaseService {
  private isMockMode = false;
  private mockCategoriesSubject = new BehaviorSubject<AppCategory[]>([]);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    super();
    this.isMockMode = !fbDb;
    if (this.isMockMode) {
      if (isPlatformBrowser(this.platformId)) {
        this.initMockCategories();
      }
    } else {
      // Check if we need to seed
      this.checkAndSeedCategories();
    }
  }

  private initMockCategories(): void {
    if (isPlatformBrowser(this.platformId)) {
      if (!localStorage.getItem('monogram_mock_categories')) {
        const seedData: AppCategory[] = [
          {
            id: 'kaftan',
            name: 'Kaftan',
            description: 'Premium Nigerian Kaftan embroidery designs',
            imageUrl: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png',
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem('monogram_mock_categories', JSON.stringify(seedData));
      }
      try {
        const list = JSON.parse(localStorage.getItem('monogram_mock_categories') || '[]');
        this.mockCategoriesSubject.next(list);
      } catch (e) {
        this.mockCategoriesSubject.next([]);
      }
    }
  }

  private async checkAndSeedCategories() {
    if (!fbDb) return;
    try {
      const colRef = collection(fbDb, 'categories');
      const snap = await getDocs(colRef);
      if (snap.empty) {
        const docRef = doc(fbDb, 'categories', 'kaftan');
        await setDoc(docRef, {
          name: 'Kaftan',
          description: 'Premium Nigerian Kaftan embroidery designs',
          imageUrl: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png',
          createdAt: serverTimestamp()
        });
      }
    } catch (err) {
      console.warn('Failed to seed categories', err);
    }
  }

  getCategories(): Observable<AppCategory[]> {
    if (this.isMockMode) {
      return this.mockCategoriesSubject.asObservable();
    }

    if (!fbDb) return of([]);

    return new Observable<AppCategory[]>(subscriber => {
      const colRef = collection(fbDb, 'categories');
      const q = query(colRef, orderBy('createdAt', 'desc'));

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const categories: AppCategory[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          categories.push({
            id: doc.id,
            name: data['name'],
            description: data['description'],
            imageUrl: data['imageUrl'],
            createdAt: data['createdAt']
          });
        });
        subscriber.next(categories);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  async addCategory(category: Omit<AppCategory, 'id' | 'createdAt'>): Promise<void> {
    const id = category.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    
    if (this.isMockMode) {
      const newCat: AppCategory = {
        ...category,
        id,
        createdAt: new Date().toISOString()
      };
      const list = [newCat, ...this.mockCategoriesSubject.value.filter(c => c.id !== id)];
      localStorage.setItem('monogram_mock_categories', JSON.stringify(list));
      this.mockCategoriesSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase not configured');

    const docRef = doc(fbDb, 'categories', id);
    await setDoc(docRef, {
      name: category.name,
      description: category.description,
      imageUrl: category.imageUrl,
      createdAt: serverTimestamp()
    });
  }

  async uploadCategoryImage(file: File): Promise<string> {
    if (this.isMockMode) {
      return Promise.resolve(URL.createObjectURL(file));
    }

    if (!fbStorage) throw new Error('Firebase Storage not configured');

    const filePath = `categories/cat_${Date.now()}_${file.name}`;
    const storageRef = ref(fbStorage, filePath);
    
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  }

  async deleteCategory(categoryId: string): Promise<void> {
    if (this.isMockMode) {
      const list = this.mockCategoriesSubject.value.filter(c => c.id !== categoryId);
      localStorage.setItem('monogram_mock_categories', JSON.stringify(list));
      this.mockCategoriesSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase not configured');

    const docRef = doc(fbDb, 'categories', categoryId);
    await deleteDoc(docRef);
  }

  async updateCategory(id: string, category: Partial<Omit<AppCategory, 'id' | 'createdAt'>>): Promise<void> {
    if (this.isMockMode) {
      const list = this.mockCategoriesSubject.value.map(c => {
        if (c.id === id) {
          return { ...c, ...category };
        }
        return c;
      });
      localStorage.setItem('monogram_mock_categories', JSON.stringify(list));
      this.mockCategoriesSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase not configured');

    const payload: any = {};
    if (category.name !== undefined) payload.name = category.name;
    if (category.description !== undefined) payload.description = category.description;
    if (category.imageUrl !== undefined) payload.imageUrl = category.imageUrl;

    const docRef = doc(fbDb, 'categories', id);
    await updateDoc(docRef, payload);
  }
}
