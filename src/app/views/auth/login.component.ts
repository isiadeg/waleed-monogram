import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { AuthBaseService } from '../../services/auth.base.service';
import { LucideAngularModule } from 'lucide-angular';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    LucideAngularModule
  ],
  template: `
    <div class="auth-container">
      <mat-card class="auth-card glass-panel hover-lift">
        <mat-card-header class="auth-header">
          <div class="header-logo">
            <lucide-icon name="sparkles" class="logo-icon"></lucide-icon>
          </div>
          <mat-card-title class="auth-title gradient-text">Sign In</mat-card-title>
          <mat-card-subtitle class="auth-subtitle text-muted">Access your purchased monograms and manage orders</mat-card-subtitle>
        </mat-card-header>

        <mat-card-content class="auth-content">
          <form #loginForm="ngForm" (ngSubmit)="onSubmit(loginForm.value)" class="auth-form">
            <div *ngIf="errorMessage()" class="error-banner">
              {{ errorMessage() }}
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Email Address</mat-label>
              <input 
                matInput 
                type="email" 
                name="email" 
                ngModel 
                #emailInput="ngModel"
                required 
                email 
                placeholder="you@example.com">
              <mat-error *ngIf="emailInput.invalid && emailInput.touched">
                Please enter a valid email address
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Password</mat-label>
              <input 
                matInput 
                type="password" 
                name="password" 
                ngModel 
                #passwordInput="ngModel"
                required 
                placeholder="Enter your password">
              <mat-error *ngIf="passwordInput.invalid && passwordInput.touched">
                Password is required
              </mat-error>
            </mat-form-field>

            <button 
              mat-flat-button 
              color="primary" 
              type="submit" 
              [disabled]="loginForm.invalid || isLoading()" 
              class="submit-btn full-width">
              {{ isLoading() ? 'Signing In...' : 'Sign In' }}
            </button>
          </form>
        </mat-card-content>

        <mat-card-actions class="auth-actions">
          <p class="auth-footer text-muted">
            Don't have an account? 
            <a routerLink="/register" class="auth-link">Create one here</a>
          </p>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styleUrl: './auth.component.scss'
})
export class LoginComponent {
  private readonly authService = inject(AuthBaseService) as any;
  private readonly router = inject(Router);

  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  async onSubmit(formValue: any): Promise<void> {
    const { email, password } = formValue;
    this.isLoading.set(true);
    this.errorMessage.set(null);

    try {
      await this.authService.login(email, password);
      this.router.navigate(['/']);
    } catch (error: any) {
      console.error(error);
      this.errorMessage.set(error.message || 'Failed to login. Please try again.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
