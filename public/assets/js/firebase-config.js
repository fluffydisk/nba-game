const firebaseConfig = {
  apiKey: "AIzaSyBJjyhTexWBrUQWyBnub5_RwX0wsMRnm0I",
  authDomain: "www.hoopknowledge.com",
  projectId: "nba-project-3f550",
  storageBucket: "nba-project-3f550.firebasestorage.app",
  messagingSenderId: "405162085483",
  appId: "1:405162085483:web:f5dee57694134cdc94b52e"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Firestore timestamp kullanimi icin
const firestore = firebase.firestore;
const Timestamp = firestore.Timestamp;