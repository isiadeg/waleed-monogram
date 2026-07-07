import { Routes } from '@angular/router';
import { CatalogComponent } from './views/catalog/catalog.component';
import { MonogramDetailComponent } from './views/monogram-detail/monogram-detail.component';
import { HomeComponent } from './views/home/home';
import { AboutComponent } from './views/about/about.component';
import { LoginComponent } from './views/auth/login.component';
import { RegisterComponent } from './views/auth/register.component';
import { MyPurchasesComponent } from './views/my-purchases/my-purchases.component';
import { AdminDashboardComponent } from './views/admin/admin-dashboard.component';
// import { BlogAdmin } from './blog-admin/blog-admin';
import { authGuard, adminGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'about', component: AboutComponent },
  { path: 'shop', component: CatalogComponent },
  { path: 'monogram/:id', component: MonogramDetailComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'my-purchases', component: MyPurchasesComponent, canActivate: [authGuard] },
  { path: 'admin', component: AdminDashboardComponent, canActivate: [adminGuard] },
  // { path: 'admin/blog', component: BlogAdmin, canActivate: [adminGuard] },
  { path: '**', redirectTo: '' }
];
