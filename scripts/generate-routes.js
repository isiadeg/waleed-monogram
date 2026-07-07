const { getDatabase, ref, get } = require('firebase/database');
const fs = require('fs');

// Basic script logic:
// 1. Initialize a temporary Firebase app using your service account/config.
// 2. Fetch all product IDs from 'monograms' path.
// 3. Fetch all blog IDs from 'blog' path.
// 4. Write them to a file named 'routes.txt'.

async function generate() {
  const routes = ['/', '/shop', '/login']; // Add your static routes here
  
  // Example fetching from DB
  // const snapshot = await get(ref(db, 'monograms'));
  // snapshot.forEach(child => routes.push(`/monogram/${child.key}`));

  fs.writeFileSync('routes.txt', routes.join('\n'));
  console.log('routes.txt generated!');
}
