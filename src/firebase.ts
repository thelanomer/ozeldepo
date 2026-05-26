import { initializeApp, getApp, getApps } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged, 
  User as FirebaseUser
} from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  getDoc,
  getDocFromServer, 
  collection, 
  onSnapshot, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  getDocs
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import { 
  UserProfile, 
  DiaryEntry, 
  SharedNote, 
  StatusUpdate, 
  DailyQuiz,
  TodoItem,
  PhotoAlbumEntry,
  UserLocation,
  VoiceMessage,
  SharedMusicState,
  AppNotification
} from "./types";

// Check if Firebase is mock/dummy
export const isMockMode = !firebaseConfig || 
  firebaseConfig.apiKey.includes("mock-api-key") || 
  firebaseConfig.projectId === "mock-project";

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

// ----------------------------------------------------
// Real Firebase Initialization
// ----------------------------------------------------
let app;
let db: any = null;
let auth: any = null;

if (!isMockMode) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);

    // Validate connection to Firestore
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. Client is offline.");
        }
      }
    };
    testConnection();
  } catch (err) {
    console.error("Firebase fail initialization, stepping into Mock Mode instead:", err);
  }
}

export { db, auth };

// ----------------------------------------------------
// Formatting and Handling Errors to strictly respect firebase-integration SKILL
// ----------------------------------------------------
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || "mock-user-id",
      email: auth?.currentUser?.email || "mock-email",
      emailVerified: auth?.currentUser?.emailVerified || false,
      isAnonymous: auth?.currentUser?.isAnonymous || false,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ----------------------------------------------------
// Unified Data Manager Core State (For local Storage fallback)
// ----------------------------------------------------
const LOCAL_USERS_KEY = "twohearts_users";
const LOCAL_DIARIES_KEY = "twohearts_diaries";
const LOCAL_NOTES_KEY = "twohearts_notes";
const LOCAL_STATUS_KEY = "twohearts_statuses";
const LOCAL_QUIZ_KEY = "twohearts_quizzes";
const LOCAL_PHOTOS_KEY = "twohearts_photos";
const LOCAL_LOCATIONS_KEY = "twohearts_locations";
const LOCAL_VOICES_KEY = "twohearts_voices";
const LOCAL_MUSIC_STATE_KEY = "twohearts_music_state";

const initLocalStorageIfEmpty = () => {
  if (!localStorage.getItem(LOCAL_USERS_KEY)) {
    // Initial seeds
    const mockUsers: Record<string, UserProfile> = {
      "user-emre": {
        uid: "user-emre",
        email: "emre@example.com",
        displayName: "Emre",
        photoURL: null,
        partnerCode: "EMR347",
        partnerUid: "user-gokce",
        partnerEmail: "gokce@example.com",
        partnerName: "Gökçe",
        avatarId: "1"
      },
      "user-gokce": {
        uid: "user-gokce",
        email: "gokce@example.com",
        displayName: "Gökçe",
        photoURL: null,
        partnerCode: "GKC521",
        partnerUid: "user-emre",
        partnerEmail: "emre@example.com",
        partnerName: "Emre",
        avatarId: "2"
      }
    };
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(mockUsers));
  }

  if (!localStorage.getItem(LOCAL_STATUS_KEY)) {
    const mockStatuses: Record<string, StatusUpdate> = {
      "user-emre": {
        uid: "user-emre",
        displayName: "Emre",
        activity: "Müzik Dinliyor",
        activityEmoji: "🎵",
        customStatus: "Sevgilime şarkı hazırlıyorum 🤍",
        updatedAt: new Date().toISOString()
      },
      "user-gokce": {
        uid: "user-gokce",
        displayName: "Gökçe",
        activity: "Kahve İçiyor",
        activityEmoji: "☕",
        customStatus: "Biraz uykulu ama seni düşünüyor...",
        updatedAt: new Date().toISOString()
      }
    };
    localStorage.setItem(LOCAL_STATUS_KEY, JSON.stringify(mockStatuses));
  }

  if (!localStorage.getItem(LOCAL_DIARIES_KEY)) {
    const mockDiaries: DiaryEntry[] = [
      {
        id: "diary-1",
        title: "Tanıştığımız İlk Gün 🌸",
        content: "Sahilde, yağmurlu bir pazar sabahıydı. Kahvelerimizi yudumlarken göz göze geldiğimiz o an zaman durmuş gibiydi. İyi ki hayatımdasın sevgilim.",
        mood: "💖 Aşık",
        category: "Güzel An",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
        createdBy: "user-emre",
        createdByName: "Emre"
      },
      {
        id: "diary-2",
        title: "Harika Bir Akşam Yemeği 🍽️",
        content: "Birlikte makarna yaptık! Sosunu Gökçe hazırladı, biraz tuzu fazlaydı ama yediğim en lezzetli makarnaydı diyebilirim :) Çok güldük, çok eğlendik.",
        mood: "🥰 Şanslı",
        category: "Date",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
        createdBy: "user-emre",
        createdByName: "Emre"
      }
    ];
    localStorage.setItem(LOCAL_DIARIES_KEY, JSON.stringify(mockDiaries));
  }

  if (!localStorage.getItem(LOCAL_NOTES_KEY)) {
    const mockNotes: SharedNote[] = [
      {
        id: "note-1",
        title: "İlk Ortak Seyahat Rotamız ✈️",
        content: "Kapadokya balon turu, Göreme açık hava müzesi, testi kebabı denenecek!",
        isPinned: true,
        color: "rose",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: "user-gokce",
        createdByName: "Gökçe",
        todoItems: [
          { id: "todo-1", text: "Balon biletleri alınacak", isDone: true },
          { id: "todo-2", text: "Otel rezervasyonu yapılacak", isDone: false },
          { id: "todo-3", text: "Fotoğraf makinesi çantaya eklenecek", isDone: false }
        ]
      },
      {
        id: "note-2",
        title: "Ortak Alınması Gerekenler 🛒",
        content: "Film gecesi hazırlığı için abur cubur listemiz.",
        isPinned: false,
        color: "amber",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: "user-emre",
        createdByName: "Emre",
        todoItems: [
          { id: "todo-a", text: "Tuzlu fıstık & patlamış mısır", isDone: true },
          { id: "todo-b", text: "Sıcak çikolata tozu", isDone: false },
          { id: "todo-c", text: "Meyveli jöleler", isDone: false }
        ]
      }
    ];
    localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(mockNotes));
  }

  if (!localStorage.getItem(LOCAL_QUIZ_KEY)) {
    const mockQuizzes: Record<string, DailyQuiz> = {
      "init-quiz": {
        id: new Date().toISOString().split("T")[0],
        question: "Birlikte en çok güldüğünüz, unutamadığınız komik an hangisiydi?",
        answers: {
          "user-emre": {
            text: "Geçen ay lunaparka gidip pamuk şeker yerken rüzgarda hepsinin yüzüme yapışmasıydı! Yüzüm kırmızı şekere bürünmüştü, Gökçe dakikalarca kahkaha attı.",
            submittedAt: new Date().toISOString()
          },
          "user-gokce": {
            text: "Emre'nin pamuk şeker faciası kesinlikle! O anın videosunu hala her izlediğimde karnım ağrıyana kadar gülüyorum.",
            submittedAt: new Date().toISOString()
          }
        }
      }
    };
    localStorage.setItem(LOCAL_QUIZ_KEY, JSON.stringify(mockQuizzes));
  }

  if (!localStorage.getItem(LOCAL_PHOTOS_KEY)) {
    const mockPhotos: PhotoAlbumEntry[] = [
      {
        id: "photo-1",
        title: "İlk Yıldönümü Akşamımız ✨",
        imageUrl: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&q=80&w=800",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
        createdBy: "user-emre",
        createdByName: "Emre"
      },
      {
        id: "photo-2",
        title: "Hafta Sonu Yürüyüşü 🌸",
        imageUrl: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&q=80&w=800",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
        createdBy: "user-gokce",
        createdByName: "Gökçe"
      }
    ];
    localStorage.setItem(LOCAL_PHOTOS_KEY, JSON.stringify(mockPhotos));
  }

  if (!localStorage.getItem(LOCAL_LOCATIONS_KEY)) {
    const mockLocations: Record<string, UserLocation> = {
      "user-emre": {
        uid: "user-emre",
        displayName: "Emre",
        latitude: 40.9902,
        longitude: 29.0232,
        isSharing: true,
        updatedAt: new Date().toISOString()
      },
      "user-gokce": {
        uid: "user-gokce",
        displayName: "Gökçe",
        latitude: 41.0422,
        longitude: 29.0084,
        isSharing: true,
        updatedAt: new Date().toISOString()
      }
    };
    localStorage.setItem(LOCAL_LOCATIONS_KEY, JSON.stringify(mockLocations));
  }

  if (!localStorage.getItem(LOCAL_VOICES_KEY)) {
    const mockVoices: VoiceMessage[] = [
      {
        id: "voice-1",
        title: "Günaydın sevgilim ☀️",
        audioData: "MOCK_AUDIO_DATA_SURPRISE", // we will handle mock audio playback or a beautiful alert gracefully
        duration: 5,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 12).toISOString(),
        createdBy: "user-emre",
        createdByName: "Emre"
      },
      {
        id: "voice-2",
        title: "Sesini duymak çok güzel! 💕",
        audioData: "MOCK_AUDIO_DATA_HAPPY",
        duration: 3,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
        createdBy: "user-gokce",
        createdByName: "Gökçe"
      }
    ];
    localStorage.setItem(LOCAL_VOICES_KEY, JSON.stringify(mockVoices));
  }

  if (!localStorage.getItem(LOCAL_MUSIC_STATE_KEY)) {
    const defaultMusicState: SharedMusicState = {
      currentSongId: "track-1",
      isPlaying: false,
      playbackPosition: 0,
      lastUpdated: new Date().toISOString(),
      updatedBy: "user-emre"
    };
    localStorage.setItem(LOCAL_MUSIC_STATE_KEY, JSON.stringify(defaultMusicState));
  }
};

