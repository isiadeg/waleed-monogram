import { Observable } from 'rxjs';
import { Monogram, HomepageSettings } from '../models/types';

export abstract class MonogramBaseService {
  abstract getMonograms(): Observable<Monogram[]>;
  abstract getMonogram(id: string): Observable<Monogram | null>;
  abstract uploadMonogram(metadata: Partial<Monogram>, originalFile: File, thumbnailFile: File): Promise<void>;
  abstract updateMonogram(id: string, updates: Partial<Monogram>, originalFile?: File, thumbnailFile?: File): Promise<void>;
  abstract deleteMonogram(id: string): Promise<void>;
  abstract downloadOriginalFile(monogram: Monogram): Promise<void>;
  abstract getHomepageSettings(): Observable<HomepageSettings>;
  abstract updateHomepageSettings(settings: HomepageSettings): Promise<void>;
  abstract incrementViews(id: string): Promise<void>;
  abstract incrementPurchaseCount(id: string): Promise<void>;
  abstract updateMonogramsCategory(oldName: string, newName: string): Promise<void>;
}
