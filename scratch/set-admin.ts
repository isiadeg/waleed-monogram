import { initializeApp } from 'firebase/app';
import { getFirestore, doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';

// Replace with your Firebase config if needed, or it will use the one below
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

async function setAdmin(uid: string) {
  const userDocRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userDocRef);

  if (userSnap.exists()) {
    await updateDoc(userDocRef, { role: 'admin' });
    console.log(`User ${uid} is now an admin.`);
  } else {
    // If doc doesn't exist, create a basic one
    await setDoc(userDocRef, {
      uid: uid,
      role: 'admin',
      createdAt: new Date()
    });
    console.log(`Created admin profile for user ${uid}.`);
  }
  process.exit(0);
}

const targetUid = process.argv[2];
if (!targetUid) {
  console.error('Please provide a UID: npx ts-node scratch/set-admin.ts <UID>');
  process.exit(1);
}

setAdmin(targetUid);
