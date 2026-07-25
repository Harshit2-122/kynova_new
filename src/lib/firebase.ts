import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

// Detect if custom user-provided Firebase configuration exists in environment variables
const env = (import.meta as any).env || {};
const customApiKey = env.VITE_FIREBASE_API_KEY;

// Direct configuration provided by the user for the "kynova" project
const userFirebaseConfig = {
  apiKey: "AIzaSyABMOq8QEJFHd8ypo0Jr1NcKPWTtwuXueM",
  authDomain: "kynova-914a7.firebaseapp.com",
  projectId: "kynova-914a7",
  storageBucket: "kynova-914a7.firebasestorage.app",
  messagingSenderId: "1099360925701",
  appId: "1:1099360925701:web:d6271102bd69d3cb33446c",
  measurementId: "G-8XJHEM821L"
};

const config = customApiKey
  ? {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
      measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "",
    }
  : (firebaseConfig && firebaseConfig.apiKey ? firebaseConfig : userFirebaseConfig);

const app = initializeApp(config);

export const auth = getAuth(app);

// Use custom Firestore database ID if provided, otherwise use default or applet config
const dbId = customApiKey 
  ? (env.VITE_FIREBASE_DATABASE_ID || undefined) 
  : ((firebaseConfig as any)?.firestoreDatabaseId || undefined);

export const db = dbId ? getFirestore(app, dbId) : getFirestore(app);

