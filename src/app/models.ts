export interface EmbroideryDesign {
  id: string;
  name: string;
  description: string;
  formats: string[]; // e.g., ['.PES', '.DST', '.JEF']
  imageUrl: string;
  category: string;
  price: number;
}

export interface BlogPost {
  id?: string;
  title: string;
  content: string;
  imageUrl?: string;
  date: number;
  author: string;
}