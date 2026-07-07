import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, getDocs, deleteDoc } from 'firebase/firestore';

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

const heritageMonograms = [
  {
    name: 'The Indigo Etu',
    description: 'Traditional Yoruba hand-woven indigo cloth with a speckled guinea fowl texture and gold thread monogram.',
    price: 12500,
    imageUrl: 'assets/images/heritage/aso_oke_etu_monogram_1780995772748.png',
    category: 'Heritage',
    tags: ['Aso Oke', 'Gold Thread', 'Indigo']
  },
  {
    name: 'The Kings Drum',
    description: 'A grand Agbada-inspired circular embroidery motif in classic white-on-white cotton.',
    price: 15000,
    imageUrl: 'assets/images/heritage/agbada_kings_drum_monogram_1780995824425.png',
    category: 'Heritage',
    tags: ['Agbada', 'Royal', 'White']
  },
  {
    name: 'The Forest Senator',
    description: 'Sleek tonal embroidery in deep forest green, inspired by modern Nigerian Senator styles.',
    price: 10000,
    imageUrl: 'assets/images/heritage/senator_tonal_monogram_green_1780995861493.png',
    category: 'Modern Heritage',
    tags: ['Senator', 'Tonal', 'Minimalist']
  },
  {
    name: 'The Royal Alaari',
    description: 'Vibrant magenta silk Aso Oke featuring hand-woven eyelets and a silver metallic monogram.',
    price: 18500,
    imageUrl: 'assets/images/heritage/aso_oke_alaari_monogram_1780995889110.png',
    category: 'Heritage',
    tags: ['Alaari', 'Silk', 'Magenta']
  }
];

async function updateCollection() {
  const colRef = collection(db, 'monograms');
  
  // Clear existing mock data first
  const snapshot = await getDocs(colRef);
  for (const doc of snapshot.docs) {
    await deleteDoc(doc.ref);
  }
  console.log('Cleared existing collection.');

  // Add new heritage items
  for (const item of heritageMonograms) {
    await addDoc(colRef, item);
    console.log(`Added ${item.name}`);
  }
  console.log('Heritage collection seeding complete!');
  process.exit(0);
}

updateCollection();
