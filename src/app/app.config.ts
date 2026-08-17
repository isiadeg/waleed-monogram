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
  ChevronLeft,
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
  Send,
  Star,
  FileType2,
  ShoppingCart,
  Headphones,
  Phone,
  MessageCircle,
  Loader2
} from 'lucide-angular';

// Abstract base services
import { AuthBaseService } from './services/auth.base.service';
import { MonogramBaseService } from './services/monogram.base.service';
import { PurchaseBaseService } from './services/purchase.base.service';
import { CategoryBaseService } from './services/category.base.service';

// Firebase implementations
import { FirebaseAuthService } from './services/firebase-auth.service';
import { FirebaseMonogramService } from './services/firebase-monogram.service';
import { FirebasePurchaseService } from './services/firebase-purchase.service';
import { FirebaseCategoryService } from './services/firebase-category.service';
import { SupabaseCategoryService } from './services/supabase-category.service';
import { ServiceRequestBaseService } from './services/service-request.base.service';
import { SupabaseServiceRequestService } from './services/supabase-service-request.service';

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
      ChevronLeft,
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
      Send,
      Star,
      FileType2,
      ShoppingCart,
      Headphones,
      Phone,
      MessageCircle,
      Loader2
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
    },
    {
      provide: CategoryBaseService,
      useFactory: (injector: Injector) => {
        return environment.backend === 'supabase'
          ? injector.get(SupabaseCategoryService)
          : injector.get(FirebaseCategoryService);
      },
      deps: [Injector]
    },
    {
      provide: ServiceRequestBaseService,
      useFactory: (injector: Injector) => {
        // Fallback to supabase since we didn't mock firebase service requests
        return injector.get(SupabaseServiceRequestService);
      },
      deps: [Injector]
    }
  ]
};
