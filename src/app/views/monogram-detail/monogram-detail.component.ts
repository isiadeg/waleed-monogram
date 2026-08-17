import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { PurchaseBaseService } from '../../services/purchase.base.service';
import { AuthBaseService } from '../../services/auth.base.service';
import { CategoryBaseService } from '../../services/category.base.service';
import { Monogram, Purchase, UserProfile, AppCategory } from '../../models/types';
import { PricePipe } from '../../pipes/price.pipe';
import { environment } from '../../../environments/environment';
import { Subscription, combineLatest } from 'rxjs';
import { 
  LucideAngularModule, 
  ArrowLeft, 
  MessageSquare, 
  Download, 
  FileText, 
  CheckCircle, 
  Clock, 
  Sparkles, 
  Grid,
  Zap
} from 'lucide-angular';

@Component({
  selector: 'app-monogram-detail',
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
    <div class="detail-container" *ngIf="monogram(); else loadingOrError">
      <!-- Back button -->
      <a routerLink="/" class="back-link">
        <lucide-icon name="arrow-left" class="back-icon"></lucide-icon>
        <span>Back to Catalog</span>
      </a>

      <!-- Split Layout -->
      <div class="detail-grid">
        <!-- Left: Image Showcase -->
        <div class="image-showcase glass-panel">
          <div class="image-frame">
            <img [src]="monogram()?.thumbnailUrl" [alt]="monogram()?.name" class="detail-image">
            <div class="watermark-overlay-text">stitch by leed</div>
            <div class="watermark-tag">
              <lucide-icon name="sparkles" class="tag-icon"></lucide-icon>
              <span>Protected Preview</span>
            </div>
          </div>
        </div>

        <!-- Right: Metadata & Actions -->
        <div class="info-showcase glass-panel">
          <div class="info-header">
            <div class="product-badge">{{ monogram()?.category }}</div>
            <h1 class="product-title gradient-text">{{ monogram()?.name }}</h1>
            
            <div class="recommended-tags-row" *ngIf="monogram()?.tags?.length">
              <span class="tag-badge" *ngFor="let tag of monogram()?.tags">
                {{ tag }}
              </span>
            </div>
          </div>

          <div class="price-box">
            <span class="price-label">Purchase Price</span>
            <span class="price-value">{{ monogram()?.price | appPrice }}</span>
          </div>

          <div class="info-tabs">
            <div class="tab-content">
              <h3 class="section-title">Description</h3>
              <p class="description-text">{{ monogram()?.description }}</p>
 
              <h3 class="section-title">Stitch Specifications</h3>
              <div class="specs-grid">
                <div class="spec-card">
                  <span class="spec-label">File Formats</span>
                  <span class="spec-value">{{ formatFormats(monogram()) }}</span>
                </div>
                <div class="spec-card">
                  <span class="spec-label">Optimal Size</span>
                  <div class="spec-value" style="display: flex; flex-direction: column; gap: 4px;">
                    <ng-container *ngIf="resolvedDimensions.length === 1 && resolvedDimensions[0].key === 'general'">
                      <span>{{ resolvedDimensions[0].value }}</span>
                    </ng-container>
                    <ng-container *ngIf="resolvedDimensions.length > 1 || (resolvedDimensions.length === 1 && resolvedDimensions[0].key !== 'general')">
                      <div *ngFor="let dim of resolvedDimensions" style="display: flex; justify-content: space-between; font-size: 0.9em;">
                        <span class="text-muted" style="text-transform: capitalize; margin-right: 8px;">{{ dim.key }}:</span>
                        <span style="text-align: right;">{{ dim.value }}</span>
                      </div>
                    </ng-container>
                  </div>
                </div>
                <div class="spec-card">
                  <span class="spec-label">Stitch Count</span>
                  <span class="spec-value">{{ resolvedStitchCount }}</span>
                </div>
                
                <!-- Commented out stitch density for later handling
                <div class="spec-card">
                  <span class="spec-label">Stitch Density</span>
                  <span class="spec-value">{{ monogram()?.stitchDensity || 'High Density Column' }}</span>
                </div>
                -->
                
                <div class="spec-card">
                  <span class="spec-label">Color count</span>
                  <span class="spec-value">{{ resolvedColorCount }}</span>
                </div>
                
                <!-- Commented out optimized for
                <div class="spec-card">
                  <span class="spec-label">Optimized For</span>
                  <span class="spec-value">{{ formatFabrics(monogram()?.optimalFabric) }}</span>
                </div>
                -->

                <div class="spec-card" *ngIf="monogram()?.hoopSize">
                  <span class="spec-label">Min. Hoop Size</span>
                  <span class="spec-value">{{ monogram()?.hoopSize }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Purchase Call-To-Action Desk -->
          <div class="cta-deck">
            <ng-container *ngIf="currentUser(); else guestCta">
              <!-- Case 1: Already Purchased and Approved -->
              <div *ngIf="purchase()?.paid" class="cta-approved glass-panel">
                <div class="status-indicator success">
                  <lucide-icon name="check-circle" class="status-icon"></lucide-icon>
                  <div>
                    <h4>Purchase Approved</h4>
                    <p>Your download of the clean files is fully unlocked.</p>
                  </div>
                </div>
                <button 
                  mat-flat-button 
                  (click)="downloadOriginalFile()" 
                  [disabled]="isActionLoading()"
                  class="download-btn full-width">
                  <lucide-icon name="download" class="btn-icon"></lucide-icon>
                  <span>{{ isActionLoading() ? 'Preparing Clean File...' : 'Download Clean DST/PES' }}</span>
                </button>
              </div>

              <!-- Case 2: Purchase Requested but Pending Payment Approval -->
              <div *ngIf="purchase() && !purchase()?.paid" class="cta-pending glass-panel">
                <div class="status-indicator warning">
                  <lucide-icon name="clock" class="status-icon"></lucide-icon>
                  <div>
                    <h4>Order Awaiting Approval</h4>
                    <p>Order registered. Send payment and notify admin for instant download.</p>
                  </div>
                </div>
                <div class="pending-actions">
                  <a 
                    mat-flat-button 
                    [href]="getWhatsAppLink()" 
                    target="_blank" 
                    class="whatsapp-btn full-width">
                    <lucide-icon name="message-square" class="btn-icon"></lucide-icon>
                    <span>Send Payment Proof (WhatsApp)</span>
                  </a>
                </div>
              </div>

              <!-- Case 3: Logged in, Not Purchased Yet -->
              <div *ngIf="!purchase()" class="cta-buy">
                <button 
                  mat-flat-button 
                  (click)="buyViaWhatsApp()" 
                  [disabled]="isActionLoading()"
                  class="order-btn full-width">
                  <lucide-icon name="message-square" class="btn-icon"></lucide-icon>
                  <span>{{ isActionLoading() ? 'Registering Order...' : 'Order via WhatsApp' }}</span>
                </button>
                <p class="cta-hint text-muted">
                  Clicking triggers instant local order registration and opens our verified WhatsApp channel for payment coordinates.
                </p>
              </div>
            </ng-container>

            <!-- Case 4: Not Signed In -->
            <ng-template #guestCta>
              <div class="cta-guest glass-panel">
                <lucide-icon name="sparkles" class="guest-icon"></lucide-icon>
                <p class="guest-text">Sign in to purchase designs, track your order receipts, and download premium files instantly.</p>
                <button 
                  mat-flat-button 
                  color="primary" 
                  (click)="goToLogin()" 
                  class="signin-btn full-width">
                  <span>Sign In to Purchase</span>
                </button>
              </div>
            </ng-template>
          </div>

          <!-- Physical Service CTA -->
          <div class="physical-service-cta" *ngIf="resolvedAllowPhysicalEmbroidery" style="margin-top: 24px; padding-top: 24px; border-top: 1px solid var(--border-color);">
            <h4 style="margin-bottom: 8px;">Want us to embroider this for you?</h4>
            <p class="text-muted" style="margin-bottom: 16px; font-size: 0.95rem;">Let our experts stitch this exact design for you for a perfect finish.</p>
            <a 
              mat-stroked-button 
              [routerLink]="['/physical-embroidery']" 
              [queryParams]="{monogramId: monogram()?.id}"
              class="physical-btn full-width"
              style="height: 48px; border-radius: 8px;">
              <lucide-icon name="scissors" class="btn-icon" style="margin-right: 8px;"></lucide-icon>
              <span>Request Physical Embroidery</span>
            </a>
          </div>

        </div>
      </div>
    </div>

    <!-- Loading / Error states -->
    <ng-template #loadingOrError>
      <div class="loading-container glass-panel" *ngIf="isLoading()">
        <div class="spinner"></div>
        <p>Loading premium monogram details...</p>
      </div>
      
      <div class="error-container glass-panel" *ngIf="!isLoading()">
        <lucide-icon name="alert-triangle" class="error-icon"></lucide-icon>
        <h3>Monogram Not Found</h3>
        <p class="text-muted">The requested monogram could not be retrieved from the catalog.</p>
        <button mat-flat-button color="primary" routerLink="/shop" class="back-btn">Back to Catalog</button>
      </div>
    </ng-template>

    <!-- Sticky Upsell Banner for Physical Embroidery -->
    <div class="sticky-upsell-banner glass-panel" *ngIf="monogram() && resolvedAllowPhysicalEmbroidery">
      <div class="banner-content">
        <span class="banner-text">No machine? Let us embroider it for you!</span>
        <a mat-flat-button color="accent" [routerLink]="['/physical-embroidery']" [queryParams]="{monogramId: monogram()?.id}" class="banner-btn">
          Request Embroidery
        </a>
      </div>
    </div>
  `,
  styleUrl: './monogram-detail.component.scss'
})
export class MonogramDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly monogramService = inject(MonogramBaseService);
  private readonly purchaseService = inject(PurchaseBaseService);
  private readonly authService = inject(AuthBaseService);
  private readonly categoryService = inject(CategoryBaseService);

  formatFabrics(fabrics: string[] | string | undefined): string {
    if (!fabrics) return 'Linens, Jackets, Shirts';
    if (Array.isArray(fabrics)) {
      return fabrics.length > 0 ? fabrics.join(', ') : 'Linens, Jackets, Shirts';
    }
    return fabrics;
  }

  formatFormats(mono: Monogram | null | undefined): string {
    if (!mono) return 'DST';
    if (mono.availableFormats && mono.availableFormats.length > 0) {
      const joined = mono.availableFormats.join(', ');
      return joined.toLowerCase().includes('multiple') ? 'DST' : joined;
    }
    // Fallback to the extension of the original file if no explicit list
    const ext = mono.originalFileName?.split('.')?.pop()?.toUpperCase();
    return ext === 'ZIP' ? 'DST' : (ext || 'DST');
  }

  readonly monogram = signal<Monogram | null>(null);
  readonly currentUser = signal<UserProfile | null>(null);
  readonly purchase = signal<Purchase | null>(null);
  readonly category = signal<AppCategory | null>(null);
  readonly isLoading = signal<boolean>(true);
  readonly isActionLoading = signal<boolean>(false);

  get resolvedAllowPhysicalEmbroidery(): boolean {
    const mono = this.monogram();
    if (mono && mono.allowPhysicalEmbroidery) return true;
    const cat = this.category();
    if (cat && cat.allowPhysicalEmbroidery) return true;
    return false;
  }

  get resolvedStitchCount(): string {
    const mono = this.monogram();
    if (!mono) return '—';
    if (mono.stitchCount) return mono.stitchCount.toLocaleString();
    const cat = this.category();
    if (cat && cat.stitchCount) return cat.stitchCount.toLocaleString();
    return '—';
  }

  get resolvedColorCount(): string {
    const mono = this.monogram();
    if (!mono) return '—';
    if (mono.colorCount) return mono.colorCount.toString();
    const cat = this.category();
    if (cat && cat.colorCount) return cat.colorCount.toString();
    return '—';
  }

  get resolvedDimensions(): { key: string, value: string }[] {
    const mono = this.monogram();
    if (!mono) return [{ key: 'general', value: '—' }];
    
    let monoDims: Record<string, string> = {};
    if (typeof mono.dimensions === 'string') {
      try {
        monoDims = JSON.parse(mono.dimensions);
      } catch {
        monoDims = { 'general': mono.dimensions };
      }
    } else if (mono.dimensions) {
      monoDims = mono.dimensions;
    }

    const cat = this.category();
    let defaultDims: Record<string, string> = {};
    if (cat) {
      if (typeof cat.defaultDimensions === 'string') {
        try { defaultDims = JSON.parse(cat.defaultDimensions); } catch {}
      } else if (cat.defaultDimensions) {
        defaultDims = cat.defaultDimensions;
      }
    }
    
    const keys = new Set([...Object.keys(monoDims), ...Object.keys(defaultDims)]);
    if (cat && cat.dimensionKeys) {
      cat.dimensionKeys.forEach(k => keys.add(k));
    }
    
    if (keys.size === 0) {
      return [{ key: 'general', value: '—' }];
    }

    const result: { key: string, value: string }[] = [];
    keys.forEach(key => {
      let val = monoDims[key];
      if (!val) val = defaultDims[key];
      if (!val && key === 'general') val = '—';
      if (!val) val = '—';
      if (val) {
        result.push({ key, value: val });
      }
    });

    return result.length > 0 ? result : [{ key: 'general', value: '—' }];
  }

  private sub: Subscription | null = null;
  private monogramId: string = '';

  ngOnInit(): void {
    this.monogramId = this.route.snapshot.paramMap.get('id') || '';
    if (!this.monogramId) {
      this.isLoading.set(false);
      return;
    }

    // Record detail page view impression
    void this.monogramService.incrementViews(this.monogramId);

    // Subscribe to both auth status, monogram details, and categories
    this.sub = combineLatest([
      this.authService.getCurrentUser(),
      this.monogramService.getMonogram(this.monogramId),
      this.categoryService.getCategories()
    ]).subscribe({
      next: ([user, mono, categories]) => {
        this.currentUser.set(user);
        this.monogram.set(mono);
        const catMatch = mono ? categories.find(c => c.name?.toLowerCase().trim() === mono.category?.toLowerCase().trim()) || null : null;
        this.category.set(catMatch);
        this.isLoading.set(false);

        // If logged in and monogram is found, subscribe to purchases
        if (user && mono) {
          this.subscribeToPurchase(user.uid, mono.id);
        } else {
          this.purchase.set(null);
        }
      },
      error: (err) => {
        console.error('Failed to resolve monogram/user combination:', err);
        this.isLoading.set(false);
      }
    });
  }

  private purchaseSub: Subscription | null = null;
  private subscribeToPurchase(userId: string, monogramId: string): void {
    if (this.purchaseSub) {
      this.purchaseSub.unsubscribe();
    }

    this.purchaseSub = this.purchaseService.getPurchasesForUser(userId).subscribe({
      next: (list) => {
        const found = list.find(p => p.monogramId === monogramId);
        this.purchase.set(found || null);
      },
      error: (err) => {
        console.error('Failed to subscribe to purchases:', err);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.sub) this.sub.unsubscribe();
    if (this.purchaseSub) this.purchaseSub.unsubscribe();
  }

  getWhatsAppLink(customPurchase?: Purchase): string {
    const mono = this.monogram();
    const user = this.currentUser();
    if (!mono || !user) return '#';

    const p = customPurchase || this.purchase();
    const orderRef = p?.orderId ? `Order ID: *${p.orderId}*` : `Design ID: *${mono.id}*`;

    const phone = (environment.whatsappPhone || '2348000000000').replace(/\D/g, ''); 
    const symbol = environment.currencySymbol || '$';
    const text = encodeURIComponent(
      `Hi! I am interested in purchasing the monogram *${mono.name}* (${orderRef}) for *${symbol}${mono.price.toFixed(2)}*.\n` +
      `My registered email is: *${user.email}*.\n` +
      `Please send payment instructions and details to approve my download.`
    );
    
    return `https://wa.me/${phone}?text=${text}`;
  }

  async buyViaWhatsApp(): Promise<void> {
    const mono = this.monogram();
    if (!mono) return;

    this.isActionLoading.set(true);
    try {
      // 1. Instantly register the purchase in database (pending state)
      const newPurchase = await this.purchaseService.requestPurchase(mono);
      
      // 2. Direct browser to WhatsApp text thread
      const url = this.getWhatsAppLink(newPurchase);
      window.open(url, '_blank');
    } catch (err: any) {
      console.error(err);
      alert('Order registration failed: ' + err.message);
    } finally {
      this.isActionLoading.set(false);
    }
  }

  async downloadOriginalFile(): Promise<void> {
    const mono = this.monogram();
    if (!mono) return;

    this.isActionLoading.set(true);
    try {
      await this.monogramService.downloadOriginalFile(mono);
    } catch (err: any) {
      console.error(err);
      alert('Download execution failed: ' + err.message);
    } finally {
      this.isActionLoading.set(false);
    }
  }

  goToLogin(): void {
    // Navigate to login page
    this.router.navigate(['/login']);
  }
}
