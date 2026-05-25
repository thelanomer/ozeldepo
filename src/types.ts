export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  partnerCode: string; // The user's own link code (e.g., "A3E1FC")
  partnerUid: string | null; // Uid of linked partner
  partnerEmail: string | null;
  partnerName: string | null;
  avatarId?: string; // custom chosen avatar index or character model
}

export interface DiaryEntry {
  id: string;
  title: string;
  content: string;
  mood: string;       // emoji/mood label (e.g., "😊 Mutlu", "😴 Yorgun")
  category: string;   // e.g., "Date", "Günlük", "Güzel An", "Sürpriz"
  imageUrl?: string;  // compressed base64 image data
  createdAt: string;  // ISO string
  createdBy: string;  // userId
  createdByName: string;
}

export interface SharedNote {
  id: string;
  title: string;
  content: string;
  isCompleted?: boolean;
  isPinned?: boolean;
  color?: string;     // custom card background color/theme
  createdAt: string;  // ISO string
  updatedAt: string;  // ISO string
  createdBy: string;  // userId
  createdByName: string;
  todoItems?: TodoItem[];
}

export interface TodoItem {
  id: string;
  text: string;
  isDone: boolean;
}

export interface StatusUpdate {
  uid: string;
  displayName: string;
  activity: string;   // What they are doing, e.g. "Ders Çalışıyor", "Uykuda", "Yolda"
  activityEmoji: string;
  customStatus?: string; // custom notes e.g. "Seni Çok Özledim!"
  updatedAt: string;  // ISO string
}

export interface DailyQuiz {
  id: string;         // formatted YYYY-MM-DD
  question: string;   // Gemini generated daily relationship question
  answers: {
    [uid: string]: {
      text: string;
      submittedAt: string;
    };
  };
}

export interface AIAdvisorMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  createdAt: string;
}

export interface LoveAssistantRequest {
  prompt: string;
  context?: string;
  mood?: string;       // e.g. romantic, funny, poetic, apologetic
}

export interface LoveAssistantResponse {
  suggestions: string[];
}

export interface PhotoAlbumEntry {
  id: string;
  title: string;
  imageUrl: string;   // compressed base64 image data
  createdAt: string;  // ISO string
  createdBy: string;  // userId
  createdByName: string;
}

export interface UserLocation {
  uid: string;
  displayName: string;
  latitude: number;
  longitude: number;
  isSharing: boolean; // individual consent state
  updatedAt: string;  // ISO string
}

export interface VoiceMessage {
  id: string;
  audioData: string;  // base64 encoded audio string
  title: string;      // custom voice note label
  duration: number;   // in seconds
  createdAt: string;  // ISO string
  createdBy: string;  // userId
  createdByName: string;
}

export interface SharedMusicState {
  currentSongId: string;
  isPlaying: boolean;
  playbackPosition: number; // in seconds
  lastUpdated: string;      // ISO string
  updatedBy: string;        // userId
  forceSyncTrigger?: number;
}

export interface AppNotification {
  id: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  type: 'note' | 'diary' | 'status' | 'quiz' | 'photo' | 'location' | 'voice' | 'music' | 'general';
  action: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}


