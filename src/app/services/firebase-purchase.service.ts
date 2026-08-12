import { Injectable, Inject, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PurchaseBaseService } from './purchase.base.service';
import { MonogramBaseService } from './monogram.base.service';
import { Purchase, Monogram } from '../models/types';
import { Observable, of, BehaviorSubject } from 'rxjs';
import { map } from 'rxjs/operators';
import { fbDb, fbAuth } from './firebase-init';
import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';

@Injectable({
  providedIn: 'root'
})
export class FirebasePurchaseService extends PurchaseBaseService {
  private isMockMode = false;
  private mockPurchasesSubject = new BehaviorSubject<Purchase[]>([]);
  private readonly monogramService = inject(MonogramBaseService);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    super();
    this.isMockMode = !fbDb;
    if (this.isMockMode) {
      if (isPlatformBrowser(this.platformId)) {
        console.warn('Firebase Firestore is not configured. Falling back to LocalStorage Mock Purchases.');
        this.initMockPurchases();
      }
    }
  }

  private initMockPurchases(): void {
    if (isPlatformBrowser(this.platformId)) {
      if (!localStorage.getItem('monogram_mock_purchases')) {
        // Seed an empty list or some default pending purchases for demonstration if desired.
        localStorage.setItem('monogram_mock_purchases', JSON.stringify([]));
      }
      const list = JSON.parse(localStorage.getItem('monogram_mock_purchases') || '[]');
      this.mockPurchasesSubject.next(list);
    }
  }

  private generateOrderId(): string {
    const timePart = Date.now().toString(36).toUpperCase();
    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `ORD-${timePart}-${randomPart}`;
  }

  async requestPurchase(monogram: Monogram): Promise<Purchase> {
    if (this.isMockMode) {
      const storedUser = localStorage.getItem('monogram_mock_current_user');
      if (!storedUser) {
        throw new Error('User must be logged in to order.');
      }
      const user = JSON.parse(storedUser);
      const purchaseId = `${user.uid}_${monogram.id}`;
      
      const newPurchase: Purchase = {
        id: purchaseId,
        orderId: this.generateOrderId(),
        userId: user.uid,
        userEmail: user.email,
        monogramId: monogram.id,
        monogramName: monogram.name,
        price: Number(monogram.price),
        paid: false,
        createdAt: new Date().toISOString(),
        paidAt: null
      };

      const list = [...this.mockPurchasesSubject.value.filter(p => p.id !== purchaseId), newPurchase];
      localStorage.setItem('monogram_mock_purchases', JSON.stringify(list));
      this.mockPurchasesSubject.next(list);
      await this.monogramService.incrementPurchaseCount(monogram.id);
      return Promise.resolve(newPurchase);
    }

    if (!fbDb || !fbAuth || !fbAuth.currentUser) {
      throw new Error('User must be logged in to order.');
    }

    const user = fbAuth.currentUser;
    const purchaseId = `${user.uid}_${monogram.id}`;
    const purchaseDocRef = doc(fbDb, 'purchases', purchaseId);

    const orderId = this.generateOrderId();

    await setDoc(purchaseDocRef, {
      orderId: orderId,
      userId: user.uid,
      userEmail: user.email || '',
      monogramId: monogram.id,
      monogramName: monogram.name,
      price: Number(monogram.price),
      paid: false,
      createdAt: serverTimestamp(),
      paidAt: null
    });

    await this.monogramService.incrementPurchaseCount(monogram.id);

    return {
      id: purchaseId,
      orderId: orderId,
      userId: user.uid,
      userEmail: user.email || '',
      monogramId: monogram.id,
      monogramName: monogram.name,
      price: Number(monogram.price),
      paid: false,
      createdAt: new Date().toISOString(),
      paidAt: null
    };
  }

  getPurchasesForUser(userId: string): Observable<Purchase[]> {
    if (this.isMockMode) {
      return this.mockPurchasesSubject.asObservable().pipe(
        map(list => list.filter(p => p.userId === userId))
      );
    }

    if (!fbDb) return of([]);

    return new Observable<Purchase[]>(subscriber => {
      const colRef = collection(fbDb, 'purchases');
      const q = query(colRef, where('userId', '==', userId));

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const purchases: Purchase[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          purchases.push({
            id: doc.id,
            orderId: data['orderId'],
            userId: data['userId'],
            userEmail: data['userEmail'],
            monogramId: data['monogramId'],
            monogramName: data['monogramName'],
            price: data['price'],
            paid: data['paid'],
            createdAt: data['createdAt'],
            paidAt: data['paidAt']
          });
        });
        subscriber.next(purchases);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  getAllPurchasesForAdmin(): Observable<Purchase[]> {
    if (this.isMockMode) {
      return this.mockPurchasesSubject.asObservable().pipe(
        map(list => [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
      );
    }

    if (!fbDb) return of([]);

    return new Observable<Purchase[]>(subscriber => {
      const colRef = collection(fbDb, 'purchases');
      const q = query(colRef, orderBy('createdAt', 'desc'));

      const unsubscribe = onSnapshot(q, (snapshot) => {
        const purchases: Purchase[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          purchases.push({
            id: doc.id,
            orderId: data['orderId'],
            userId: data['userId'],
            userEmail: data['userEmail'],
            monogramId: data['monogramId'],
            monogramName: data['monogramName'],
            price: data['price'],
            paid: data['paid'],
            createdAt: data['createdAt'],
            paidAt: data['paidAt']
          });
        });
        subscriber.next(purchases);
      }, (error) => {
        subscriber.error(error);
      });

      return () => unsubscribe();
    });
  }

  async markAsPaid(purchaseId: string): Promise<void> {
    if (this.isMockMode) {
      const list = this.mockPurchasesSubject.value.map(p => {
        if (p.id === purchaseId) {
          return { ...p, paid: true, paidAt: new Date().toISOString() };
        }
        return p;
      });
      localStorage.setItem('monogram_mock_purchases', JSON.stringify(list));
      this.mockPurchasesSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase is not configured.');

    const docRef = doc(fbDb, 'purchases', purchaseId);
    await updateDoc(docRef, {
      paid: true,
      paidAt: serverTimestamp()
    });
  }

  async deletePurchase(purchaseId: string): Promise<void> {
    if (this.isMockMode) {
      const list = this.mockPurchasesSubject.value.filter(p => p.id !== purchaseId);
      localStorage.setItem('monogram_mock_purchases', JSON.stringify(list));
      this.mockPurchasesSubject.next(list);
      return Promise.resolve();
    }

    if (!fbDb) throw new Error('Firebase is not configured.');

    const docRef = doc(fbDb, 'purchases', purchaseId);
    await deleteDoc(docRef);
  }
}
