
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

import {
  getStorage
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyD2GjoluayzgQJV5CbhRb--SPklyVznxRA",
  authDomain: "purgabha-rj18-billing.firebaseapp.com",
  projectId: "purgabha-rj18-billing",
  storageBucket: "purgabha-rj18-billing.firebasestorage.app",
  messagingSenderId: "620908721138",
  appId: "1:620908721138:web:4b4fcf7c016940b1acb16b",
  measurementId: "G-S7XSMPYER9"
};

// INITIALIZE FIREBASE
const app = initializeApp(firebaseConfig);

// EXPORT SERVICES
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

console.log("PURGABHA BILLING FIREBASE CONNECTED");
