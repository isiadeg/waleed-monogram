import { Injectable } from '@angular/core';
import { MonogramBaseService } from './monogram.base.service';
import { Monogram, HomepageSettings } from '../models/types';
import { Observable, BehaviorSubject, from } from 'rxjs';
import { SupabaseService } from './supabase.service';

@Injectable({
  providedIn: 'root'
})
export class SupabaseMonogramService extends MonogramBaseService {
  
  constructor(private supabase: SupabaseService) {
    super();
  }

  getMonograms(): Observable<Monogram[]> {
    return new Observable<Monogram[]>(subscriber => {
      this.supabase.client
        .from('monograms')
        .select('*')
        .order('created_at', { ascending: false })
        .then(({ data, error }) => {
          if (error) subscriber.error(error);
          else if (data) {
            subscriber.next(data.map(d => this.mapMonogram(d)));
          }
        });
    });
  }

  getMonogram(id: string): Observable<Monogram | null> {
    return new Observable<Monogram | null>(subscriber => {
      this.supabase.client
        .from('monograms')
        .select('*')
        .eq('id', id)
        .single()
        .then(({ data, error }) => {
          if (error && error.code !== 'PGRST116') subscriber.error(error);
          else if (data) subscriber.next(this.mapMonogram(data));
          else subscriber.next(null);
        });
    });
  }

  async uploadMonogram(metadata: Partial<Monogram>, originalFile: File, thumbnailFile: File): Promise<void> {
    const id = crypto.randomUUID();
    
    // Upload Thumbnail
    const thumbPath = `${id}/thumbnail_${thumbnailFile.name}`;
    await this.supabase.client.storage.from('thumbnails').upload(thumbPath, thumbnailFile);
    const { data: { publicUrl: thumbUrl } } = this.supabase.client.storage.from('thumbnails').getPublicUrl(thumbPath);

    // Upload Original
    const origPath = `${id}/${originalFile.name}`;
    await this.supabase.client.storage.from('originals').upload(origPath, originalFile);

    const { error } = await this.supabase.client.from('monograms').insert([{
      id,
      name: metadata.name,
      description: metadata.description,
      price: metadata.price,
      category: metadata.category,
      thumbnail_url: thumbUrl,
      original_file_path: origPath,
      original_file_name: originalFile.name,
      allow_physical_embroidery: metadata.allowPhysicalEmbroidery || false,
      stitch_count: metadata.stitchCount,
      color_count: metadata.colorCount,
      dimensions: metadata.dimensions,
      stitch_density: metadata.stitchDensity,
      optimal_fabric: metadata.optimalFabric,
      hoop_size: metadata.hoopSize,
      tags: metadata.tags,
      available_formats: metadata.availableFormats
    }]);
    
    if (error) throw error;
  }

  async updateMonogram(id: string, updates: Partial<Monogram>, originalFile?: File, thumbnailFile?: File): Promise<void> {
    let thumbUrl = updates.thumbnailUrl;
    let origPath = updates.originalFilePath;
    let origName = updates.originalFileName;

    if (thumbnailFile) {
      const thumbPath = `${id}/thumbnail_${thumbnailFile.name}`;
      await this.supabase.client.storage.from('thumbnails').upload(thumbPath, thumbnailFile, { upsert: true });
      const { data } = this.supabase.client.storage.from('thumbnails').getPublicUrl(thumbPath);
      thumbUrl = data.publicUrl;
    }

    if (originalFile) {
      origPath = `${id}/${originalFile.name}`;
      await this.supabase.client.storage.from('originals').upload(origPath, originalFile, { upsert: true });
      origName = originalFile.name;
    }

    const { error } = await this.supabase.client.from('monograms').update({
      name: updates.name,
      description: updates.description,
      price: updates.price,
      category: updates.category,
      ...(thumbUrl && { thumbnail_url: thumbUrl }),
      ...(origPath && { original_file_path: origPath }),
      ...(origName && { original_file_name: origName }),
      allow_physical_embroidery: updates.allowPhysicalEmbroidery,
      stitch_count: updates.stitchCount,
      color_count: updates.colorCount,
      dimensions: updates.dimensions,
      stitch_density: updates.stitchDensity,
      optimal_fabric: updates.optimalFabric,
      hoop_size: updates.hoopSize,
      tags: updates.tags,
      available_formats: updates.availableFormats
    }).eq('id', id);

    if (error) throw error;
  }

