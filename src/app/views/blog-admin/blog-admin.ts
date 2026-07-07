import { Component, signal, inject } from '@angular/core';
import { getDatabase, ref, push } from '@firebase/database';
import { BlogPost } from '../../models';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-blog-admin',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="admin-container">
      <h2>Create New Blog Post</h2>
      <form (submit)="publishPost()">
        <input [(ngModel)]="newPost().title" name="title" placeholder="Article Title" required>
        <textarea [(ngModel)]="newPost().content" name="content" placeholder="Content (HTML or Markdown supported)" required></textarea>
        <button type="submit">Publish to Blog</button>
      </form>
    </div>
  `
})
export class BlogAdmin {
  protected readonly newPost = signal<BlogPost>({
    title: '',
    content: '',
    date: Date.now(),
    author: 'Admin'
  });

  protected async publishPost(): Promise<void> {
    const db = getDatabase();
    const blogRef = ref(db, 'blog');
    
    await push(blogRef, this.newPost());
    
    alert('Post Published!');
    this.newPost.set({ title: '', content: '', date: Date.now(), author: 'Admin' });
  }
}