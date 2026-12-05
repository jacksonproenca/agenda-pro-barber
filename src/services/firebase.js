import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: "AIzaSyDCQ6RHcEIAPE0JJbSDoM5x7YEbxf8el9c",
  authDomain: "agenda-pro-barber-7250a.firebaseapp.com",
  projectId: "agenda-pro-barber-7250a",
  storageBucket: "agenda-pro-barber-7250a.firebasestorage.app",
  messagingSenderId: "210164245950",
  appId: "1:210164245950:web:997e809cdbe58750f385ef"
}

const app = initializeApp(firebaseConfig)

const db = getFirestore(app)
const auth = getAuth(app)

export { db, auth }