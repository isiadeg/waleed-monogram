import { Observable } from 'rxjs';
import { ServiceRequest, ServiceRequestStatus } from '../models/types';

export abstract class ServiceRequestBaseService {
  /** Get all service requests for a specific user */
  abstract getUserRequests(userId: string): Observable<ServiceRequest[]>;

  /** Get all service requests (Admin only) */
  abstract getAllRequests(): Observable<ServiceRequest[]>;

  /** Create a new service request */
  abstract createRequest(request: Omit<ServiceRequest, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<string>;

  /** Update request status and admin fields */
  abstract updateRequest(
    id: string, 
    updates: { 
      status?: ServiceRequestStatus; 
      adminQuotedPrice?: number; 
      adminNotes?: string; 
      finalDesignFileUrl?: string; 
      referenceImages?: string[];
    }
  ): Promise<void>;

  /** Upload reference images for a custom design */
  abstract uploadReferenceImage(file: File, requestId: string): Promise<string>;
  
  /** Upload final design file (Admin) */
  abstract uploadFinalFile(file: File, requestId: string): Promise<string>;
}
