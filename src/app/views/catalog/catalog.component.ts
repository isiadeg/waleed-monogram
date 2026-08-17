import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { AuthBaseService } from '../../services/auth.base.service';
import { CategoryBaseService } from '../../services/category.base.service';
import { Monogram, AppCategory } from '../../models/types';
import { PricePipe } from '../../pipes/price.pipe';
// import { MatIconModule } from '@angular/material/icon';
import { 
  LucideAngularModule, 
  Search, 
  Sparkles, 
  Eye, 
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  X,
  FolderArchive,
  Hash
} from 'lucide-angular';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    RouterLink,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    LucideAngularModule,
    PricePipe
  ],
  template: `
    <div class="catalog-container">
      <!-- Premium Hero Section -->
      <section class="hero-section glass-panel">
        <div class="hero-content">
          <div class="hero-badge">
            <lucide-icon name="sparkles" class="badge-icon"></lucide-icon>
            <span>Premium Embroidery Marketplace</span>
          </div>
          <h1 class="hero-title">
            Elegant <span class="gradient-text font-accent">Monograms</span><br>
            Crafted for Distinction
          </h1>
          <p class="hero-subtitle">
            Browse our curated collection of luxury machine embroidery files. Fully optimized stitch maps in DST, PES, and EXP formats. Download instantly after admin verification.
          </p>
          <div class="hero-features">
            <span class="feature-item"><span class="bullet">✦</span> Gold Gradient Previews</span>
            <span class="feature-item"><span class="bullet">✦</span> High Density Satin Stitching</span>
            <span class="feature-item"><span class="bullet">✦</span> Hand-Tested Run Maps</span>
          </div>
        </div>
      </section>

      <!-- Search and Filter Panel -->
      <div class="control-panel glass-panel">
        <div class="search-wrapper">
          <div class="search-box">
            <lucide-icon name="search" class="search-icon"></lucide-icon>
            <input 
              type="text" 
              placeholder="Search monograms by name, letters, description..." 
              [ngModel]="searchQuery()" 
              (ngModelChange)="onSearchChange($event)"
              class="search-input">
          </div>
        </div>

        <div class="filters-wrapper">
          <div class="category-chips">
            <button 
              *ngFor="let cat of categories()" 
              type="button" 
              class="category-chip" 
              [class.active]="selectedCategory() === cat"
              (click)="onCategoryChange(cat)">
              {{ cat }}
            </button>
          </div>
        </div>

        <div class="filters-wrapper" *ngIf="availableTags().length > 0" style="margin-top: 12px; border-top: 1px solid var(--border-color); padding-top: 12px;">
          <div class="category-chips">
            <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted); margin-right: 12px; align-self: center; text-transform: uppercase;">Tags:</span>
            <button 
              *ngFor="let tag of availableTags()" 
              type="button" 
              class="category-chip tag-chip" 
              [class.active]="selectedTags().includes(tag)"
              (click)="toggleTag(tag)">
              <span class="chip-text">{{ tag }}</span>
            </button>
          </div>
        </div>

        <!-- Active Filters Display -->
        <div class="active-filters-panel" *ngIf="searchQuery() || selectedCategory() !== 'All' || selectedTags().length > 0">
          <span class="active-label">Active Filters:</span>
          
          <span class="active-chip search-chip" *ngIf="searchQuery()">
            "{{ searchQuery() }}"
            <button class="clear-btn" (click)="onSearchChange('')"><lucide-icon name="x"
            style="width:14px; height:14px;"
            ></lucide-icon></button>
          </span>
          
          <span class="active-chip cat-chip" *ngIf="selectedCategory() !== 'All'">
            {{ selectedCategory() }}
            <button class="clear-btn" (click)="onCategoryChange('All')"><lucide-icon name="x"
             style="width:14px; height:14px;"
            ></lucide-icon></button>
          </span>
          
          <span class="active-chip tag-chip" *ngFor="let tag of selectedTags()">
            {{ tag }}
            <button class="clear-btn" (click)="toggleTag(tag)"><lucide-icon name="x"  style="width:14px; height:14px;"></lucide-icon></button>
          </span>
          
          <button class="clear-all-btn" (click)="clearAllFilters()" *ngIf="(searchQuery() ? 1 : 0) + (selectedCategory() !== 'All' ? 1 : 0) + selectedTags().length > 1">
            Clear All
          </button>
        </div>
      </div>

      <!-- Catalog Grid -->
      <div class="catalog-grid" *ngIf="paginatedMonograms().length > 0; else emptyState">
        <mat-card 
          *ngFor="let monogram of paginatedMonograms()" 
          class="monogram-card glass-panel hover-lift"
          (click)="viewDetails(monogram.id)">
          
          <!-- Image Wrapper with Glass Overlay -->
          <div class="card-image-container">
            <img [src]="monogram.thumbnailUrl" [alt]="monogram.name" class="card-image" loading="lazy">
            <div class="card-image-overlay">
              <span class="category-tag">{{ monogram.category }}</span>
              <span class="price-tag">{{ monogram.price | appPrice }}</span>
            </div>
            <div class="watermark-overlay-hint">
              <span>WATERMARKED PREVIEW</span>
            </div>
          </div>

          <mat-card-content class="card-content">
            <h3 class="monogram-title">{{ monogram.name }}</h3>
            <p class="monogram-description">{{ getShortDescription(monogram.description) }}</p>
          </mat-card-content>

          <mat-card-actions class="card-actions" (click)="$event.stopPropagation()">
            <a 
              mat-icon-button 
              color="primary" 
              [routerLink]="['/monogram', monogram.id]" 
              class="view-btn view-btn-space-between">
              <span>View Details</span>
              <!-- <mat-icon>home</mat-icon> -->

              <lucide-icon name="chevron-right" class="btn-icon"></lucide-icon>
            </a>
          </mat-card-actions>
        </mat-card>
      </div>

      <!-- Premium Pagination Controls -->
      <div class="pagination-panel glass-panel" *ngIf="totalPages() > 1">
        <button 
          mat-stroked-button 
          [disabled]="currentPage() === 1" 
          (click)="prevPage()"
          class="nav-page-btn">
          <lucide-icon name="arrow-left" class="btn-icon"></lucide-icon>
          <span>Prev</span>
        </button>
        
        <div class="page-numbers">
          <button 
            *ngFor="let page of getPageNumbersArray()" 
            type="button" 
            class="page-number-btn"
            [class.active]="currentPage() === page"
            [class.dots]="page === -1"
            [disabled]="page === -1"
            (click)="setPage(page)">
            {{ page === -1 ? '...' : page }}
          </button>
        </div>

        <button 
          mat-stroked-button 
          [disabled]="currentPage() === totalPages()" 
          (click)="nextPage()"
          class="nav-page-btn">
          <span>Next</span>
          <lucide-icon name="arrow-right" class="btn-icon"></lucide-icon>
        </button>
      </div>

      <!-- Empty State -->
      <ng-template #emptyState>
        <div class="empty-state-panel glass-panel">
          <div class="empty-icon-wrapper">
            <lucide-icon name="search" class="empty-icon"></lucide-icon>
          </div>
          <h3>No Monograms Found</h3>
          <p class="text-muted">We couldn't find any monograms matching your search criteria. Try modifying your search or choosing another category.</p>
          <button mat-stroked-button (click)="resetFilters()" class="reset-btn">
            Clear Filters
          </button>
        </div>
      </ng-template>
    </div>
  `,
  styleUrl: './catalog.component.scss'
})
export class CatalogComponent implements OnInit {
  private readonly monogramService = inject(MonogramBaseService);
  private readonly authService = inject(AuthBaseService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly categoryService = inject(CategoryBaseService);

  readonly allMonograms = signal<Monogram[]>([]);
  readonly dbCategories = signal<AppCategory[]>([]);
  readonly searchQuery = signal<string>('');
  readonly selectedCategory = signal<string>('All');

  // Pagination Signals
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(8);

  readonly selectedTags = signal<string[]>([]);

  readonly availableTags = computed(() => {
    const set = new Set<string>();
    this.allMonograms().forEach(m => {
      if (m.tags && Array.isArray(m.tags)) {
        m.tags.forEach(t => set.add(t));
      }
    });
    return Array.from(set).sort();
  });

  readonly categories = computed(() => ['All', ...this.dbCategories().map(c => c.name)]);

  readonly filteredMonograms = computed(() => {
    const list = this.allMonograms();
    const query = this.searchQuery().toLowerCase().trim();
    const category = this.selectedCategory();
    const tags = this.selectedTags();

    const filtered = list.filter(m => {
      const lowerCat = category.toLowerCase();
      const matchesCategory = category === 'All' || m.category?.toLowerCase() === lowerCat;
      const matchesSearch = !query || 
        m.name.toLowerCase().includes(query) || 
        m.description.toLowerCase().includes(query) ||
        m.category.toLowerCase().includes(query) ||
        (m.tags && m.tags.some(t => t.toLowerCase().includes(query)));
      
      const matchesTags = tags.length === 0 || tags.every(tag => m.tags?.includes(tag));
        
      return matchesCategory && matchesSearch && matchesTags;
    });

    // Randomize the order (Fisher-Yates shuffle)
    for (let i = filtered.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [filtered[i], filtered[j]] = [filtered[j], filtered[i]];
    }

    return filtered;
  });

  // Paginated Subset
  readonly paginatedMonograms = computed(() => {
    const list = this.filteredMonograms();
    const start = (this.currentPage() - 1) * this.pageSize();
    return list.slice(start, start + this.pageSize());
  });

  // Total Pages
  readonly totalPages = computed(() => {
    const count = this.filteredMonograms().length;
    return Math.ceil(count / this.pageSize()) || 1;
  });

  ngOnInit(): void {


    this.monogramService.getMonograms().subscribe({
      next: (list) => {
        this.allMonograms.set(list);
      },
      error: (err) => {
        console.error('Failed to load monograms in catalog:', err);
      }
    });

    this.categoryService.getCategories().subscribe({
      next: (list) => {
        this.dbCategories.set(list);
        
        // Re-check category query param after load
        this.route.queryParamMap.subscribe(params => {
          const categoryParam = params.get('category');
          if (categoryParam) {
            const matchedCategory = this.categories().find(
              c => c.toLowerCase() === categoryParam.toLowerCase()
            );
            if (matchedCategory) {
              this.selectedCategory.set(matchedCategory);
              this.currentPage.set(1);
            }
          }
        });
      },
      error: (err) => console.error('Failed to load categories in catalog', err)
    });
  }

  onSearchChange(query: string): void {
    this.searchQuery.set(query);
    this.currentPage.set(1);
  }

  onCategoryChange(cat: string): void {
    this.selectedCategory.set(cat);
    this.currentPage.set(1);
  }

  toggleTag(tag: string): void {
    this.selectedTags.update(tags => {
      if (tags.includes(tag)) {
        return tags.filter(t => t !== tag);
      }
      return [...tags, tag];
    });
    this.currentPage.set(1);
  }

  clearAllFilters(): void {
    this.searchQuery.set('');
    this.selectedCategory.set('All');
    this.selectedTags.set([]);
    this.currentPage.set(1);
  }

  getShortDescription(desc: string): string {
    if (desc.length > 95) {
      return desc.substring(0, 92) + '...';
    }
    return desc;
  }

  viewDetails(id: string): void {
    this.router.navigate(['/monogram', id]);
  }

  resetFilters(): void {
    this.searchQuery.set('');
    this.selectedCategory.set('All');
    this.currentPage.set(1);
  }

  // Pagination navigation helpers
  prevPage(): void {
    if (this.currentPage() > 1) {
      this.currentPage.set(this.currentPage() - 1);
    }
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages()) {
      this.currentPage.set(this.currentPage() + 1);
    }
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  // Array generator for paging dots UI
  getPageNumbersArray(): number[] {
    const current = this.currentPage();
    const total = this.totalPages();
    
    if (total <= 5) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    
    const pages: number[] = [];
    pages.push(1);
    
    if (current > 3) {
      pages.push(-1); // dots
    }
    
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    if (current < total - 2) {
      pages.push(-1); // dots
    }
    
    pages.push(total);
    return pages;
  }
}
