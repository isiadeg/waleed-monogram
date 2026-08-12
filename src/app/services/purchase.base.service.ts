import { Observable } from 'rxjs';
import { Purchase, Monogram } from '../models/types';

export abstract class PurchaseBaseService {
  abstract requestPurchase(monogram: Monogram): Promise<Purchase>;
  abstract getPurchasesForUser(userId: string): Observable<Purchase[]>;
  abstract getAllPurchasesForAdmin(): Observable<Purchase[]>;
  abstract markAsPaid(purchaseId: string): Promise<void>;
  abstract deletePurchase(purchaseId: string): Promise<void>;
}