initLocalStorageIfEmpty();

// Helper listeners map for local emulated triggers
const listeners: Record<string, Set<(data: any) => void>> = {};
const notifyListeners = (key: string, data: any) => {
  if (listeners[key]) {
    listeners[key].forEach(cb => cb(data));
  }
};

// ----------------------------------------------------
// AUTH FUNCTIONS
// ----------------------------------------------------
export function subscribeToAuth(callback: (userProfile: UserProfile | null) => void) {
  if (isMockMode) {
    // Return custom mock current session - default is Emre.
    const getStoredUser = () => {
      const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
      const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
      let activeProfile = users[activeUid] || null;
      if (!activeProfile && activeUid === "user-emre") {
        activeProfile = {
          uid: "user-emre",
          displayName: "Emre",
          email: "emre@example.com",
          photoURL: null,
          partnerCode: "EMR347",
          partnerUid: "user-gokce",
          partnerEmail: "gokce@example.com",
          partnerName: "Gökçe",
          avatarId: "1"
        };
      }
      return activeProfile;
    };

    callback(getStoredUser());

    // Register simple watcher on localStorage changes
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "temp_active_uid" || e.key === LOCAL_USERS_KEY) {
        callback(getStoredUser());
      }
    };
    window.addEventListener("storage", handleStorageChange);
    
    // Also create custom event for fast switching inside the same screen
    const handleSwitch = () => {
      callback(getStoredUser());
    };
    window.addEventListener("twohearts_auth_switch", handleSwitch);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("twohearts_auth_switch", handleSwitch);
    };
  } else {
    // Real Firebase Auth
    let unsubscribeUserObj: (() => void) | null = null;
    
    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) {
        callback(null);
        return;
      }

      // Check / Create User Profile in Firestore
      const userRef = doc(db, "users", fbUser.uid);
      
      // Let's listen in real-time to the user's profile database state
      unsubscribeUserObj = onSnapshot(userRef, (snapshot) => {
        if (snapshot.exists()) {
          callback(snapshot.data() as UserProfile);
        } else {
          // Create initial code
          const ownCode = Math.random().toString(36).substring(2, 8).toUpperCase();
          const newProfile: UserProfile = {
            uid: fbUser.uid,
            email: fbUser.email,
            displayName: fbUser.displayName || fbUser.email?.split("@")[0] || "Sevgili",
            photoURL: fbUser.photoURL,
            partnerCode: ownCode,
            partnerUid: null,
            partnerEmail: null,
            partnerName: null,
            avatarId: "1"
          };
          setDoc(userRef, newProfile).catch(err => {
            handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
          });
          callback(newProfile);
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
      }
    };
  }
}

// Emulate simple authentication login or partner swap for mock mode
export function loginMockUser(uid: string) {
  localStorage.setItem("temp_active_uid", uid);
  window.dispatchEvent(new Event("twohearts_auth_switch"));
}

export async function loginWithGoogle() {
  if (isMockMode) {
    // Just swap active mock user in local storage
    const current = localStorage.getItem("temp_active_uid") || "user-emre";
    const next = current === "user-emre" ? "user-gokce" : "user-emre";
    loginMockUser(next);
    return;
  }
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    console.error("Auth provider login failure:", err);
  }
}

