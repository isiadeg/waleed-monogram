import { Injectable, signal, effect, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly THEME_KEY = 'theme-preference';
  isDarkMode = signal<boolean>(false);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    if (isPlatformBrowser(this.platformId)) {
      this.initializeTheme();
      
      // Automatically apply theme changes using Angular Signal effect
      effect(() => {
        const dark = this.isDarkMode();
        const root = document.documentElement;
        
        if (dark) {
          root.classList.add('dark-theme');
          root.classList.remove('light-theme');
        } else {
          root.classList.add('light-theme');
          root.classList.remove('dark-theme');
        }
      });
    }
  }

  toggleTheme(): void {
    if (isPlatformBrowser(this.platformId)) {
      const newMode = !this.isDarkMode();
      this.isDarkMode.set(newMode);
      localStorage.setItem(this.THEME_KEY, newMode ? 'dark' : 'light');
    }
  }

  private initializeTheme(): void {
    const storedTheme = localStorage.getItem(this.THEME_KEY);
    
    if (storedTheme) {
      this.isDarkMode.set(storedTheme === 'dark');
    } else {
      // Fallback to system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.isDarkMode.set(prefersDark);
    }
  }
}