  async deleteMonogram(id: string): Promise<void> {
    const { data: mono } = await this.supabase.client.from('monograms').select('*').eq('id', id).single();
    if (mono) {
      if (mono.thumbnail_url) {
        const path = mono.thumbnail_url.split('/thumbnails/')[1];
        if (path) await this.supabase.client.storage.from('thumbnails').remove([path]);
      }
      if (mono.original_file_path) {
        await this.supabase.client.storage.from('originals').remove([mono.original_file_path]);
      }
    }
    await this.supabase.client.from('monograms').delete().eq('id', id);
  }

  async downloadOriginalFile(monogram: Monogram): Promise<void> {
    if (!monogram.originalFilePath) throw new Error('No original file path');
    
    const { data, error } = await this.supabase.client.storage
      .from('originals')
      .createSignedUrl(monogram.originalFilePath, 60); // 60 seconds
      
    if (error) throw error;
    
    const link = document.createElement('a');
    link.href = data.signedUrl;
    link.download = monogram.originalFileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getHomepageSettings(): Observable<HomepageSettings> {
    return new Observable<HomepageSettings>(subscriber => {
      this.supabase.client
        .from('homepage_settings')
        .select('*')
        .eq('id', 'home')
        .single()
        .then(({ data, error }) => {
          if (error && error.code !== 'PGRST116') {
            subscriber.error(error);
          } else if (data) {
            subscriber.next({
              useLiveHomeDesigns: data.use_live_home_designs,
              featuredDesignIds: data.featured_design_ids || [],
              showcaseDesignIds: data.showcase_design_ids || []
            });
          } else {
            // Default if row doesn't exist
            subscriber.next({
              useLiveHomeDesigns: false,
              featuredDesignIds: [],
              showcaseDesignIds: []
            });
          }
        });
    });
  }

  async updateHomepageSettings(settings: HomepageSettings): Promise<void> {
    const { error } = await this.supabase.client
      .from('homepage_settings')
      .upsert({
        id: 'home',
        use_live_home_designs: settings.useLiveHomeDesigns,
        featured_design_ids: settings.featuredDesignIds,
        showcase_design_ids: settings.showcaseDesignIds
      })
      .select()
      .single();

    if (error) throw error;
  }


  private mapMonogram(d: any): Monogram {
    return {
      id: d.id,
      name: d.name,
      description: d.description,
      price: d.price,
      category: d.category,
      thumbnailUrl: d.thumbnail_url,
      originalFilePath: d.original_file_path,
      originalFileName: d.original_file_name,
      createdAt: d.created_at,
      // Default to optional fields
      allowPhysicalEmbroidery: d.allow_physical_embroidery || false,
      stitchCount: d.stitch_count || 0,
      dimensions: d.dimensions || {},
      stitchDensity: d.stitch_density || '',
      optimalFabric: d.optimal_fabric || [],
      colorCount: d.color_count || 0,
      hoopSize: d.hoop_size || '',
      tags: d.tags || [],
      availableFormats: d.available_formats || [],
      views: 0,
      purchaseCount: 0
    };
  }

  async incrementViews(id: string): Promise<void> {
    const { error } = await this.supabase.client.rpc('increment_monogram_views', { row_id: id });
    if (error) console.error('Failed to increment views', error);
  }

  async incrementPurchaseCount(id: string): Promise<void> {
    const { error } = await this.supabase.client.rpc('increment_monogram_purchase', { row_id: id });
    if (error) console.error('Failed to increment purchase count', error);
  }

  async updateMonogramsCategory(oldName: string, newName: string): Promise<void> {
    const { error } = await this.supabase.client
      .from('monograms')
      .update({ category: newName })
      .eq('category', oldName);
      
    if (error) throw error;
  }
}
