import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { LucideAngularModule } from 'lucide-angular';
import { MonogramBaseService } from '../../services/monogram.base.service';
import { ServiceRequestBaseService } from '../../services/service-request.base.service';
import { AuthBaseService } from '../../services/auth.base.service';
import { Monogram } from '../../models/types';
import { PricePipe } from '../../pipes/price.pipe';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-physical-embroidery',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    MatCardModule, 
    MatButtonModule, 
    MatFormFieldModule, 
    MatInputModule, 
    MatSelectModule,
    LucideAngularModule,
    RouterLink,
    PricePipe
  ],
  templateUrl: './physical-embroidery.component.html',
  styleUrl: './physical-embroidery.component.scss'
})
export class PhysicalEmbroideryComponent implements OnInit {
  private monogramService = inject(MonogramBaseService);
  private requestService = inject(ServiceRequestBaseService);
  private authService = inject(AuthBaseService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  monograms = signal<Monogram[]>([]);
  selectedMonogramId = signal<string>('');
  
  fabricDetails = signal<string>('');
  customerPhone = signal<string>('');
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
    const message = encodeURIComponent(`Hello! I just submitted a physical embroidery request (ID: ${this.submittedRequestId()}). I'd like to proceed!`);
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

    this.monogramService.getMonograms().subscribe({
      next: (list) => {
        this.monograms.set(list);
        
        // Auto-select if passed in query param
        const preselectedId = this.route.snapshot.queryParamMap.get('monogramId');
        if (preselectedId) {
          this.selectedMonogramId.set(preselectedId);
        }
      },
      error: (err) => console.error('Failed to load monograms', err)
    });
  }

  async submitRequest() {
    if (!this.isLoggedIn()) {
      this.errorMessage.set('Please log in to submit a request.');
      return;
    }
    
    if (!this.selectedMonogramId()) {
      this.errorMessage.set('Please select a design.');
      return;
    }

    if (!this.fabricDetails()) {
      this.errorMessage.set('Please provide fabric and delivery details.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.successMessage.set('');

    const selectedMono = this.monograms().find(m => m.id === this.selectedMonogramId());

    try {
      const requestId = await this.requestService.createRequest({
        userId: this.userId(),
        userEmail: this.userEmail(),
        customerPhone: this.customerPhone(),
        type: 'physical_embroidery',
        monogramId: this.selectedMonogramId(),
        monogramName: selectedMono?.name,
        fabricDetails: this.fabricDetails()
      });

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
