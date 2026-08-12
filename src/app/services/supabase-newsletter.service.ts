import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { from, Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class SupabaseNewsletterService {
  constructor(private supabase: SupabaseService) {}

  subscribe(email: string): Observable<{ success: boolean; message: string }> {
    return from(this.supabase.client.from('newsletter_subscribers').insert([{ email }])).pipe(
      map(({ error }) => {
        if (error) {
          if (error.code === '23505') {
            return { success: false, message: 'This email is already subscribed.' };
          }
          return { success: false, message: 'An error occurred. Please try again later.' };
        }
        return { success: true, message: 'Successfully subscribed to the newsletter!' };
      })
    );
  }
}
