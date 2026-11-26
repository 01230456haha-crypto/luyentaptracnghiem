// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA54VXNl5L3kc7ReC3FCHRlGVkZQgWo6KU",
  authDomain: "luyentaptracnghiem.firebaseapp.com",
  projectId: "luyentaptracnghiem",
  storageBucket: "luyentaptracnghiem.firebasestorage.app",
  messagingSenderId: "46650726883",
  appId: "1:46650726883:web:ca62708c8b2cc9e94da8d6",
  measurementId: "G-ZE9YNME3KM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);