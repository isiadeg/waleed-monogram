import { Routes } from '@angular/router';
import { CatalogComponent } from './views/catalog/catalog.component';
import { MonogramDetailComponent } from './views/monogram-detail/monogram-detail.component';
import { HomeComponent } from './views/home/home';
import { AboutComponent } from './views/about/about.component';
import { LoginComponent } from './views/auth/login.component';
import { RegisterComponent } from './views/auth/register.component';
import { MyPurchasesComponent } from './views/my-purchases/my-purchases.component';
import { AdminDashboardComponent } from './views/admin/admin-dashboard.component';
import { PhysicalEmbroideryComponent } from './views/physical-embroidery/physical-embroidery.component';
import { CustomDesignComponent } from './views/custom-design/custom-design.component';
import { authGuard, adminGuard } from './guards/auth.guard';

import { PrivacyPolicyComponent } from './views/legal/privacy-policy.component';
import { TermsOfServiceComponent } from './views/legal/terms-of-service.component';
import { RefundPolicyComponent } from './views/legal/refund-policy.component';
import { LicensingComponent } from './views/legal/licensing.component';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'about', component: AboutComponent },
  { path: 'shop', component: CatalogComponent },
  { path: 'monogram/:id', component: MonogramDetailComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'my-purchases', component: MyPurchasesComponent, canActivate: [authGuard] },
  { path: 'admin', component: AdminDashboardComponent, canActivate: [adminGuard] },
  { path: 'physical-embroidery', component: PhysicalEmbroideryComponent },
  { path: 'custom-design', component: CustomDesignComponent },
  
  { path: 'privacy', component: PrivacyPolicyComponent },
  { path: 'terms', component: TermsOfServiceComponent },
  { path: 'refunds', component: RefundPolicyComponent },
  { path: 'licensing', component: LicensingComponent },
  
  { path: '**', redirectTo: '' }
];
