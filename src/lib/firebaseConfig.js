const env = import.meta.env || {};

const FALLBACK = {
  apiKey: 'AIzaSyASeUk1TnGzn4xST2Z2DJVf3aJP5uqiXP4',
  authDomain: 'websave-site.firebaseapp.com',
  projectId: 'websave-site',
  messagingSenderId: '725527992010',
  appId: '1:725527992010:web:ab1721d49c3bff54bb0633',
  measurementId: 'G-1DSG8JJB0E'
};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || FALLBACK.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || FALLBACK.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || FALLBACK.projectId,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || FALLBACK.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || FALLBACK.appId,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || FALLBACK.measurementId
};