import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { PurchaseBaseService } from '../../services/purchase.base.service';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { AuthBaseService } from '../../services/auth.base.service';
import { ServiceRequestBaseService } from '../../services/service-request.base.service';
import { Purchase, Monogram, UserProfile, ServiceRequest } from '../../models/types';
import { Subscription, combineLatest, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { PricePipe } from '../../pipes/price.pipe';
import { environment } from '../../../environments/environment';
import { 
  LucideAngularModule, 
  Download, 
  Clock, 
  CheckCircle, 
  ShoppingBag, 
  MessageSquare, 
  Eye, 
  Sparkles 
} from 'lucide-angular';

interface PurchasedItemDetail extends Purchase {
  thumbnailUrl: string;
  category: string;
  description: string;
  monogramObject: Monogram | null;
}

@Component({
  selector: 'app-my-purchases',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    LucideAngularModule,
    PricePipe
  ],
  template: `
    <div class="purchases-container">
      <header class="page-header">
        <h1 class="page-title gradient-text">My Dashboard</h1>
        <p class="page-subtitle text-muted">
          Manage your digital downloads and track your service requests.
        </p>
      </header>

      <div class="dashboard-tabs">
        <button [class.active]="activeTab() === 'purchases'" (click)="activeTab.set('purchases')" class="tab-btn">Digital Purchases</button>
        <button [class.active]="activeTab() === 'services'" (click)="activeTab.set('services')" class="tab-btn">Service Requests</button>
      </div>

      <div *ngIf="isLoading(); else content" class="loading-state glass-panel">
        <div class="spinner"></div>
        <p>Loading your data...</p>
      </div>

      <ng-template #content>
        <!-- PURCHASES TAB -->
        <div *ngIf="activeTab() === 'purchases'">
          <div class="purchases-grid" *ngIf="purchasedItems().length > 0; else emptyPurchases">
          <mat-card 
            *ngFor="let item of purchasedItems()" 
            class="purchase-card glass-panel"
            [class.pending]="!item.paid"
            [class.approved]="item.paid">
            
            <!-- Badge overlay -->
            <div class="card-status-badge" [class.paid]="item.paid">
              <lucide-icon [name]="item.paid ? 'check-circle' : 'clock'" class="badge-icon"></lucide-icon>
              <span>{{ item.paid ? 'UNLOCKED' : 'AWAITING APPROVAL' }}</span>
            </div>

            <!-- Main Flex Content -->
            <div class="card-body">
              <!-- Left: Thumbnail (Vector preview) -->
              <div class="thumbnail-frame" [routerLink]="['/monogram', item.monogramId]">
                <img [src]="item.thumbnailUrl" [alt]="item.monogramName" class="thumbnail-img">
                <div class="glass-glare"></div>
              </div>

              <!-- Right: Info & Actions -->
              <div class="info-frame">
                <div class="info-header">
                  <span class="category-tag">{{ item.category }}</span>
                  <h3 class="monogram-name" [routerLink]="['/monogram', item.monogramId]">{{ item.monogramName }}</h3>
                  <p class="order-meta text-muted">
                    <span *ngIf="item.orderId" class="order-id-label">Order ID: <strong>{{ item.orderId }}</strong> &bull; </span>
                    Date: {{ formatDate(item.createdAt) | date:'mediumDate' }} &bull; Price: {{ item.price | appPrice }}
                  </p>
                </div>

                <p class="monogram-desc text-muted">{{ getShortDescription(item.description) }}</p>

                <div class="action-footer">
                  <!-- Case 1: Unlocked, display Download button -->
                  <button 
                    *ngIf="item.paid" 
                    mat-flat-button 
                    (click)="downloadFile(item)" 
                    [disabled]="activeDownloadingId() === item.id"
                    class="download-btn">
                    <lucide-icon name="download" class="btn-icon"></lucide-icon>
                    <span>{{ activeDownloadingId() === item.id ? 'Downloading...' : 'Download Clean File' }}</span>
                  </button>

                  <!-- Case 2: Pending payment, display WhatsApp action -->
                  <div *ngIf="!item.paid" class="pending-actions-row">
                    <a 
                      mat-flat-button 
                      [href]="getWhatsAppLink(item)" 
                      target="_blank" 
                      class="whatsapp-btn">
                      <lucide-icon name="message-square" class="btn-icon"></lucide-icon>
                      <span>Send Payment Proof</span>
                    </a>
                    
                    <a 
                      mat-stroked-button 
                      [routerLink]="['/monogram', item.monogramId]" 
                      class="details-btn">
                      <lucide-icon name="eye" class="btn-icon"></lucide-icon>
                      <span>View Details</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </mat-card>
        </div>
        </div>

        <!-- SERVICE REQUESTS TAB -->
        <div *ngIf="activeTab() === 'services'">
          <div class="purchases-grid" *ngIf="serviceRequests().length > 0; else emptyServices">
            <mat-card *ngFor="let req of serviceRequests()" class="purchase-card glass-panel" [class.approved]="req.status === 'completed'">
              <div class="card-status-badge" [class.paid]="req.status === 'completed' || req.status === 'paid'">
                <lucide-icon [name]="req.status === 'completed' ? 'check-circle' : 'clock'" class="badge-icon"></lucide-icon>
                <span>{{ req.status | uppercase }}</span>
              </div>
              <div class="card-body" style="padding: 20px;">
                <div class="info-header">
                  <span class="category-tag">{{ req.type === 'custom_design' ? 'Custom Design' : 'Physical Embroidery' }}</span>
                  <h3 class="monogram-name">{{ req.type === 'custom_design' ? 'Custom Design Request' : (req.monogramName || 'Embroidery Request') }}</h3>
                  <p class="order-meta text-muted">Req ID: <strong>{{ req.id }}</strong> &bull; Date: {{ formatDate(req.createdAt) | date:'mediumDate' }}</p>
                </div>
                
                <p class="monogram-desc text-muted" *ngIf="req.type === 'custom_design'">{{ req.designDescription }}</p>
                <p class="monogram-desc text-muted" *ngIf="req.type === 'physical_embroidery'">Fabric: {{ req.fabricDetails }}</p>

                <div class="action-footer" style="margin-top: 16px;">
                  <div *ngIf="req.status === 'pending_review'" class="status-msg text-muted">
                    We are reviewing your request to quote a price.
                  </div>
                  <div *ngIf="req.adminQuotedPrice" class="status-msg" [class.warning]="req.status === 'priced'" [class.text-muted]="req.status !== 'priced'">
                    Quoted Price: <strong>{{ req.adminQuotedPrice | appPrice }}</strong>
                  </div>
                  <button *ngIf="req.status === 'completed' && req.finalDesignFileUrl" mat-flat-button color="primary" class="download-btn full-width" (click)="downloadServiceFile(req.finalDesignFileUrl)">
                    <lucide-icon name="download" class="btn-icon"></lucide-icon>
                    <span>Download Final File</span>
                  </button>
                  <div *ngIf="req.status === 'completed' && !req.finalDesignFileUrl" class="status-msg text-success">
                    Request Completed.
                  </div>
                </div>
              </div>
            </mat-card>
          </div>
        </div>

      </ng-template>

      <!-- Empty States -->
      <ng-template #emptyPurchases>
        <div class="empty-state-panel glass-panel">
          <div class="empty-icon-wrapper">
            <lucide-icon name="shopping-bag" class="empty-icon"></lucide-icon>
          </div>
          <h3>Your Library is Empty</h3>
          <p class="text-muted">You haven't requested any custom monograms yet. Explore our luxury collection in the catalog to get started.</p>
          <button mat-flat-button color="primary" routerLink="/shop" class="browse-btn">Browse Monograms</button>
        </div>
      </ng-template>

      <ng-template #emptyServices>
        <div class="empty-state-panel glass-panel">
          <div class="empty-icon-wrapper">
            <lucide-icon name="sparkles" class="empty-icon"></lucide-icon>
          </div>
          <h3>No Service Requests</h3>
          <p class="text-muted">You haven't made any requests for custom designs or physical embroidery.</p>
          <button mat-flat-button color="primary" routerLink="/custom-design" class="browse-btn">Request Custom Design</button>
        </div>
      </ng-template>
    </div>
  `,
  styleUrl: './my-purchases.component.scss'
})
export class MyPurchasesComponent implements OnInit, OnDestroy {
  private readonly authService = inject(AuthBaseService);
  private readonly purchaseService = inject(PurchaseBaseService);
  private readonly monogramService = inject(MonogramBaseService);
  private readonly requestService = inject(ServiceRequestBaseService);

