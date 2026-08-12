import { Injectable, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MonogramBaseService } from './monogram.base.service';
import { Monogram, HomepageSettings } from '../models/types';
import { Observable, of, from, BehaviorSubject } from 'rxjs';
import { fbDb, fbStorage } from './firebase-init';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc,
  deleteDoc, 
  query, 
  orderBy, 
  onSnapshot,
  serverTimestamp,
  addDoc,
  increment,
  where,
  getDocs,
  writeBatch
} from 'firebase/firestore';
import { 
  ref, 
  uploadBytes, 
  getDownloadURL, 
  deleteObject 
} from 'firebase/storage';

@Injectable({
  providedIn: 'root'
})
export class FirebaseMonogramService extends MonogramBaseService {
  private isMockMode = false;
  private mockMonogramsSubject = new BehaviorSubject<Monogram[]>([]);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    super();
    this.isMockMode = !fbDb;
    if (this.isMockMode) {
      if (isPlatformBrowser(this.platformId)) {
        console.warn('Firebase Firestore is not configured. Falling back to LocalStorage Mock Monograms.');
        this.initMockMonograms();
      }
    }
  }

  private getMockSVG(type: 'crest' | 'blossom' | 'shield' | 'border', char: string): string {
    const goldGrad = `%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23d4af37'/%3E%3Cstop offset='50%25' stop-color='%23f3e5ab'/%3E%3Cstop offset='100%25' stop-color='%23aa7c11'/%3E%3C/linearGradient%3E`;
    const darkBg = `rect width='100%25' height='100%25' fill='%231e293b'/%3E`;
    
    if (type === 'crest') {
      return `data:image/svg+xml;utf8,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3C${darkBg}%3Cdefs%3E${goldGrad}%3C/defs%3E%3Ccircle cx='100' cy='100' r='85' fill='none' stroke='url(%23g)' stroke-width='4' stroke-dasharray='4,4'/%3E%3Ccircle cx='100' cy='100' r='75' fill='none' stroke='url(%23g)' stroke-width='2'/%3E%3Cpath d='M100,30 L110,50 L130,50 L115,62 L120,82 L100,70 L80,82 L85,62 L70,50 L90,50 Z' fill='url(%23g)' opacity='0.8'/%3E%3Ctext x='100' y='125' font-family='serif' font-size='64' font-weight='bold' fill='url(%23g)' text-anchor='middle'%3E${char}%3C/text%3E%3C/svg%3E`;
    } else if (type === 'blossom') {
      return `data:image/svg+xml;utf8,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3C${darkBg}%3Cdefs%3E${goldGrad}%3C/defs%3E%3Cpolygon points='100,20 170,60 170,140 100,180 30,140 30,60' fill='none' stroke='url(%23g)' stroke-width='3'/%3E%3Ccircle cx='100' cy='100' r='55' fill='none' stroke='url(%23g)' stroke-width='1.5' stroke-dasharray='8,4'/%3E%3Ctext x='100' y='120' font-family='serif' font-size='56' font-weight='bold' fill='url(%23g)' text-anchor='middle'%3E${char}%3C/text%3E%3C/svg%3E`;
    } else if (type === 'shield') {
      return `data:image/svg+xml;utf8,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3C${darkBg}%3Cdefs%3E${goldGrad}%3C/defs%3E%3Cpath d='M100,25 C140,25 170,35 170,75 C170,125 100,175 100,175 C100,175 30,125 30,75 C30,35 60,25 100,25 Z' fill='none' stroke='url(%23g)' stroke-width='4'/%3E%3Cpath d='M100,35 C132,35 158,43 158,75 C158,115 100,158 100,158 C100,158 42,115 42,75 C42,43 68,35 100,35 Z' fill='none' stroke='url(%23g)' stroke-width='1' opacity='0.6'/%3E%3Ctext x='100' y='115' font-family='sans-serif' font-size='48' font-weight='bold' fill='url(%23g)' text-anchor='middle'%3E${char}%3C/text%3E%3C/svg%3E`;
    } else {
      return `data:image/svg+xml;utf8,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3C${darkBg}%3Cdefs%3E${goldGrad}%3C/defs%3E%3Crect x='25' y='25' width='150' height='150' rx='15' fill='none' stroke='url(%23g)' stroke-width='4'/%3E%3Crect x='35' y='35' width='130' height='130' rx='10' fill='none' stroke='url(%23g)' stroke-width='1.5' stroke-dasharray='10,5'/%3E%3Ctext x='100' y='120' font-family='serif' font-size='60' font-style='italic' fill='url(%23g)' text-anchor='middle'%3E${char}%3C/text%3E%3C/svg%3E`;
    }
  }

  private initMockMonograms(): void {
    if (isPlatformBrowser(this.platformId)) {
      if (!localStorage.getItem('monogram_mock_monograms')) {
        const defaultMonograms: Monogram[] = [
          {
            id: 'mock_mono_1',
            name: 'Imperial Wreath Crest',
            description: 'An elegant royal wreath monogram featuring intricate oak leaves, standard machine-embroidered borders, and high density satin stitching. Fully optimized for formal linens and premium apparel.',
            price: 15.00,
            category: 'Alphabets',
            thumbnailUrl: this.getMockSVG('crest', 'A'),
            originalFilePath: 'mock_files/imperial_wreath_crest.dst',
            originalFileName: 'imperial_wreath_crest.dst',
            createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
            availableFormats: ['DST', 'PES', 'EXP'],
            stitchCount: 14500,
            dimensions: '4.5" x 4.8"',
            stitchDensity: 'High Density',
            optimalFabric: ['Linens', 'Jackets', 'Shirts'],
            colorCount: 2,
            hoopSize: '100mm x 100mm',
            tags: ['Premium', 'Wreath', 'Formal'],
            views: 45,
            purchaseCount: 5
          },
          {
            id: 'mock_mono_2',
            name: 'Geometric Hex Emblem',
            description: 'A beautiful interlocking hexagonal frame enclosing a minimalist display area. Created specifically for handkerchiefs, custom shirts, and clean modern styling.',
            price: 12.00,
            category: 'Geometric',
            thumbnailUrl: this.getMockSVG('blossom', 'M'),
            originalFilePath: 'mock_files/geometric_hex_emblem.dst',
            originalFileName: 'geometric_hex_emblem.dst',
            createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
            availableFormats: ['DST', 'PES'],
            stitchCount: 8200,
            dimensions: '3.2" x 3.2"',
            stitchDensity: 'Standard',
            optimalFabric: ['Handkerchiefs', 'Shirts', 'Cotton'],
            colorCount: 1,
            hoopSize: '100mm x 100mm',
            tags: ['Modern', 'Geometric', 'Minimalist'],
            views: 20,
            purchaseCount: 2
          },
          {
            id: 'mock_mono_3',
            name: 'Classic Victorian Shield',
            description: 'Sleek art-deco gothic shield enclosing an elegant letter chamber. Features clean run-stitch details surrounding heavy column fills. Perfect for heavy jackets and towels.',
            price: 18.00,
            category: 'Borders',
            thumbnailUrl: this.getMockSVG('shield', 'S'),
            originalFilePath: 'mock_files/classic_victorian_shield.dst',
            originalFileName: 'classic_victorian_shield.dst',
            createdAt: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
            availableFormats: ['DST', 'PES', 'EXP', 'JEF'],
            stitchCount: 18900,
            dimensions: '5.0" x 5.5"',
            stitchDensity: 'High Density',
            optimalFabric: ['Jackets', 'Towels', 'Canvas'],
            colorCount: 3,
            hoopSize: '130mm x 180mm',
            tags: ['Classic', 'Shield', 'Victorian'],
            views: 90,
            purchaseCount: 12
          },
          {
            id: 'mock_mono_4',
            name: 'Floral Handkerchief Border',
            description: 'Delicate floral scrollwork cascading in symmetric patterns to form a high-end square frame. Designed for larger frames but scales beautifully down.',
            price: 22.00,
            category: 'Floral',
            thumbnailUrl: this.getMockSVG('border', 'V'),
            originalFilePath: 'mock_files/floral_handkerchief_border.dst',
            originalFileName: 'floral_handkerchief_border.dst',
            createdAt: new Date().toISOString(),
            availableFormats: ['DST', 'PES', 'EXP', 'HUS'],
            stitchCount: 11200,
            dimensions: '4.0" x 4.0"',
            stitchDensity: 'Standard',
            optimalFabric: ['Linens', 'Handkerchiefs', 'Silk'],
            colorCount: 4,
            hoopSize: '100mm x 100mm',
            tags: ['Floral', 'Border', 'Delicate'],
            views: 12,
            purchaseCount: 0
          }
        ];
        localStorage.setItem('monogram_mock_monograms', JSON.stringify(defaultMonograms));
        
        // Seed dummy base64 file data for mock downloads
        const dummyBase64 = 'data:application/octet-stream;base64,VEhJUyBJUyBBIE1PQ0sgRU1CUk9JREVSWSBGSUxFIChEU1QvUEVTIEZPUk1BVCkgR0VORVJBVEVEIEJZIFRIRSBNT05PR1JBTSBTSE9QIE1PQ0sgRU5HSU5FLg==';
        localStorage.setItem('monogram_mock_file_mock_mono_1', dummyBase64);
        localStorage.setItem('monogram_mock_file_mock_mono_2', dummyBase64);
        localStorage.setItem('monogram_mock_file_mock_mono_3', dummyBase64);
        localStorage.setItem('monogram_mock_file_mock_mono_4', dummyBase64);
      }
      
      // Read and emit current mock monograms
      const list = JSON.parse(localStorage.getItem('monogram_mock_monograms') || '[]');
      this.mockMonogramsSubject.next(list);
    }
  }


  getMonograms(): Observable<Monogram[]> {
    if (this.isMockMode) {
      return this.mockMonogramsSubject.asObservable();
    }

    if (!fbDb) return of([]);

    return new Observable<Monogram[]>(subscriber => {
      const colRef = collection(fbDb, 'monograms');
      const q = query(colRef, orderBy('createdAt', 'desc'));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const monograms: Monogram[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          monograms.push({
            id: doc.id,
            name: data['name'],
            description: data['description'],
            price: data['price'],
            category: data['category'],
            thumbnailUrl: data['thumbnailUrl'],
            originalFilePath: data['originalFilePath'],
            originalFileName: data['originalFileName'],
            productCode: data['productCode'],
            createdAt: data['createdAt'],
            stitchCount: data['stitchCount'],
            dimensions: data['dimensions'],
            stitchDensity: data['stitchDensity'],
            optimalFabric: data['optimalFabric'],
            colorCount: data['colorCount'],
            hoopSize: data['hoopSize'],
            tags: data['tags'],
            availableFormats: data['availableFormats'],
            views: data['views'] || 0,
            purchaseCount: data['purchaseCount'] || 0
          });
        });
        subscriber.next(monograms);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  getMonogram(id: string): Observable<Monogram | null> {
    if (this.isMockMode) {
      const item = this.mockMonogramsSubject.value.find(m => m.id === id) || null;
      return of(item);
    }

    if (!fbDb) return of(null);

    return new Observable<Monogram | null>(subscriber => {
      const docRef = doc(fbDb, 'monograms', id);
      
      const unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          subscriber.next({
            id: docSnap.id,
            name: data['name'],
            description: data['description'],
            price: data['price'],
            category: data['category'],
            thumbnailUrl: data['thumbnailUrl'],
            originalFilePath: data['originalFilePath'],
            originalFileName: data['originalFileName'],
            productCode: data['productCode'],
            createdAt: data['createdAt'],
            stitchCount: data['stitchCount'],
            dimensions: data['dimensions'],
            stitchDensity: data['stitchDensity'],
            optimalFabric: data['optimalFabric'],
            colorCount: data['colorCount'],
            hoopSize: data['hoopSize'],
            tags: data['tags'],
            availableFormats: data['availableFormats'],
            views: data['views'] || 0,
            purchaseCount: data['purchaseCount'] || 0
          });
        } else {
          subscriber.next(null);
        }
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  async uploadMonogram(metadata: Partial<Monogram>, originalFile: File, thumbnailFile: File): Promise<void> {
    if (this.isMockMode) {
      const id = 'mock_mono_' + Math.random().toString(36).substr(2, 9);
      
      const newMonogram: Monogram = {
        ...metadata,
        id,
        name: metadata.name || 'Unnamed Monogram',
        description: metadata.description || '',
        price: Number(metadata.price) || 0,
        category: metadata.category || 'Alphabets',
        thumbnailUrl: 'assets/images/placeholder.png',
        originalFilePath: `mock_files/${id}/${originalFile.name}`,
        originalFileName: originalFile.name,
        productCode: metadata.productCode,
        createdAt: new Date().toISOString()
      };

      const list = [newMonogram, ...this.mockMonogramsSubject.value];
      localStorage.setItem('monogram_mock_monograms', JSON.stringify(list));
      localStorage.setItem(`monogram_mock_file_${id}`, 'data:application/octet-stream;base64,TU9DS19GSUxF');
      this.mockMonogramsSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase is not configured.');

    // Create a new document in the monograms collection to get a unique ID
    const monogramCol = collection(fbDb, 'monograms');
    const monogramDocRef = doc(monogramCol);
    const id = monogramDocRef.id;

    if (!fbStorage) throw new Error('Firebase Storage is not configured.');

    // 1. Upload Thumbnail to Storage
    const thumbRef = ref(fbStorage, `monograms/${id}/thumbnail_${thumbnailFile.name}`);
    const thumbSnapshot = await uploadBytes(thumbRef, thumbnailFile);
    const thumbUrl = await getDownloadURL(thumbSnapshot.ref);

    // 2. Upload Original Clean File to Storage (kept in a 'private' path)
    const originalRef = ref(fbStorage, `monograms/${id}/original/${originalFile.name}`);
    await uploadBytes(originalRef, originalFile);

    // 3. Save monogram metadata with Storage URL
    await setDoc(monogramDocRef, this.removeUndefinedFields({
      ...metadata,
      thumbnailUrl: thumbUrl,
      originalFilePath: `monograms/${id}/original/${originalFile.name}`,
      originalFileName: originalFile.name,
      createdAt: serverTimestamp()
    }));

    // Save record of the clean file in private subcollection for easy lookup
    const originalDocRef = doc(fbDb, 'monograms', id, 'files', 'original');
    await setDoc(originalDocRef, {
      fileName: originalFile.name,
      storagePath: `monograms/${id}/original/${originalFile.name}`,
      createdAt: serverTimestamp()
    });
  }

  async updateMonogram(id: string, updates: Partial<Monogram>, originalFile?: File, thumbnailFile?: File): Promise<void> {
    if (this.isMockMode) {
      const fileUpdates: Partial<Monogram> = {};
      if (thumbnailFile) {
        fileUpdates.thumbnailUrl = 'assets/images/placeholder.png';
      }
      if (originalFile) {
        fileUpdates.originalFilePath = `mock_files/${id}/${originalFile.name}`;
        fileUpdates.originalFileName = originalFile.name;
      }
      const list = this.mockMonogramsSubject.value.map(m => 
        m.id === id ? { ...m, ...updates, ...fileUpdates } : m
      );
      localStorage.setItem('monogram_mock_monograms', JSON.stringify(list));
      this.mockMonogramsSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase is not configured.');

    const monogramDocRef = doc(fbDb, 'monograms', id);
    const fileUpdates: Partial<Monogram> = {};
    const existingSnap = await getDoc(monogramDocRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : null;

    if (thumbnailFile) {
      if (!fbStorage) throw new Error('Firebase Storage is not configured.');
      const thumbRef = ref(fbStorage, `monograms/${id}/thumbnail_${thumbnailFile.name}`);
      const thumbSnapshot = await uploadBytes(thumbRef, thumbnailFile);
      fileUpdates.thumbnailUrl = await getDownloadURL(thumbSnapshot.ref);

      if (existingData?.['thumbnailUrl'] && existingData['thumbnailUrl'] !== fileUpdates.thumbnailUrl) {
        try {
          await deleteObject(ref(fbStorage, existingData['thumbnailUrl']));
        } catch (e) {
          console.warn('Previous thumbnail storage deletion skipped/failed', e);
        }
      }
    }

    if (originalFile) {
      if (!fbStorage) throw new Error('Firebase Storage is not configured.');
      const originalPath = `monograms/${id}/original/${originalFile.name}`;
      const originalRef = ref(fbStorage, originalPath);
      await uploadBytes(originalRef, originalFile);

      fileUpdates.originalFilePath = originalPath;
      fileUpdates.originalFileName = originalFile.name;

      const originalDocRef = doc(fbDb, 'monograms', id, 'files', 'original');
      await setDoc(originalDocRef, {
        fileName: originalFile.name,
        storagePath: originalPath,
        updatedAt: serverTimestamp()
      }, { merge: true });

      if (existingData?.['originalFilePath'] && existingData['originalFilePath'] !== originalPath) {
        try {
          await deleteObject(ref(fbStorage, existingData['originalFilePath']));
        } catch (e) {
          console.warn('Previous original file storage deletion skipped/failed', e);
        }
      }
    }

    await updateDoc(monogramDocRef, this.removeUndefinedFields({
      ...updates,
      ...fileUpdates,
      // Ensure we don't accidentally overwrite the ID or creation date if passed
      id: undefined, 
      createdAt: undefined
    }));
  }

  async deleteMonogram(id: string): Promise<void> {
    if (this.isMockMode) {
      const list = this.mockMonogramsSubject.value.filter(m => m.id !== id);
      localStorage.setItem('monogram_mock_monograms', JSON.stringify(list));
      localStorage.removeItem(`monogram_mock_file_${id}`);
      this.mockMonogramsSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb || !fbStorage) throw new Error('Firebase is not configured.');

    // 1. Fetch paths from Firestore to delete from Storage
    const monogramDocRef = doc(fbDb, 'monograms', id);
    const monoSnap = await getDoc(monogramDocRef);
    
    if (monoSnap.exists()) {
      const data = monoSnap.data();
      
      // Delete thumbnail
      try {
        const thumbRef = ref(fbStorage, data['thumbnailUrl']);
        await deleteObject(thumbRef);
      } catch (e) { console.warn('Thumbnail storage deletion skipped/failed', e); }

      // Delete original file
      try {
        const originalRef = ref(fbStorage, data['originalFilePath']);
        await deleteObject(originalRef);
      } catch (e) { console.warn('Original file storage deletion skipped/failed', e); }
    }

    // 2. Delete the Firestore documents
    const originalDocRef = doc(fbDb, 'monograms', id, 'files', 'original');
    await deleteDoc(originalDocRef);
    await deleteDoc(monogramDocRef);
  }

  async downloadOriginalFile(monogram: Monogram): Promise<void> {
    if (this.isMockMode) {
      const fileData = localStorage.getItem(`monogram_mock_file_${monogram.id}`);
      if (!fileData) throw new Error('Original file not found in mock database.');
      this.triggerBrowserDownload(fileData, monogram.originalFileName);
      return;
    }

    if (!fbDb || !fbStorage) throw new Error('Firebase is not configured.');

    // 1. Verify existence in Firestore
    const originalDocRef = doc(fbDb, 'monograms', monogram.id, 'files', 'original');
    const docSnap = await getDoc(originalDocRef);

    if (!docSnap.exists()) {
      throw new Error('Original file record not found.');
    }

    const storagePath = docSnap.data()['storagePath'];
    
    // 2. Get Secure Download URL from Storage
    const fileRef = ref(fbStorage, storagePath);
    const downloadUrl = await getDownloadURL(fileRef);

    // 3. Trigger Download
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = monogram.originalFileName;
    link.target = '_blank'; // Some browsers need this for external URLs
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  private triggerBrowserDownload(fileData: string, fileName: string): void {
    // Convert base64 data url back to raw blob for download
    const base64Content = fileData.split(',')[1] || fileData;
    const byteCharacters = atob(base64Content);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'application/octet-stream' });

    // Trigger download in browser
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    
    // Clean up
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }

  private removeUndefinedFields<T extends Record<string, any>>(value: T): T {
    return Object.fromEntries(
      Object.entries(value).filter(([, fieldValue]) => fieldValue !== undefined)
    ) as T;
  }

  getHomepageSettings(): Observable<HomepageSettings> {
    if (this.isMockMode) {
      if (isPlatformBrowser(this.platformId)) {
        const stored = localStorage.getItem('monogram_mock_homepage_settings');
        if (stored) {
          return of(JSON.parse(stored));
        }
      }
      return of({
        useLiveHomeDesigns: false,
        featuredDesignIds: [],
        showcaseDesignIds: []
      });
    }

    if (!fbDb) {
      return of({
        useLiveHomeDesigns: false,
        featuredDesignIds: [],
        showcaseDesignIds: []
      });
    }

    return new Observable<HomepageSettings>(subscriber => {
      const docRef = doc(fbDb, 'settings', 'homepage');
      const unsubscribe = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          subscriber.next({
            useLiveHomeDesigns: !!data['useLiveHomeDesigns'],
            featuredDesignIds: data['featuredDesignIds'] || [],
            showcaseDesignIds: data['showcaseDesignIds'] || []
          });
        } else {
          subscriber.next({
            useLiveHomeDesigns: false,
            featuredDesignIds: [],
            showcaseDesignIds: []
          });
        }
      }, (error) => {
        subscriber.error(error);
      });
      return () => unsubscribe();
    });
  }

  async updateHomepageSettings(settings: HomepageSettings): Promise<void> {
    if (this.isMockMode) {
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('monogram_mock_homepage_settings', JSON.stringify(settings));
      }
      return;
    }

    if (!fbDb) throw new Error('Firebase is not configured.');

    const docRef = doc(fbDb, 'settings', 'homepage');
    await setDoc(docRef, settings, { merge: true });
  }

  async incrementViews(id: string): Promise<void> {
    if (this.isMockMode) {
      const list = this.mockMonogramsSubject.value.map(m => {
        if (m.id === id) {
          return { ...m, views: (m.views || 0) + 1 };
        }
        return m;
      });
      localStorage.setItem('monogram_mock_monograms', JSON.stringify(list));
      this.mockMonogramsSubject.next(list);
      return;
    }

    if (!fbDb) return;
    const docRef = doc(fbDb, 'monograms', id);
    await updateDoc(docRef, {
      views: increment(1)
    });
  }

  async incrementPurchaseCount(id: string): Promise<void> {
    if (this.isMockMode) {
      const monos = this.mockMonogramsSubject.value;
      const index = monos.findIndex(m => m.id === id);
      if (index !== -1) {
        monos[index] = { ...monos[index], purchaseCount: (monos[index].purchaseCount || 0) + 1 };
        localStorage.setItem('monogram_mock_db', JSON.stringify(monos));
        this.mockMonogramsSubject.next([...monos]);
      }
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase not configured');

    const docRef = doc(fbDb, 'monograms', id);
    await updateDoc(docRef, { purchaseCount: increment(1) });
  }

  async updateMonogramsCategory(oldName: string, newName: string): Promise<void> {
    if (this.isMockMode) {
      const monos = this.mockMonogramsSubject.value.map(m => {
        if (m.category === oldName) {
          return { ...m, category: newName };
        }
        return m;
      });
      localStorage.setItem('monogram_mock_db', JSON.stringify(monos));
      this.mockMonogramsSubject.next(monos);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase not configured');

    const q = query(collection(fbDb, 'monograms'), where('category', '==', oldName));
    const snapshot = await getDocs(q);
    const batch = writeBatch(fbDb);
    
    snapshot.docs.forEach(docSnap => {
      batch.update(docSnap.ref, { category: newName });
    });
    
    await batch.commit();
  }
}