export async function loginWithEmail(email: string, password: string) {
  if (isMockMode) {
    const cleanEmail = email.trim().toLowerCase();
    const uid = cleanEmail.includes("gokce") ? "user-gokce" : "user-emre";
    loginMockUser(uid);
    return { success: true };
  }
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { success: true, user: userCredential.user };
  } catch (err: any) {
    console.error("Email login failure:", err);
    let message = "Giriş yaparken bir hata oluştu.";
    if (err.code === "auth/operation-not-allowed") {
      message = "E-posta ile giriş yöntemi henüz Firebase panelinizde etkinleştirilmemiş! Lütfen Firebase Console -> Authentication -> Sign-In Method sekmesinden 'Email/Password' seçeneğini aktif edin.";
    } else if (err.code === "auth/user-not-found" || err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
      message = "E-posta veya şifre hatalı.";
    } else if (err.code === "auth/invalid-email") {
      message = "Geçersiz e-posta formatı.";
    }
    throw new Error(message);
  }
}

export async function registerWithEmail(email: string, password: string, displayName: string) {
  if (isMockMode) {
    const randomUid = "user-" + Math.random().toString(36).substring(2, 8);
    loginMockUser(randomUid);
    return { success: true };
  }
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(userCredential.user, {
      displayName: displayName.trim()
    });
    return { success: true, user: userCredential.user };
  } catch (err: any) {
    console.error("Email registration failure:", err);
    let message = "Kayıt olurken bir hata oluştu.";
    if (err.code === "auth/operation-not-allowed") {
      message = "E-posta ile kayıt yöntemi henüz Firebase panelinizde etkinleştirilmemiş! Lütfen Firebase Console -> Authentication -> Sign-In Method sekmesinden 'Email/Password' seçeneğini aktif edin.";
    } else if (err.code === "auth/email-already-in-use") {
      message = "Bu e-posta adresi zaten kullanımda.";
    } else if (err.code === "auth/weak-password") {
      message = "Şifre çok zayıf (en az 6 karakter olmalıdır).";
    } else if (err.code === "auth/invalid-email") {
      message = "Geçersiz e-posta adresi.";
    }
    throw new Error(message);
  }
}

export async function handleSignOut() {
  if (isMockMode) {
    // Clear simulation
    localStorage.removeItem("temp_active_uid");
    window.dispatchEvent(new Event("twohearts_auth_switch"));
    return;
  }
  await signOut(auth);
}

// ----------------------------------------------------
// PROFILE & COUPLING OPERATIONS
// ----------------------------------------------------
export async function updateProfileDetails(profile: Partial<UserProfile>) {
  if (isMockMode) {
    const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
    const uid = localStorage.getItem("temp_active_uid") || "user-emre";
    if (users[uid]) {
      users[uid] = { ...users[uid], ...profile };
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
      window.dispatchEvent(new Event("twohearts_auth_switch"));
    }
    return;
  }
  
  if (!auth.currentUser) return;
  const userRef = doc(db, "users", auth.currentUser.uid);
  try {
    await updateDoc(userRef, profile);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
  }
}

export async function connectPartnerByCode(code: string): Promise<{ success: boolean; message: string }> {
  const normalizedCode = code.toUpperCase().trim();

  if (isMockMode) {
    const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
    const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
    
    // Find the partner profile holding this code
    const partnerProfile = Object.values(users).find(
      (u: any) => u.partnerCode === normalizedCode && u.uid !== activeUid
    ) as UserProfile | undefined;

    if (!partnerProfile) {
      return { success: false, message: "Geçersiz ortaklık kodu. Lütfen tekrar kontrol edin." };
    }

    // Bind both in Local Storage
    users[activeUid].partnerUid = partnerProfile.uid;
    users[activeUid].partnerEmail = partnerProfile.email;
    users[activeUid].partnerName = partnerProfile.displayName;

    users[partnerProfile.uid].partnerUid = activeUid;
    users[partnerProfile.uid].partnerEmail = users[activeUid].email;
    users[partnerProfile.uid].partnerName = users[activeUid].displayName;

    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
    window.dispatchEvent(new Event("twohearts_auth_switch"));
    
    return { success: true, message: "Bağlantı başarıyla kuruldu! 🤍" };
  }

  if (!auth.currentUser) {
    return { success: false, message: "Oturum açık değil." };
  }

  const currentUid = auth.currentUser.uid;

  try {
    // Find partner with matching code
    const usersColl = collection(db, "users");
    const q = query(usersColl, where("partnerCode", "==", normalizedCode));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return { success: false, message: "Geçersiz ortaklık kodu. Lütfen tekrar kontrol edin." };
    }

    const partnerDoc = querySnapshot.docs[0];
    const partnerData = partnerDoc.data() as UserProfile;

    if (partnerData.uid === currentUid) {
      return { success: false, message: "Kendi kodunuzu giremezsiniz!" };
    }

    if (partnerData.partnerUid && partnerData.partnerUid !== currentUid) {
      return { success: false, message: "Bu ortak zaten başka bir hesapla eşleşmiş durumda." };
    }

    // Bidirectional Link
    const myUserDoc = doc(db, "users", currentUid);
    const partnerUserDoc = doc(db, "users", partnerData.uid);

    // Update partner first
    await updateDoc(partnerUserDoc, {
      partnerUid: currentUid,
      partnerEmail: auth.currentUser.email || "",
      partnerName: auth.currentUser.displayName || auth.currentUser.email?.split("@")?.[0] || "Sevgili"
    });

    // Update me
    await updateDoc(myUserDoc, {
      partnerUid: partnerData.uid,
      partnerEmail: partnerData.email || "",
      partnerName: partnerData.displayName || "Sevgili"
    });

    return { success: true, message: "Bağlantı başarıyla kuruldu! 🤍" };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, "connectPartnerByCode");
    return { success: false, message: "Ortak bağlanırken hata oluştu." };
  }
}