  readonly purchasedItems = signal<PurchasedItemDetail[]>([]);
  readonly serviceRequests = signal<ServiceRequest[]>([]);
  readonly isLoading = signal<boolean>(true);
  readonly activeDownloadingId = signal<string | null>(null);
  readonly activeTab = signal<'purchases' | 'services'>('purchases');

  private sub: Subscription | null = null;

  ngOnInit(): void {
    this.sub = this.authService.getCurrentUser().pipe(
      switchMap((user: UserProfile | null) => {
        if (!user) {
          this.isLoading.set(false);
          return of([[], []] as [Purchase[], Monogram[]]);
        }
        
        // Combine streams
        return combineLatest([
          this.purchaseService.getPurchasesForUser(user.uid),
          this.monogramService.getMonograms(),
          this.requestService.getUserRequests(user.uid)
        ]);
      })
    ).subscribe({
      next: ([purchases, monograms, requests]) => {
        this.serviceRequests.set(requests || []);
        
        if (!purchases || purchases.length === 0) {
          this.purchasedItems.set([]);
          this.isLoading.set(false);
          return;
        }

        // Cross-reference purchase records with catalog details
        const detailedList: PurchasedItemDetail[] = purchases.map(p => {
          const mono = monograms.find(m => m.id === p.monogramId);
          return {
            ...p,
            thumbnailUrl: mono?.thumbnailUrl || '',
            category: mono?.category || 'General',
            description: mono?.description || 'Exclusive custom monogram design files.',
            monogramObject: mono || null
          };
        });

        this.purchasedItems.set(detailedList);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load user purchases details:', err);
        this.isLoading.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.sub) {
      this.sub.unsubscribe();
    }
  }

  formatDate(date: any): any {
    if (!date) return '';
    
    // 1. If it's a Firestore Timestamp with toDate() function
    if (typeof date.toDate === 'function') {
      return date.toDate();
    }
    
    // 2. If it is an object or string whose toString() contains "Timestamp("
    if (typeof date.toString === 'function') {
      const str = date.toString();
      if (str && str.includes('Timestamp(')) {
        const match = str.match(/seconds=(\d+)/);
        if (match && match[1]) {
          return new Date(parseInt(match[1], 10) * 1000);
        }
      }
    }

    // 3. If it's a plain object serialized with seconds and nanoseconds (e.g., after SSR/hydration)
    if (typeof date === 'object' && 'seconds' in date && date.seconds) {
      return new Date(date.seconds * 1000);
    }

    // 4. If it is a string representation "Timestamp(seconds=..., nanoseconds=...)" or a date string
    if (typeof date === 'string') {
      if (date.includes('Timestamp(')) {
        const match = date.match(/seconds=(\d+)/);
        if (match && match[1]) {
          return new Date(parseInt(match[1], 10) * 1000);
        }
      }
      const parsed = Date.parse(date);
      if (!isNaN(parsed)) {
        return new Date(parsed);
      }
    }
    
    return date;
  }

  getShortDescription(desc: string): string {
    if (desc.length > 140) {
      return desc.substring(0, 137) + '...';
    }
    return desc;
  }

  getWhatsAppLink(item: PurchasedItemDetail): string {
    const phone = (environment.whatsappPhone || '2348000000000').replace(/\D/g, '');
    const symbol = environment.currencySymbol || '$';
    const orderRef = item.orderId ? `Order ID: *${item.orderId}*` : `Design ID: *${item.monogramId}*`;
    const text = encodeURIComponent(
      `Hi! I have ordered the monogram *${item.monogramName}* (${orderRef}) for *${symbol}${item.price.toFixed(2)}*.\n` +
      `My registered email is: *${item.userEmail}*.\n` +
      `I would like to submit my payment proof for verification.`
    );
    return `https://wa.me/${phone}?text=${text}`;
  }

  downloadServiceFile(url: string) {
    window.open(url, '_blank');
  }

  async downloadFile(item: PurchasedItemDetail): Promise<void> {
    if (!item.monogramObject) {
      alert('Cannot trigger download: monogram design data is missing.');
      return;
    }

    this.activeDownloadingId.set(item.id);
    try {
      await this.monogramService.downloadOriginalFile(item.monogramObject);
    } catch (err: any) {
      console.error(err);
      alert('Failed to execute clean file download: ' + err.message);
    } finally {
      this.activeDownloadingId.set(null);
    }
  }
}
