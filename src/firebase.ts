import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Configuração do Firebase - Quizly
const firebaseConfig = {
  apiKey: "AIzaSyDlKzy_XUQLtFzWQ6em0NE5N320L9V0fyY",
  authDomain: "quizly-fddaf.firebaseapp.com",
  projectId: "quizly-fddaf",
  storageBucket: "quizly-fddaf.firebasestorage.app",
  messagingSenderId: "544102878435",
  appId: "1:544102878435:web:1f170598069f862835c9d6"
};

// Inicialização do Firebase
const app = initializeApp(firebaseConfig);

// Autenticação dos usuários
export const auth = getAuth(app);

// Banco de dados Cloud Firestore
export const db = getFirestore(app);

export default app;