import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { LucideAngularModule } from 'lucide-angular';
import { ServiceRequestBaseService } from '../../services/service-request.base.service';
import { AuthBaseService } from '../../services/auth.base.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-custom-design',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    MatCardModule, 
    MatButtonModule, 
    MatFormFieldModule, 
    MatInputModule, 
    LucideAngularModule,
    RouterLink
  ],
  templateUrl: './custom-design.component.html',
  styleUrl: './custom-design.component.scss'
})
export class CustomDesignComponent implements OnInit {
  private requestService = inject(ServiceRequestBaseService);
  private authService = inject(AuthBaseService);
  private router = inject(Router);

  designDescription = signal<string>('');
  customerPhone = signal<string>('');
  selectedFiles = signal<File[]>([]);
  
  isSubmitting = signal<boolean>(false);
  isLoggedIn = signal<boolean>(false);
  userEmail = signal<string>('');
  userId = signal<string>('');
  
  successMessage = signal<string>('');
  errorMessage = signal<string>('');
  submittedRequestId = signal<string>('');
  environment = environment;

  get whatsappLink(): string {
    const cleanAdminPhone = this.environment.whatsappPhone.replace(/[^0-9]/g, '');
    const message = encodeURIComponent(`Hello! I just submitted a custom design request (ID: ${this.submittedRequestId()}). I'd like to proceed!`);
    return `https://wa.me/${cleanAdminPhone}?text=${message}`;
  }

  ngOnInit() {
    this.authService.getCurrentUser().subscribe(user => {
      this.isLoggedIn.set(!!user);
      if (user) {
        this.userId.set(user.uid);
        this.userEmail.set(user.email || '');
      }
    });
  }

  onFileSelected(event: any) {
    const files = event.target.files;
    if (files && files.length > 0) {
      this.selectedFiles.update(current => [...current, ...Array.from(files as FileList)]);
    }
  }

  removeFile(index: number) {
    this.selectedFiles.update(current => current.filter((_, i) => i !== index));
  }

  async submitRequest() {
    if (!this.isLoggedIn()) {
      this.errorMessage.set('Please log in to submit a request.');
      return;
    }
    
    if (!this.designDescription()) {
      this.errorMessage.set('Please provide a description of your custom design.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    try {
      // 1. Create the request first to get the ID
      const requestId = await this.requestService.createRequest({
        userId: this.userId(),
        userEmail: this.userEmail(),
        customerPhone: this.customerPhone(),
        type: 'custom_design',
        designDescription: this.designDescription()
      });

      // 2. Upload images if any
      const files = this.selectedFiles();
      if (files.length > 0) {
        const imageUrls = [];
        for (const file of files) {
          const url = await this.requestService.uploadReferenceImage(file, requestId);
          imageUrls.push(url);
        }
        
        // 3. Update the request with the image URLs
        await this.requestService.updateRequest(requestId, {
          referenceImages: imageUrls
        });
      }

      this.successMessage.set('Request submitted successfully!');
      this.submittedRequestId.set(requestId);
      
      // We do NOT redirect immediately, so the user sees the success state and WhatsApp button
    } catch (err: any) {
      console.error(err);
      this.errorMessage.set(err.message || 'Failed to submit request.');
      this.isSubmitting.set(false);
    }
  }
}
