import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBnb-9j774luBMs4NaEnGGw9H-hC5uV3Oc",
  authDomain: "results-e9ac1.firebaseapp.com",
  databaseURL: "https://results-e9ac1-default-rtdb.firebaseio.com",
  projectId: "results-e9ac1",
  storageBucket: "results-e9ac1.appspot.com",
  messagingSenderId: "366397264349",
  appId: "1:366397264349:web:c02d5ed62cc35d2123e634",
  measurementId: "G-K58SKCSPLM"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);

export { db, storage, auth };