// Uncouple partner connection
export async function discountPartnerConnection() {
  if (isMockMode) {
    const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
    const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
    const partnerUid = users[activeUid].partnerUid;

    if (partnerUid && users[partnerUid]) {
      users[partnerUid].partnerUid = null;
      users[partnerUid].partnerEmail = null;
      users[partnerUid].partnerName = null;
    }
    users[activeUid].partnerUid = null;
    users[activeUid].partnerEmail = null;
    users[activeUid].partnerName = null;

    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
    window.dispatchEvent(new Event("twohearts_auth_switch"));
    return;
  }

  if (!auth.currentUser) return;
  const currentUid = auth.currentUser.uid;
  try {
    const userRef = doc(db, "users", currentUid);
    const snap = await getDocs(query(collection(db, "users"), where("uid", "==", currentUid)));
    if (!snap.empty) {
      const myData = snap.docs[0].data() as UserProfile;
      const pUid = myData.partnerUid;

      if (pUid) {
        const pRef = doc(db, "users", pUid);
        await updateDoc(pRef, { partnerUid: null, partnerEmail: null, partnerName: null });
      }
      await updateDoc(userRef, { partnerUid: null, partnerEmail: null, partnerName: null });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, "discountPartnerConnection");
  }
}

// ----------------------------------------------------
// CO-EDITING NOTES & CHECKLIST
// ----------------------------------------------------
export function subscribeToNotes(callback: (notes: SharedNote[]) => void) {
  if (isMockMode) {
    const notesJson = localStorage.getItem(LOCAL_NOTES_KEY) || "[]";
    const notesList: SharedNote[] = JSON.parse(notesJson);
    callback(notesList);

    const handleNotesChange = () => {
      callback(JSON.parse(localStorage.getItem(LOCAL_NOTES_KEY) || "[]"));
    };
    window.addEventListener("twohearts_notes_edit", handleNotesChange);
    return () => window.removeEventListener("twohearts_notes_edit", handleNotesChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const creatorIds = profile.partnerUid ? [fbUser.uid, profile.partnerUid] : [fbUser.uid];

          const q = query(
            collection(db, "notes"),
            where("createdBy", "in", creatorIds)
          );

          unsubscribeStatus = onSnapshot(q, (snapshot) => {
            const allNotes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as SharedNote[];
            allNotes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(allNotes);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, "notes");
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function addSharedNote(noteProps: Omit<SharedNote, "id" | "createdAt" | "updatedAt" | "createdBy" | "createdByName">) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const creatorProfile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const notesList: SharedNote[] = JSON.parse(localStorage.getItem(LOCAL_NOTES_KEY) || "[]");
    const newNote: SharedNote = {
      ...noteProps,
      id: "note-" + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: activeUid,
      createdByName: creatorProfile.displayName || "Sevgili"
    };

    notesList.push(newNote);
    localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(notesList));
    window.dispatchEvent(new Event("twohearts_notes_edit"));
    
    // Send Notification
    await createAndSendNotification(
      "note",
      "create",
      "Yeni Bir Pano Notu 📝",
      `${creatorProfile.displayName || "Sevgili"} yeni bir ortak pano notu ekledi: "${noteProps.title}"`
    );
    return;
  }

  if (!auth.currentUser) return;
  const path = "notes";
  try {
    const senderName = auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili";
    const payload = {
      ...noteProps,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdBy: auth.currentUser.uid,
      createdByName: senderName
    };
    await addDoc(collection(db, path), payload);
    
    // Send Notification
    await createAndSendNotification(
      "note",
      "create",
      "Yeni Bir Pano Notu 📝",
      `${senderName} yeni bir ortak pano notu ekledi: "${noteProps.title}"`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedNote(id: string, updates: Partial<SharedNote>) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const creatorProfile = users[activeUid] || { displayName: "Sevgili" };
  const senderName = isMockMode 
    ? (creatorProfile.displayName || "Sevgili") 
    : (auth.currentUser?.displayName || auth.currentUser?.email?.split("@")[0] || "Sevgili");

  const isCompletedUpdate = updates.isCompleted !== undefined;
  const isTodoUpdate = updates.todoItems !== undefined;
  
  let notifTitle = "Not Güncellendi 📝";
  let notifMsg = `${senderName} ortak pano notunu güncelledi: "${updates.title || "Not"}"`;
  
  if (isCompletedUpdate) {
    notifTitle = updates.isCompleted ? "Bir Görev Tamamlandı! ✅" : "Bir Görev Geri Alındı 🔄";
    notifMsg = `${senderName} "${updates.title || "Yapılacak"}" notunun tamamlanma durumunu güncelledi.`;
  } else if (isTodoUpdate) {
    notifTitle = "Yapılacaklar Güncellendi 📝";
    notifMsg = `${senderName} ortak yapılacaklar listesini güncelledi.`;
  }

  if (isMockMode) {
    const notesList: SharedNote[] = JSON.parse(localStorage.getItem(LOCAL_NOTES_KEY) || "[]");
    const idx = notesList.findIndex(n => n.id === id);
    if (idx !== -1) {
      const existingNote = notesList[idx];
      notesList[idx] = { 
        ...existingNote, 
        ...updates, 
        updatedAt: new Date().toISOString() 
      };
      localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(notesList));
      window.dispatchEvent(new Event("twohearts_notes_edit"));
      
      // Send Notification
      const finalTitleValue = updates.title || existingNote.title || "Yapılacak";
      if (isCompletedUpdate) {
        notifMsg = `${senderName} "${finalTitleValue}" notunun tamamlanma durumunu güncelledi.`;
      } else if (!isTodoUpdate) {
        notifMsg = `${senderName} ortak pano notunu güncelledi: "${finalTitleValue}"`;
      }
      await createAndSendNotification("note", "update", notifTitle, notifMsg);
    }
    return;
  }

  const path = `notes/${id}`;
  try {
    const docRef = doc(db, "notes", id);
    await updateDoc(docRef, {
      ...updates,
      updatedAt: new Date().toISOString()
    });
    
    // Send Notification
    await createAndSendNotification("note", "update", notifTitle, notifMsg);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedNote(id: string) {
  if (isMockMode) {
    const notesList: SharedNote[] = JSON.parse(localStorage.getItem(LOCAL_NOTES_KEY) || "[]");
    const filtered = notesList.filter(n => n.id !== id);
    localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(filtered));
    window.dispatchEvent(new Event("twohearts_notes_edit"));
    return;
  }

  const path = `notes/${id}`;
  try {
    await deleteDoc(doc(db, "notes", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// DIARY & MEMORIES WITH BASE64 PHOTOS
// ----------------------------------------------------
export function subscribeToDiaries(callback: (diaries: DiaryEntry[]) => void) {
  if (isMockMode) {
    const diariesList: DiaryEntry[] = JSON.parse(localStorage.getItem(LOCAL_DIARIES_KEY) || "[]");
    // Sort descending by createdAt
    diariesList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(diariesList);

    const handleDiariesChange = () => {
      const currentList: DiaryEntry[] = JSON.parse(localStorage.getItem(LOCAL_DIARIES_KEY) || "[]");
      currentList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(currentList);
    };
    window.addEventListener("twohearts_diaries_edit", handleDiariesChange);
    return () => window.removeEventListener("twohearts_diaries_edit", handleDiariesChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const creatorIds = profile.partnerUid ? [fbUser.uid, profile.partnerUid] : [fbUser.uid];

          const q = query(
            collection(db, "diaries"),
            where("createdBy", "in", creatorIds)
          );

          unsubscribeStatus = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as DiaryEntry[];
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(list);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, "diaries");
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function addDiaryEntry(entry: Omit<DiaryEntry, "id" | "createdAt" | "createdBy" | "createdByName">) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const creatorProfile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const diariesList: DiaryEntry[] = JSON.parse(localStorage.getItem(LOCAL_DIARIES_KEY) || "[]");
    const newEntry: DiaryEntry = {
      ...entry,
      id: "diary-" + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
      createdBy: activeUid,
      createdByName: creatorProfile.displayName || "Sevgili"
    };

    diariesList.push(newEntry);
    localStorage.setItem(LOCAL_DIARIES_KEY, JSON.stringify(diariesList));
    window.dispatchEvent(new Event("twohearts_diaries_edit"));

    // Send Notification
    await createAndSendNotification(
      "diary",
      "create",
      "Yeni Günlük Yazısı 📖",
      `${creatorProfile.displayName || "Sevgili"} aşk günlüğümüze yeni bir sayfa ekledi: "${entry.title}"`
    );
    return;
  }

  if (!auth.currentUser) return;
  const path = "diaries";
  try {
    const senderName = auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili";
    const payload = {
      ...entry,
      createdAt: new Date().toISOString(),
      createdBy: auth.currentUser.uid,
      createdByName: senderName
    };
    await addDoc(collection(db, path), payload);

    // Send Notification
    await createAndSendNotification(
      "diary",
      "create",
      "Yeni Günlük Yazısı 📖",
      `${senderName} aşk günlüğümüze yeni bir sayfa ekledi: "${entry.title}"`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDiaryEntry(id: string) {
  if (isMockMode) {
    const diariesList: DiaryEntry[] = JSON.parse(localStorage.getItem(LOCAL_DIARIES_KEY) || "[]");
    const filtered = diariesList.filter(d => d.id !== id);
    localStorage.setItem(LOCAL_DIARIES_KEY, JSON.stringify(filtered));
    window.dispatchEvent(new Event("twohearts_diaries_edit"));
    return;
  }

  const path = `diaries/${id}`;
  try {
    await deleteDoc(doc(db, "diaries", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// LIVE STATUS UPDATES
// ----------------------------------------------------
export function subscribeToStatusUpdates(callback: (statuses: Record<string, StatusUpdate>) => void) {
  if (isMockMode) {
    const fetchAndCallback = () => {
      const statuses: Record<string, StatusUpdate> = JSON.parse(localStorage.getItem(LOCAL_STATUS_KEY) || "{}");
      callback(statuses);
    };

    fetchAndCallback();
    const handleStatusChange = () => {
      fetchAndCallback();
    };
    window.addEventListener("twohearts_status_edit", handleStatusChange);
    return () => window.removeEventListener("twohearts_status_edit", handleStatusChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const uids = profile.partnerUid ? [fbUser.uid, profile.partnerUid] : [fbUser.uid];

          const q = query(
            collection(db, "statuses"),
            where("uid", "in", uids)
          );

          unsubscribeStatus = onSnapshot(q, (snapshot) => {
            const records: Record<string, StatusUpdate> = {};
            snapshot.docs.forEach(doc => {
              records[doc.id] = doc.data() as StatusUpdate;
            });
            callback(records);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, "statuses");
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function updateActivityStatus(status: { activity: string; activityEmoji: string; customStatus?: string }) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const profile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const statuses: Record<string, StatusUpdate> = JSON.parse(localStorage.getItem(LOCAL_STATUS_KEY) || "{}");
    statuses[activeUid] = {
      uid: activeUid,
      displayName: profile.displayName || "Sevgili",
      activity: status.activity,
      activityEmoji: status.activityEmoji,
      customStatus: status.customStatus,
      updatedAt: new Date().toISOString()
    };

    localStorage.setItem(LOCAL_STATUS_KEY, JSON.stringify(statuses));
    window.dispatchEvent(new Event("twohearts_status_edit"));

    // Send Notification
    await createAndSendNotification(
      "status",
      "update",
      "Durum Güncellemesi 📱",
      `${profile.displayName || "Sevgili"} durumunu güncelledi: ${status.activityEmoji} ${status.activity}`
    );
    return;
  }

  if (!auth.currentUser) return;
  const path = `statuses/${auth.currentUser.uid}`;
  try {
    const senderName = auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili";
    await setDoc(doc(db, "statuses", auth.currentUser.uid), {
      uid: auth.currentUser.uid,
      displayName: senderName,
      activity: status.activity,
      activityEmoji: status.activityEmoji,
      customStatus: status.customStatus || "",
      updatedAt: new Date().toISOString()
    });

    // Send Notification
    await createAndSendNotification(
      "status",
      "update",
      "Durum Güncellemesi 📱",
      `${senderName} durumunu güncelledi: ${status.activityEmoji} ${status.activity}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ----------------------------------------------------
// DAILY COUPLE QUIZZES
// ----------------------------------------------------
export function subscribeToQuiz(dateId: string, callback: (quiz: DailyQuiz | null) => void) {
  if (isMockMode) {
    const quizzes: Record<string, DailyQuiz> = JSON.parse(localStorage.getItem(LOCAL_QUIZ_KEY) || "{}");
    const quiz = quizzes[dateId] || quizzes["init-quiz"] || null;
    callback(quiz);

    const handleQuizChange = () => {
      const currentQuizzes: Record<string, DailyQuiz> = JSON.parse(localStorage.getItem(LOCAL_QUIZ_KEY) || "{}");
      callback(currentQuizzes[dateId] || currentQuizzes["init-quiz"] || null);
    };
    window.addEventListener("twohearts_quiz_edit", handleQuizChange);
    return () => window.removeEventListener("twohearts_quiz_edit", handleQuizChange);
  } else {
    const quizDocRef = doc(db, "quizzes", dateId);
    const unsubscribe = onSnapshot(quizDocRef, (snapshot) => {
      if (snapshot.exists()) {
        callback(snapshot.data() as DailyQuiz);
      } else {
        callback(null);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `quizzes/${dateId}`);
    });
    return unsubscribe;
  }
}

export async function submitQuizAnswer(dateId: string, question: string, text: string) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const profile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const quizzes: Record<string, DailyQuiz> = JSON.parse(localStorage.getItem(LOCAL_QUIZ_KEY) || "{}");
    if (!quizzes[dateId]) {
      quizzes[dateId] = {
        id: dateId,
        question: question,
        answers: {}
      };
    }
    quizzes[dateId].answers[activeUid] = {
      text,
      submittedAt: new Date().toISOString()
    };

    localStorage.setItem(LOCAL_QUIZ_KEY, JSON.stringify(quizzes));
    window.dispatchEvent(new Event("twohearts_quiz_edit"));

    // Send Notification
    await createAndSendNotification(
      "quiz",
      "answer",
      "Günün Keşfi Cevaplandı ❓",
      `${profile.displayName || "Sevgili"} bugünün ilişkiler sorusunu cevapladı! Enfes cevabını görmek için hemen tıkla.`
    );
    return;
  }

  if (!auth.currentUser) return;
  const path = `quizzes/${dateId}`;
  try {
    const senderName = auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili";
    const quizDocRef = doc(db, "quizzes", dateId);
    
    // Check if quiz doc exists first, if not create it
    const snap = await getDocs(query(collection(db, "quizzes"), where("id", "==", dateId)));
    
    const basePayload = snap.empty ? { id: dateId, question, answers: {} } : snap.docs[0].data() as DailyQuiz;
    
    const updatedAnswers = {
      ...basePayload.answers,
      [auth.currentUser.uid]: {
        text,
        submittedAt: new Date().toISOString()
      }
    };

    await setDoc(quizDocRef, {
      id: dateId,
      question,
      answers: updatedAnswers
    });

    // Send Notification
    await createAndSendNotification(
      "quiz",
      "answer",
      "Günün Keşfi Cevaplandı ❓",
      `${senderName} bugünün ilişkiler sorusunu cevapladı! Enfes cevabını görmek için hemen tıkla.`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ----------------------------------------------------
// SHARED PHOTO ALBUM
// ----------------------------------------------------
export function subscribeToPhotos(callback: (photos: PhotoAlbumEntry[]) => void) {
  if (isMockMode) {
    const photosList: PhotoAlbumEntry[] = JSON.parse(localStorage.getItem(LOCAL_PHOTOS_KEY) || "[]");
    photosList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(photosList);

    const handlePhotosChange = () => {
      const currentList: PhotoAlbumEntry[] = JSON.parse(localStorage.getItem(LOCAL_PHOTOS_KEY) || "[]");
      currentList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(currentList);
    };
    window.addEventListener("twohearts_photos_edit", handlePhotosChange);
    return () => window.removeEventListener("twohearts_photos_edit", handlePhotosChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const creatorIds = profile.partnerUid ? [fbUser.uid, profile.partnerUid] : [fbUser.uid];

          const q = query(
            collection(db, "photos"),
            where("createdBy", "in", creatorIds)
          );

          unsubscribeStatus = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as PhotoAlbumEntry[];
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(list);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, "photos");
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function addPhotoEntry(entry: Omit<PhotoAlbumEntry, "id" | "createdAt" | "createdBy" | "createdByName">) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const creatorProfile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const photosList: PhotoAlbumEntry[] = JSON.parse(localStorage.getItem(LOCAL_PHOTOS_KEY) || "[]");
    const newEntry: PhotoAlbumEntry = {
      ...entry,
      id: "photo-" + Math.random().toString(36).substring(2, 9),
      createdAt: new Date().toISOString(),
      createdBy: activeUid,
      createdByName: creatorProfile.displayName || "Sevgili"
    };

    photosList.push(newEntry);
    localStorage.setItem(LOCAL_PHOTOS_KEY, JSON.stringify(photosList));
    window.dispatchEvent(new Event("twohearts_photos_edit"));

    // Send Notification
    await createAndSendNotification(
      "photo",
      "create",
      "Anı Albümüne Yeni Fotoğraf 📸",
      `${creatorProfile.displayName || "Sevgili"} ortak albüme yeni bir anı fotoğrafı ekledi: "${entry.title}"`
    );
    return;
  }

  if (!auth.currentUser) return;
  const path = "photos";
  try {
    const senderName = auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili";
    const payload = {
      ...entry,
      createdAt: new Date().toISOString(),
      createdBy: auth.currentUser.uid,
      createdByName: senderName
    };
    await addDoc(collection(db, path), payload);

    // Send Notification
    await createAndSendNotification(
      "photo",
      "create",
      "Anı Albümüne Yeni Fotoğraf 📸",
      `${senderName} ortak albüme yeni bir anı fotoğrafı ekledi: "${entry.title}"`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePhotoEntry(id: string) {
  if (isMockMode) {
    const photosList: PhotoAlbumEntry[] = JSON.parse(localStorage.getItem(LOCAL_PHOTOS_KEY) || "[]");
    const filtered = photosList.filter(p => p.id !== id);
    localStorage.setItem(LOCAL_PHOTOS_KEY, JSON.stringify(filtered));
    window.dispatchEvent(new Event("twohearts_photos_edit"));
    return;
  }

  const path = `photos/${id}`;
  try {
    await deleteDoc(doc(db, "photos", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// LOCATION SHARING
// ----------------------------------------------------
export function subscribeToLocations(callback: (locations: Record<string, UserLocation>) => void) {
  if (isMockMode) {
    const fetchAndCallback = () => {
      const locations: Record<string, UserLocation> = JSON.parse(localStorage.getItem(LOCAL_LOCATIONS_KEY) || "{}");
      callback(locations);
    };

    fetchAndCallback();
    const handleLocationChange = () => {
      fetchAndCallback();
    };
    window.addEventListener("twohearts_locations_edit", handleLocationChange);
    return () => window.removeEventListener("twohearts_locations_edit", handleLocationChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const uids = profile.partnerUid ? [fbUser.uid, profile.partnerUid] : [fbUser.uid];

          const q = query(
            collection(db, "locations"),
            where("uid", "in", uids)
          );

          unsubscribeStatus = onSnapshot(q, (snapshot) => {
            const records: Record<string, UserLocation> = {};
            snapshot.docs.forEach(doc => {
              records[doc.id] = doc.data() as UserLocation;
            });
            callback(records);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, "locations");
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function updateUserLocation(lat: number, lng: number, isSharing: boolean) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const profile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const locations: Record<string, UserLocation> = JSON.parse(localStorage.getItem(LOCAL_LOCATIONS_KEY) || "{}");
    locations[activeUid] = {
      uid: activeUid,
      displayName: profile.displayName || "Sevgili",
      latitude: lat,
      longitude: lng,
      isSharing: isSharing,
      updatedAt: new Date().toISOString()
    };

    localStorage.setItem(LOCAL_LOCATIONS_KEY, JSON.stringify(locations));
    window.dispatchEvent(new Event("twohearts_locations_edit"));
    return;
  }

  if (!auth.currentUser) return;
  const path = `locations/${auth.currentUser.uid}`;
  try {
    await setDoc(doc(db, "locations", auth.currentUser.uid), {
      uid: auth.currentUser.uid,
      displayName: auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili",
      latitude: lat,
      longitude: lng,
      isSharing: isSharing,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateLocationConsent(isSharing: boolean) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const profile = users[activeUid] || { displayName: "Sevgili" };

  if (isMockMode) {
    const locations: Record<string, UserLocation> = JSON.parse(localStorage.getItem(LOCAL_LOCATIONS_KEY) || "{}");
    if (!locations[activeUid]) {
      locations[activeUid] = {
        uid: activeUid,
        displayName: profile.displayName || "Sevgili",
        latitude: 40.9902,
        longitude: 29.0232,
        isSharing: isSharing,
        updatedAt: new Date().toISOString()
      };
    } else {
      locations[activeUid].isSharing = isSharing;
      locations[activeUid].updatedAt = new Date().toISOString();
    }
    localStorage.setItem(LOCAL_LOCATIONS_KEY, JSON.stringify(locations));
    window.dispatchEvent(new Event("twohearts_locations_edit"));
    return;
  }

  if (!auth.currentUser) return;
  const path = `locations/${auth.currentUser.uid}`;
  try {
    const docRef = doc(db, "locations", auth.currentUser.uid);
    const snap = await getDocFromServer(docRef).catch(() => null);
    
    if (snap && snap.exists()) {
      await updateDoc(docRef, {
        isSharing: isSharing,
        updatedAt: new Date().toISOString()
      });
    } else {
      await setDoc(docRef, {
        uid: auth.currentUser.uid,
        displayName: auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili",
        latitude: 40.9902,
        longitude: 29.0232,
        isSharing: isSharing,
        updatedAt: new Date().toISOString()
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ----------------------------------------------------
// VOICE MESSAGES
// ----------------------------------------------------
export function subscribeToVoices(callback: (voices: VoiceMessage[]) => void) {
  if (isMockMode) {
    const fetchList = () => {
      const list: VoiceMessage[] = JSON.parse(localStorage.getItem(LOCAL_VOICES_KEY) || "[]");
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(list);
    };

    fetchList();
    const handleVoicesChange = () => fetchList();
    window.addEventListener("twohearts_voices_edit", handleVoicesChange);
    return () => window.removeEventListener("twohearts_voices_edit", handleVoicesChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const creatorIds = profile.partnerUid ? [fbUser.uid, profile.partnerUid] : [fbUser.uid];

          const q = query(
            collection(db, "voices"),
            where("createdBy", "in", creatorIds)
          );

          unsubscribeStatus = onSnapshot(q, (snapshot) => {
            const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as VoiceMessage[];
            list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(list);
          }, (error) => {
            handleFirestoreError(error, OperationType.LIST, "voices");
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function addVoiceMessage(audioData: string, title: string, duration: number) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const creatorProfile = users[activeUid] || { displayName: "Sevgili" };

  const finalTitle = title.trim() || "Sesli Not 🎙️";

  if (isMockMode) {
    const list: VoiceMessage[] = JSON.parse(localStorage.getItem(LOCAL_VOICES_KEY) || "[]");
    const newEntry: VoiceMessage = {
      id: "voice-" + Math.random().toString(36).substring(2, 9),
      audioData,
      title: finalTitle,
      duration,
      createdAt: new Date().toISOString(),
      createdBy: activeUid,
      createdByName: creatorProfile.displayName || "Sevgili"
    };

    list.push(newEntry);
    localStorage.setItem(LOCAL_VOICES_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event("twohearts_voices_edit"));

    // Send Notification
    await createAndSendNotification(
      "voice",
      "create",
      "Yeni Sesli Mesaj 🎙️",
      `${creatorProfile.displayName || "Sevgili"} sana sesli bir not bıraktı: "${finalTitle}"`
    );
    return;
  }

  if (!auth.currentUser) return;
  const path = "voices";
  try {
    const senderName = auth.currentUser.displayName || auth.currentUser.email?.split("@")[0] || "Sevgili";
    const payload = {
      audioData,
      title: finalTitle,
      duration,
      createdAt: new Date().toISOString(),
      createdBy: auth.currentUser.uid,
      createdByName: senderName
    };
    await addDoc(collection(db, path), payload);

    // Send Notification
    await createAndSendNotification(
      "voice",
      "create",
      "Yeni Sesli Mesaj 🎙️",
      `${senderName} sana sesli bir not bıraktı: "${finalTitle}"`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteVoiceMessage(id: string) {
  if (isMockMode) {
    const list: VoiceMessage[] = JSON.parse(localStorage.getItem(LOCAL_VOICES_KEY) || "[]");
    const filtered = list.filter(v => v.id !== id);
    localStorage.setItem(LOCAL_VOICES_KEY, JSON.stringify(filtered));
    window.dispatchEvent(new Event("twohearts_voices_edit"));
    return;
  }

  const path = `voices/${id}`;
  try {
    await deleteDoc(doc(db, "voices", id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ----------------------------------------------------
// SHARED MUSIC STREAMING
// ----------------------------------------------------
export function subscribeToMusicState(callback: (state: SharedMusicState) => void) {
  if (isMockMode) {
    const fetchState = () => {
      const state: SharedMusicState = JSON.parse(localStorage.getItem(LOCAL_MUSIC_STATE_KEY) || "{}");
      callback(state);
    };

    fetchState();
    const handleMusicChange = () => fetchState();
    window.addEventListener("twohearts_music_edit", handleMusicChange);
    return () => window.removeEventListener("twohearts_music_edit", handleMusicChange);
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    let unsubscribeUserObj: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (unsubscribeUserObj) {
        unsubscribeUserObj();
        unsubscribeUserObj = null;
      }

      if (!fbUser) return;

      const userRef = doc(db, "users", fbUser.uid);
      unsubscribeUserObj = onSnapshot(userRef, (userSnap) => {
        if (unsubscribeStatus) {
          unsubscribeStatus();
          unsubscribeStatus = null;
        }

        if (userSnap.exists()) {
          const profile = userSnap.data() as UserProfile;
          const roomId = profile.partnerUid 
            ? (fbUser.uid < profile.partnerUid ? `${fbUser.uid}_${profile.partnerUid}` : `${profile.partnerUid}_${fbUser.uid}`)
            : fbUser.uid;

          const docRef = doc(db, "music", roomId);
          unsubscribeStatus = onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
              callback(docSnap.data() as SharedMusicState);
            } else {
              // Feed initial fallback state if document doesn't exist yet
              callback({
                currentSongId: "track-1",
                isPlaying: false,
                playbackPosition: 0,
                lastUpdated: new Date().toISOString(),
                updatedBy: "system"
              });
            }
          }, (error) => {
            handleFirestoreError(error, OperationType.GET, `music/${roomId}`);
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${fbUser.uid}`);
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeUserObj) unsubscribeUserObj();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function updateMusicState(partialState: Partial<SharedMusicState>) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";

  if (isMockMode) {
    const currentState: SharedMusicState = JSON.parse(localStorage.getItem(LOCAL_MUSIC_STATE_KEY) || "{}");
    const newState: SharedMusicState = {
      ...currentState,
      ...partialState,
      lastUpdated: new Date().toISOString(),
      updatedBy: activeUid
    };

    localStorage.setItem(LOCAL_MUSIC_STATE_KEY, JSON.stringify(newState));
    window.dispatchEvent(new Event("twohearts_music_edit"));
    return;
  }

  if (!auth.currentUser) return;
  const currentUid = auth.currentUser.uid;
  try {
    const userRef = doc(db, "users", currentUid);
    const userSnap = await getDoc(userRef);
    let roomId = currentUid;
    if (userSnap.exists()) {
      const profile = userSnap.data() as UserProfile;
      if (profile.partnerUid) {
        roomId = currentUid < profile.partnerUid ? `${currentUid}_${profile.partnerUid}` : `${profile.partnerUid}_${currentUid}`;
      }
    }

    const docRef = doc(db, "music", roomId);
    const payload = {
      ...partialState,
      lastUpdated: new Date().toISOString(),
      updatedBy: currentUid
    };
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `music/roomId`);
  }
}

// ----------------------------------------------------
// REALTIME NOTIFICATIONS
// ----------------------------------------------------
const LOCAL_NOTIFICATIONS_KEY = "twohearts_notifications";

export function subscribeToNotifications(callback: (notifications: AppNotification[]) => void) {
  if (isMockMode) {
    const fetchList = () => {
      const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
      const list: AppNotification[] = JSON.parse(localStorage.getItem(LOCAL_NOTIFICATIONS_KEY) || "[]");
      const userNotifications = list.filter(n => n.recipientId === activeUid);
      userNotifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(userNotifications);
    };

    fetchList();
    const handleNotifChange = () => fetchList();
    window.addEventListener("twohearts_notifications_edit", handleNotifChange);
    window.addEventListener("twohearts_auth_switch", handleNotifChange);
    return () => {
      window.removeEventListener("twohearts_notifications_edit", handleNotifChange);
      window.removeEventListener("twohearts_auth_switch", handleNotifChange);
    };
  } else {
    let unsubscribeStatus: (() => void) | null = null;
    const unsubscribeAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubscribeStatus) {
        unsubscribeStatus();
        unsubscribeStatus = null;
      }
      if (!fbUser) {
        callback([]);
        return;
      }

      const q = query(
        collection(db, "notifications"),
        where("recipientId", "==", fbUser.uid)
      );

      unsubscribeStatus = onSnapshot(q, (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as AppNotification[];
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        callback(list);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, "notifications");
      });
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeStatus) unsubscribeStatus();
    };
  }
}

export async function createAndSendNotification(
  type: AppNotification['type'],
  action: string,
  title: string,
  message: string
) {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  const users = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || "{}");
  const creatorProfile = users[activeUid] || { displayName: "Sevgili", partnerUid: null };

  if (isMockMode) {
    const partnerUid = creatorProfile.partnerUid;
    if (!partnerUid) return;

    const list: AppNotification[] = JSON.parse(localStorage.getItem(LOCAL_NOTIFICATIONS_KEY) || "[]");
    const newNotif: AppNotification = {
      id: "notif-" + Math.random().toString(36).substring(2, 9),
      senderId: activeUid,
      senderName: creatorProfile.displayName || "Sevgili",
      recipientId: partnerUid,
      type,
      action,
      title,
      message,
      isRead: false,
      createdAt: new Date().toISOString()
    };
    list.push(newNotif);
    localStorage.setItem(LOCAL_NOTIFICATIONS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event("twohearts_notifications_edit"));
    return;
  }

  if (!auth.currentUser) return;
  try {
    const currentUid = auth.currentUser.uid;
    const userRef = doc(db, "users", currentUid);
    const userSnap = await getDocFromServer(userRef).catch(() => null);
    if (userSnap && userSnap.exists()) {
      const profile = userSnap.data() as UserProfile;
      const partnerUid = profile.partnerUid;
      if (!partnerUid) return;

      const payload = {
        senderId: currentUid,
        senderName: profile.displayName || "Sevgili",
        recipientId: partnerUid,
        type,
        action,
        title,
        message,
        isRead: false,
        createdAt: new Date().toISOString()
      };
      await addDoc(collection(db, "notifications"), payload);
    }
  } catch (error) {
    console.warn("Failed to send notification:", error);
  }
}

export async function markNotificationAsRead(id: string) {
  if (isMockMode) {
    const list: AppNotification[] = JSON.parse(localStorage.getItem(LOCAL_NOTIFICATIONS_KEY) || "[]");
    const idx = list.findIndex(n => n.id === id);
    if (idx !== -1) {
      list[idx].isRead = true;
      localStorage.setItem(LOCAL_NOTIFICATIONS_KEY, JSON.stringify(list));
      window.dispatchEvent(new Event("twohearts_notifications_edit"));
    }
    return;
  }

  try {
    await updateDoc(doc(db, "notifications", id), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function clearAllNotifications() {
  const activeUid = localStorage.getItem("temp_active_uid") || "user-emre";
  if (isMockMode) {
    const list: AppNotification[] = JSON.parse(localStorage.getItem(LOCAL_NOTIFICATIONS_KEY) || "[]");
    const remaining = list.filter(n => n.recipientId !== activeUid);
    localStorage.setItem(LOCAL_NOTIFICATIONS_KEY, JSON.stringify(remaining));
    window.dispatchEvent(new Event("twohearts_notifications_edit"));
    return;
  }

  try {
    const q = query(collection(db, "notifications"), where("recipientId", "==", auth.currentUser.uid));
    const snap = await getDocs(q);
    const promises = snap.docs.map(d => deleteDoc(d.ref));
    await Promise.all(promises);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, "notifications");
  }
}



