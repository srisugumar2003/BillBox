import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getDatabase } from 'firebase/database';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBQMEeOwk2cudekzl7e_95hFyTJKP__CbI",
  authDomain: "bill-fullstack.firebaseapp.com",
  projectId: "bill-fullstack",
  storageBucket: "bill-fullstack.firebasestorage.app", // Correct Firebase Storage bucket URL
  messagingSenderId: "824870022225",
  appId: "1:824870022225:web:5a99d76a5ee8fab9715c70",
  measurementId: "G-ZQKN7TPP3J"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const database = getDatabase(app);

export { app, auth, db, storage, database };