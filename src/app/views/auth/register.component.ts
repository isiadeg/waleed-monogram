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
  selector: 'app-register',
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
            <lucide-icon [name]="isSuccess() ? 'mail' : 'sparkles'" class="logo-icon"></lucide-icon>
          </div>
          <mat-card-title class="auth-title gradient-text">
            {{ isSuccess() ? 'Check your email' : 'Create Account' }}
          </mat-card-title>
          <mat-card-subtitle class="auth-subtitle text-muted">
            {{ isSuccess() ? 'We sent a verification link to your inbox.' : 'Join the monogram marketplace and browse our catalog' }}
          </mat-card-subtitle>
        </mat-card-header>

        <mat-card-content class="auth-content">
          <!-- Success State -->
          <div *ngIf="isSuccess()" class="success-state text-center" style="padding: 2rem 0;">
            <p style="margin-bottom: 1.5rem; color: var(--text-color);">
              Please click the link in the email we just sent you to activate your account. You will be able to log in once your email is verified.
            </p>
            <button mat-flat-button color="primary" routerLink="/login" class="full-width">
              Go to Login
            </button>
          </div>

          <!-- Needs Verification State -->
          <div *ngIf="needsVerification()" class="success-state text-center" style="padding: 2rem 0;">
            <p style="margin-bottom: 1.5rem; color: var(--text-color);">
              An account with this email already exists but hasn't been verified yet. Check your inbox, or click below to resend the link.
            </p>
            <button mat-flat-button color="primary" (click)="resendEmail()" [disabled]="isLoading()" class="full-width" style="margin-bottom: 1rem;">
              {{ isLoading() ? 'Sending...' : 'Resend Verification Email' }}
            </button>
            <button mat-stroked-button routerLink="/login" class="full-width">
              Go to Login
            </button>
          </div>

          <!-- Registration Form -->
          <form *ngIf="!isSuccess() && !needsVerification()" #registerForm="ngForm" (ngSubmit)="onSubmit(registerForm.value)" class="auth-form">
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
                minlength="6"
                placeholder="Minimum 6 characters">
              <mat-error *ngIf="passwordInput.invalid && passwordInput.touched">
                Password must be at least 6 characters
              </mat-error>
            </mat-form-field>

            <button 
              mat-flat-button 
              color="primary" 
              type="submit" 
              [disabled]="registerForm.invalid || isLoading()" 
              class="submit-btn full-width">
              {{ isLoading() ? 'Creating Account...' : 'Sign Up' }}
            </button>
          </form>
        </mat-card-content>

        <mat-card-actions *ngIf="!isSuccess() && !needsVerification()" class="auth-actions">
          <p class="auth-footer text-muted">
            Already have an account? 
            <a routerLink="/login" class="auth-link">Sign in here</a>
          </p>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styleUrl: './auth.component.scss'
})
export class RegisterComponent {
  private readonly authService = inject(AuthBaseService) as any;
  private readonly router = inject(Router);

  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly isSuccess = signal<boolean>(false);
  readonly needsVerification = signal<boolean>(false);
  readonly registeredEmail = signal<string>('');

  async onSubmit(formValue: any): Promise<void> {
    const { email, password } = formValue;
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.registeredEmail.set(email);

    try {
      await this.authService.signUp(email, password);
      // Show the email verification success screen instead of navigating away
      this.isSuccess.set(true);
    } catch (error: any) {
      console.error(error);
      if (error.message === 'EmailAlreadyRegisteredError') {
        this.needsVerification.set(true);
      } else {
        this.errorMessage.set(error.message || 'Failed to create account. Please try again.');
      }
    } finally {
      this.isLoading.set(false);
    }
  }

  async resendEmail(): Promise<void> {
    this.isLoading.set(true);
    try {
      // Accessing supabase auth service specific method
      if (typeof this.authService.resendVerificationEmail === 'function') {
        await this.authService.resendVerificationEmail(this.registeredEmail());
        this.needsVerification.set(false);
        this.isSuccess.set(true);
        alert('A new verification email has been sent to your inbox!');
      }
    } catch (error: any) {
      console.error(error);
      this.errorMessage.set('Failed to resend email. Please try again later.');
      this.needsVerification.set(false);
    } finally {
      this.isLoading.set(false);
    }
  }
}
