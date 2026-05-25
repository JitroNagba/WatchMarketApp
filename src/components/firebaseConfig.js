import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getReactNativePersistence,
  getAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
const firebaseConfig = {
  apiKey: "AIzaSyCtK7FWIRyziaXeeeEXiZZ_2hbTtvHcoQo",
  authDomain: "watchmarketapp-19930.firebaseapp.com",
  projectId: "watchmarketapp-19930",
  storageBucket: "watchmarketapp-19930.firebasestorage.app",
  messagingSenderId: "384222118861",
  appId: "1:384222118861:web:04da5ab9ff73619cf53a84",
  measurementId: "G-WDHRT9H9J2",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let firebaseAuthInstance;

try {
  if (Platform.OS === "web") {
    firebaseAuthInstance = getAuth(app);
  } else {
    firebaseAuthInstance = initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  }
} catch (error) {
  firebaseAuthInstance = getAuth(app);
}

export { app };
export const auth = firebaseAuthInstance;
export const db = getFirestore(app);
