import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';

import {
    getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
    setPersistence, browserSessionPersistence, updatePassword
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';

import {
    getFirestore, collection, addDoc, updateDoc, deleteDoc, doc,
    onSnapshot, serverTimestamp, setDoc, runTransaction
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-firestore.js';

const firebaseConfig = {
    apiKey: 'AIzaSyBxD5x__EVbG06U4_wz4VRil_e1t-cB3EY',
    authDomain: 'mural-digital-uniube.firebaseapp.com',
    projectId: 'mural-digital-uniube',
    storageBucket: 'mural-digital-uniube.firebasestorage.app',
    messagingSenderId: '942785678797',
    appId: '1:942785678797:web:e349801af7aa24a582c884'
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const db = getFirestore(app);

try {
    await setPersistence(auth, browserSessionPersistence);
} catch (erro) {
    console.error('Não foi possível limitar a sessão à aba:', erro);
}

export {
    addDoc, auth, collection, db, deleteDoc, doc, onAuthStateChanged, onSnapshot,
    runTransaction, serverTimestamp, setDoc, signInWithEmailAndPassword, signOut,
    updateDoc, updatePassword,
};
