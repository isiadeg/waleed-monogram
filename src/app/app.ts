import { Component, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser, CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatMenuModule } from '@angular/material/menu';
import { ThemeService } from './services/theme.service';
import { AuthBaseService } from './services/auth.base.service';
import { 
  LucideAngularModule, 
  Moon, 
  Sun, 
  ShoppingBag, 
  User, 
  LogOut, 
  Sparkles 
} from 'lucide-angular';
import { FooterComponent } from './components/footer/footer.component';

@Component({
  selector: 'app-root',
  imports: [
    CommonModule, 
    RouterOutlet, 
    RouterLink, 
    RouterLinkActive,
    MatButtonModule,
    MatToolbarModule,
    MatMenuModule,
    LucideAngularModule,
    FooterComponent
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly themeService = inject(ThemeService);
  private readonly authService = inject(AuthBaseService);
  private readonly platformId = inject(PLATFORM_ID);

  readonly isDarkMode = this.themeService.isDarkMode;
  readonly currentUser$ = this.authService.getCurrentUser();
  readonly isAdmin$ = this.authService.isAdmin();

  readonly isMobileMenuOpen = signal<boolean>(false);

  toggleMobileMenu(): void {
    this.isMobileMenuOpen.update(open => !open);
  }

  closeMobileMenu(): void {
    this.isMobileMenuOpen.set(false);
  }

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      // Check for Supabase auth errors or access tokens in URL fragment
      if (window.location.hash) {
        const hashStr = window.location.hash.substring(1);
        const hashParams = new URLSearchParams(hashStr);
        
        // Handle errors like expired links
        if (hashParams.has('error')) {
          const errorDesc = hashParams.get('error_description');
          if (errorDesc) {
            const cleanError = errorDesc.replace(/\+/g, ' ');
            setTimeout(() => {
              alert('Authentication Error: ' + cleanError);
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }, 500);
          }
        } 
        // Handle successful access token (clean up URL)
        else if (hashParams.has('access_token')) {
          // Give Supabase a moment to process the token before cleaning the URL
          setTimeout(() => {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }, 500);
        }
      }
    }
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  logout(): void {
    this.authService.logout();
  }
}
