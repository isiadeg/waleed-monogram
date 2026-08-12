import { Injectable } from '@angular/core';
import { Observable, from, map } from 'rxjs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { ServiceRequest, ServiceRequestStatus } from '../models/types';
import { ServiceRequestBaseService } from './service-request.base.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable({
  providedIn: 'root'
})
export class SupabaseServiceRequestService extends ServiceRequestBaseService {
  private supabase: SupabaseClient;
  private readonly TABLE = 'service_requests';
  private readonly BUCKET = 'service_requests';

  constructor() {
    super();
    this.supabase = createClient(environment.supabase.url, environment.supabase.anonKey);
  }

  getUserRequests(userId: string): Observable<ServiceRequest[]> {
    const promise = this.supabase
      .from(this.TABLE)
      .select('*')
      .eq('userId', userId)
      .order('createdAt', { ascending: false });

    return from(promise).pipe(
      map(response => {
        if (response.error) throw response.error;
        return response.data.map((req: any) => ({
          ...req,
          adminQuotedPrice: req.adminQuotedPrice ?? req.admin_quoted_price,
          customerPhone: req.customerPhone ?? req.customer_phone
        })) as ServiceRequest[];
      })
    );
  }

  getAllRequests(): Observable<ServiceRequest[]> {
    const promise = this.supabase
      .from(this.TABLE)
      .select('*')
      .order('createdAt', { ascending: false });

    return from(promise).pipe(
      map(response => {
        if (response.error) throw response.error;
        return response.data.map((req: any) => ({
          ...req,
          adminQuotedPrice: req.adminQuotedPrice ?? req.admin_quoted_price,
          customerPhone: req.customerPhone ?? req.customer_phone
        })) as ServiceRequest[];
      })
    );
  }

  async createRequest(request: Omit<ServiceRequest, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<string> {
    const id = 'REQ-' + Math.random().toString(36).substring(2, 9).toUpperCase();
    const newReq: ServiceRequest = {
      ...request,
      id,
      status: 'pending_review',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const { error } = await this.supabase
      .from(this.TABLE)
      .insert([newReq]);

    if (error) throw error;
    return id;
  }

  async updateRequest(
    id: string, 
    updates: { 
      status?: ServiceRequestStatus; 
      adminQuotedPrice?: number; 
      adminNotes?: string; 
      finalDesignFileUrl?: string; 
      referenceImages?: string[];
    }
  ): Promise<void> {
    const { data, error } = await this.supabase
      .from(this.TABLE)
      .update({ ...updates, updatedAt: new Date().toISOString() })
      .eq('id', id)
      .select();

    if (error) throw error;
    if (!data || data.length === 0) {
      console.error('Update returned no rows! Check RLS policies or if ID exists:', id);
      throw new Error('Update failed: No rows were updated. Check RLS policies on service_requests table.');
    }
  }

  async uploadReferenceImage(file: File, requestId: string): Promise<string> {
    const ext = file.name.split('.').pop();
    const fileName = `${requestId}/ref-${uuidv4()}.${ext}`;
    
    const { data, error } = await this.supabase.storage
      .from(this.BUCKET)
      .upload(fileName, file);

    if (error) throw error;

    const { data: urlData } = this.supabase.storage
      .from(this.BUCKET)
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  }

  async uploadFinalFile(file: File, requestId: string): Promise<string> {
    const fileName = `${requestId}/final-${file.name}`;
    
    const { data, error } = await this.supabase.storage
      .from(this.BUCKET)
      .upload(fileName, file);

    if (error) throw error;

    const { data: urlData } = this.supabase.storage
      .from(this.BUCKET)
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  }
}
