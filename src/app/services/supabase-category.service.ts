import { Injectable } from '@angular/core';
import { CategoryBaseService } from './category.base.service';
import { AppCategory } from '../models/types';
import { Observable } from 'rxjs';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class SupabaseCategoryService extends CategoryBaseService {

  constructor(private supabase: SupabaseService) {
    super();
    this.checkAndSeedCategories();
  }

  private async checkAndSeedCategories() {
    try {
      const { data, error } = await this.supabase.client.from('categories').select('*').limit(1);
      if (!error && (!data || data.length === 0)) {
        await this.supabase.client.from('categories').insert([{
          id: 'kaftan',
          name: 'Kaftan',
          description: 'Premium Nigerian Kaftan embroidery designs',
          image_url: '/assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png'
        }]);
      }
    } catch (err) {
      console.warn('Failed to seed categories in supabase', err);
    }
  }

  getCategories(): Observable<AppCategory[]> {
    return new Observable<AppCategory[]>(subscriber => {
      this.supabase.client.from('categories')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data, error }) => {
          if (error) subscriber.error(error);
          else if (data) {
            subscriber.next(data.map(d => this.mapCategory(d)));
          }
        });
    });
  }

  async addCategory(category: Omit<AppCategory, 'id' | 'createdAt'>): Promise<void> {
    const id = category.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const { error } = await this.supabase.client.from('categories').insert([{
      id,
      name: category.name,
      description: category.description,
      image_url: category.imageUrl
    }]);

    if (error) throw error;
  }

  async uploadCategoryImage(file: File): Promise<string> {
    const filePath = `categories/cat_${Date.now()}_${file.name}`;
    const { error } = await this.supabase.client.storage.from('thumbnails').upload(filePath, file, { upsert: true });
    if (error) throw error;

    const { data } = this.supabase.client.storage.from('thumbnails').getPublicUrl(filePath);
    return data.publicUrl;
  }

  async deleteCategory(categoryId: string): Promise<void> {
    const { error } = await this.supabase.client.from('categories')
      .delete()
      .eq('id', categoryId);
      
    if (error) throw error;
  }

  async updateCategory(id: string, category: Partial<Omit<AppCategory, 'id' | 'createdAt'>>): Promise<void> {
    const payload: any = {};
    if (category.name !== undefined) payload.name = category.name;
    if (category.description !== undefined) payload.description = category.description;
    if (category.imageUrl !== undefined) payload.image_url = category.imageUrl;

    const { error } = await this.supabase.client.from('categories')
      .update(payload)
      .eq('id', id);

    if (error) throw error;
  }

  private mapCategory(d: any): AppCategory {
    return {
      id: d.id,
      name: d.name,
      description: d.description,
      imageUrl: d.image_url,
      createdAt: d.created_at
    };
  }
}
