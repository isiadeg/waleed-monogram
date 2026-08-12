import { Observable } from 'rxjs';
import { AppCategory } from '../models/types';

export abstract class CategoryBaseService {
  abstract getCategories(): Observable<AppCategory[]>;
  abstract addCategory(category: Omit<AppCategory, 'id' | 'createdAt'>): Promise<void>;
  abstract uploadCategoryImage(file: File): Promise<string>;
  abstract updateCategory(id: string, category: Partial<Omit<AppCategory, 'id' | 'createdAt'>>): Promise<void>;
  abstract deleteCategory(categoryId: string): Promise<void>;
}
