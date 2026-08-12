import { Injectable, inject } from '@angular/core';
import { PurchaseBaseService } from './purchase.base.service';
import { MonogramBaseService } from './monogram.base.service';
import { Purchase, Monogram } from '../models/types';
import { Observable } from 'rxjs';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class SupabasePurchaseService extends PurchaseBaseService {
  private readonly monogramService = inject(MonogramBaseService);

  constructor(private supabase: SupabaseService) {
    super();
  }

  private generateOrderId(): string {
    const timePart = Date.now().toString(36).toUpperCase();
    const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `ORD-${timePart}-${randomPart}`;
  }

  async requestPurchase(monogram: Monogram): Promise<Purchase> {
    const { data: { session } } = await this.supabase.client.auth.getSession();
    if (!session?.user) throw new Error('User must be logged in to order.');
    
    const user = session.user;
    const purchaseId = `${user.id}_${monogram.id}`;
    const orderId = this.generateOrderId();

    const { error } = await this.supabase.client.from('purchases').insert([{
      id: purchaseId,
      order_id: orderId,
      user_id: user.id,
      user_email: user.email,
      monogram_id: monogram.id,
      monogram_name: monogram.name,
      price: monogram.price,
      paid: false
    }]);

    if (error) throw error;
    await this.monogramService.incrementPurchaseCount(monogram.id);

    return {
      id: purchaseId,
      orderId: orderId,
      userId: user.id,
      userEmail: user.email || '',
      monogramId: monogram.id,
      monogramName: monogram.name,
      price: monogram.price,
      paid: false,
      createdAt: new Date().toISOString(),
      paidAt: null
    };
  }

  getPurchasesForUser(userId: string): Observable<Purchase[]> {
    return new Observable<Purchase[]>(subscriber => {
      this.supabase.client.from('purchases')
        .select('*')
        .eq('user_id', userId)
        .then(({ data, error }) => {
          if (error) subscriber.error(error);
          else if (data) {
            subscriber.next(data.map(d => this.mapPurchase(d)));
          }
        });
    });
  }

  getAllPurchasesForAdmin(): Observable<Purchase[]> {
    return new Observable<Purchase[]>(subscriber => {
      this.supabase.client.from('purchases')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data, error }) => {
          if (error) subscriber.error(error);
          else if (data) {
            subscriber.next(data.map(d => this.mapPurchase(d)));
          }
        });
    });
  }

  async markAsPaid(purchaseId: string): Promise<void> {
    const { error } = await this.supabase.client.from('purchases')
      .update({ paid: true, paid_at: new Date().toISOString() })
      .eq('id', purchaseId);
    
    if (error) throw error;
  }

  async deletePurchase(purchaseId: string): Promise<void> {
    const { error } = await this.supabase.client.from('purchases')
      .delete()
      .eq('id', purchaseId);
      
    if (error) throw error;
  }

  private mapPurchase(d: any): Purchase {
    return {
      id: d.id,
      orderId: d.order_id,
      userId: d.user_id,
      userEmail: d.user_email,
      monogramId: d.monogram_id,
      monogramName: d.monogram_name,
      price: d.price,
      paid: d.paid,
      createdAt: d.created_at,
      paidAt: d.paid_at
    };
  }
}
