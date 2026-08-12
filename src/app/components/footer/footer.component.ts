import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CategoryBaseService } from '../../services/category.base.service';
import { SupabaseNewsletterService } from '../../services/supabase-newsletter.service';
import { environment } from '../../../environments/environment';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, LucideAngularModule],
  template: `
    <footer class="app-footer">
      <div class="footer-grid">
        
        <!-- Column 1: Brand & Newsletter -->
        <div class="footer-col brand-col">
          <div class="logo-container" routerLink="/">
            <lucide-icon name="sparkles" class="logo-icon"></lucide-icon>
            <span class="logo-text gradient-text">Monogram Store</span>
          </div>
          <p class="brand-desc">Premium Embroidery Designs. Ready-to-Stitch Files for Professionals.</p>
          
          <div class="newsletter-box">
            <h4>Subscribe for Updates</h4>
            <form (ngSubmit)="subscribe()" class="newsletter-form">
              <input type="email" [(ngModel)]="email" name="email" placeholder="Email Address" required />
              <button type="submit" [disabled]="isSubmitting()">Subscribe</button>
            </form>
            <p class="newsletter-msg" [class.success]="isSuccess()" *ngIf="message()">{{ message() }}</p>
          </div>
        </div>

        <!-- Column 2: Categories -->
        <div class="footer-col links-col">
          <h3>Services & Categories</h3>
          <ul>
            <li><a routerLink="/custom-design" class="highlight-link">Request Custom Design</a></li>
            <li><a routerLink="/physical-embroidery" class="highlight-link">Physical Embroidery</a></li>
            <li><a routerLink="/shop">All Designs</a></li>
            <li *ngFor="let cat of categories()"><a routerLink="/shop" [queryParams]="{category: cat.slug}">{{ cat.title }}</a></li>
          </ul>
        </div>

        <!-- Column 3: Legal & Assurances -->
        <div class="footer-col links-col">
          <h3>Support & Legal</h3>
          <ul>
            <li><a routerLink="/privacy">Privacy Policy</a></li>
            <li><a routerLink="/terms">Terms of Service</a></li>
            <li><a routerLink="/refunds">Refund Policy</a></li>
            <li><a routerLink="/licensing">Licensing & Usage Terms</a></li>
          </ul>
        </div>

        <!-- Column 4: Contact & Socials -->
        <div class="footer-col contact-col">
          <h3>Contact Us</h3>
          <div class="contact-methods">
            <a [href]="'tel:' + environment.whatsappPhone" class="contact-link">
              <lucide-icon name="phone" [size]="18" class="icon-small"></lucide-icon>
              <span>Call Us</span>
            </a>
            <a [href]="'https://wa.me/' + cleanPhone(environment.whatsappPhone)" target="_blank" class="contact-link whatsapp">
              <lucide-icon name="message-circle" [size]="18" class="icon-small"></lucide-icon>
              <span>WhatsApp Chat</span>
            </a>
          </div>

          <div class="social-links" *ngIf="environment.socials">
            <a *ngIf="environment.socials.instagram" [href]="environment.socials.instagram" target="_blank"><lucide-icon name="instagram"></lucide-icon></a>
            <a *ngIf="environment.socials.facebook" [href]="environment.socials.facebook" target="_blank"><lucide-icon name="facebook"></lucide-icon></a>
            <a *ngIf="environment.socials.pinterest" [href]="environment.socials.pinterest" target="_blank"><lucide-icon name="image"></lucide-icon></a>
          </div>
        </div>

      </div>
      
      <div class="footer-bottom">
        <p>&copy; {{ currentYear }} Monogram Store. All designs copy protected.</p>
      </div>
    </footer>
  `,
  styleUrl: './footer.component.scss'
})
export class FooterComponent implements OnInit {
  private categoryService = inject(CategoryBaseService);
  private newsletterService = inject(SupabaseNewsletterService);
  
  environment = environment;
  categories = signal<any[]>([]);
  currentYear = new Date().getFullYear();
  
  email = '';
  isSubmitting = signal(false);
  message = signal('');
  isSuccess = signal(false);

  ngOnInit() {
    this.categoryService.getCategories().subscribe({
      next: (cats) => {
        const mapped = cats.slice(0, 4).map(c => ({
          title: c.name,
          slug: c.name.toLowerCase()
        }));
        this.categories.set(mapped);
      },
      error: (err) => console.error('Failed to load categories for footer', err)
    });
  }
  
  cleanPhone(phone: string) {
    return phone ? phone.replace(/[^0-9]/g, '') : '';
  }

  subscribe() {
    if (!this.email) return;
    this.isSubmitting.set(true);
    this.message.set('');
    
    this.newsletterService.subscribe(this.email).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        this.isSuccess.set(res.success);
        this.message.set(res.message);
        if (res.success) this.email = '';
      },
      error: () => {
        this.isSubmitting.set(false);
        this.isSuccess.set(false);
        this.message.set('An error occurred.');
      }
    });
  }
}
