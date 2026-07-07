import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyC3QdxF3XsH47KK4n4hH9Ty_veaE_pQ3Ss",
  authDomain: "monogram-shop-9f2a1.firebaseapp.com",
  projectId: "monogram-shop-9f2a1",
  storageBucket: "monogram-shop-9f2a1.firebasestorage.app",
  messagingSenderId: "553685167294",
  appId: "1:553685167294:web:71efac49a3bffb47b702ef"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const monograms = [
  {
    name: 'Imperial Wreath',
    description: 'A classic laurel wreath design for a timeless look.',
    price: 45,
    imageUrl: 'https://images.unsplash.com/photo-1513519245088-0e12902e35a6?auto=format&fit=crop&q=80&w=800',
    category: 'Classic',
    tags: ['Elegance', 'Tradition']
  },
  {
    name: 'Geometric Hex',
    description: 'Modern hexagonal framing with sharp, clean lines.',
    price: 39,
    imageUrl: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&q=80&w=800',
    category: 'Modern',
    tags: ['Minimalist', 'Clean']
  },
  {
    name: 'Vintage Script',
    description: 'Hand-drawn calligraphy style with intricate flourishes.',
    price: 55,
    imageUrl: 'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&q=80&w=800',
    category: 'Artistic',
    tags: ['Handmade', 'Detailed']
  },
  {
    name: 'Floral Crest',
    description: 'Delicate botanical elements surrounding your initials.',
    price: 49,
    imageUrl: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&q=80&w=800',
    category: 'Nature',
    tags: ['Organic', 'Soft']
  }
];

async function seed() {
  const colRef = collection(db, 'monograms');
  for (const item of monograms) {
    await addDoc(colRef, item);
    console.log(`Added ${item.name}`);
  }
  console.log('Seeding complete!');
  process.exit(0);
}

seed();
