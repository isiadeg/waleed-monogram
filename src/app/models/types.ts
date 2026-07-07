export interface UserProfile {
  uid: string;
  email: string;
  role: 'user' | 'admin';
  createdAt: any; // Firestore Timestamp, Supabase string, or Date
}

export interface Monogram {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  thumbnailUrl: string;       // Public URL of watermarked thumbnail
  originalFilePath: string;   // path to clean file in storage/db
  originalFileName: string;   // original clean file name (e.g., 'flower.dst')
  productCode?: string;       // Stable import/catalog code (e.g., 'PF_023')
  createdAt: any;
  fileData?: string;          // Optional: base64 binary data of clean file (used for Firebase mode storage)
  
  // Professional Specs
  stitchCount?: number;
  dimensions?: string;        // e.g., "20 x 24 inches"
  stitchDensity?: string;     // e.g., "High Density", "Standard"
  optimalFabric?: string[];   // Array of fabric names
  colorCount?: number;
  hoopSize?: string;          // e.g., "200mm x 300mm"
  tags?: string[];            // Recommended for (Agbada, Senator, etc.)
  availableFormats?: string[]; // e.g. ["DST", "PES", "EXP", "JEF"]
  
  // Metrics & Stats
  views?: number;
  purchaseCount?: number;
}

export interface Purchase {
  id: string;                 // Compound ID: {userId}_{monogramId}
  userId: string;
  userEmail: string;
  monogramId: string;
  monogramName: string;
  price: number;
  paid: boolean;
  createdAt: any;
  paidAt: any | null;
}

export interface HomepageSettings {
  useLiveHomeDesigns: boolean;
  featuredDesignIds: string[];
  showcaseDesignIds: string[];
}

