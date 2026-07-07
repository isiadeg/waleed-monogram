import { ApplicationConfig, provideBrowserGlobalErrorListeners, Injector, importProvidersFrom } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { 
  LucideAngularModule, 
  Sparkles, 
  Sun, 
  Moon, 
  User, 
  LogOut, 
  LogIn,
  ShoppingBag, 
  Shield, 
  FileText, 
  Plus, 
  Trash2, 
  CheckCircle, 
  Clock, 
  Search, 
  Eye, 
  ArrowLeft, 
  MessageSquare, 
  AlertTriangle,
  Edit2,
  X,
  Download,
  Menu,
  // New Homepage Icons
  ChevronRight,
  Check,
  Shirt,
  Gift,
  Briefcase,
  Award,
  ArrowRight,
  MousePointer,
  DownloadCloud,
  Cpu,
  Scissors,
  Gem,
  TrendingUp,
  Feather,
  Zap,
  FolderArchive,
  Crown,
  ChevronsLeftRight,
  Mail,
  Send
} from 'lucide-angular';

// Abstract base services
import { AuthBaseService } from './services/auth.base.service';
import { MonogramBaseService } from './services/monogram.base.service';
import { PurchaseBaseService } from './services/purchase.base.service';

// Firebase implementations
import { FirebaseAuthService } from './services/firebase-auth.service';
import { FirebaseMonogramService } from './services/firebase-monogram.service';
import { FirebasePurchaseService } from './services/firebase-purchase.service';

// Supabase implementations
import { SupabaseAuthService } from './services/supabase-auth.service';
import { SupabaseMonogramService } from './services/supabase-monogram.service';
import { SupabasePurchaseService } from './services/supabase-purchase.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withInMemoryScrolling({
      anchorScrolling: 'enabled',
      scrollPositionRestoration: 'enabled'
    })),
    provideAnimations(),
    provideClientHydration(withEventReplay()),
    importProvidersFrom(LucideAngularModule.pick({ 
      Sparkles, 
      Sun, 
      Moon, 
      User, 
      LogOut, 
      LogIn,
      ShoppingBag, 
      Shield, 
      FileText, 
      Plus, 
      Trash2, 
      CheckCircle, 
      Clock, 
      Search, 
      Eye, 
      ArrowLeft, 
      MessageSquare, 
      AlertTriangle,
      Edit2,
      X,
      Download,
      Menu,
      ChevronRight,
      Check,
      Shirt,
      Gift,
      Briefcase,
      Award,
      ArrowRight,
      MousePointer,
      DownloadCloud,
      Cpu,
      Scissors,
      Gem,
      TrendingUp,
      Feather,
      Zap,
      FolderArchive,
      Crown,
      ChevronsLeftRight,
      Mail,
      Send
    })),
    
    // Dynamic DI Providers
    {
      provide: AuthBaseService,
      useFactory: (injector: Injector) => {
        return environment.backend === 'supabase'
          ? injector.get(SupabaseAuthService)
          : injector.get(FirebaseAuthService);
      },
      deps: [Injector]
    },
    {
      provide: MonogramBaseService,
      useFactory: (injector: Injector) => {
        return environment.backend === 'supabase'
          ? injector.get(SupabaseMonogramService)
          : injector.get(FirebaseMonogramService);
      },
      deps: [Injector]
    },
    {
      provide: PurchaseBaseService,
      useFactory: (injector: Injector) => {
        return environment.backend === 'supabase'
          ? injector.get(SupabasePurchaseService)
          : injector.get(FirebasePurchaseService);
      },
      deps: [Injector]
    }
  ]
};
