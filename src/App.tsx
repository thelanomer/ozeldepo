import React, { useState, useEffect } from "react";
import { 
  subscribeToAuth, 
  subscribeToStatusUpdates, 
  updateActivityStatus, 
  handleSignOut, 
  loginWithGoogle, 
  loginWithEmail,
  registerWithEmail,
  isMockMode,
  loginMockUser,
  subscribeToNotifications,
  markNotificationAsRead,
  clearAllNotifications,
  createAndSendNotification
} from "./firebase";
import { UserProfile, StatusUpdate, AppNotification } from "./types";
import JournalTab from "./components/JournalTab";
import NotesTab from "./components/NotesTab";
import QuizTab from "./components/QuizTab";
import ProfileSettings from "./components/ProfileSettings";
import PhotoAlbumTab from "./components/PhotoAlbumTab";
import LocationSharingTab from "./components/LocationSharingTab";
import AudioSyncTab from "./components/AudioSyncTab";
import { 
  Heart, 
  BookOpen, 
  StickyNote, 
  Sparkles, 
  User, 
  LogOut, 
  MessageCircle, 
  Clock, 
  Send,
  PenTool,
  Copy,
  Check,
  Zap,
  Coffee,
  Book,
  Moon,
  Compass,
  Smile,
  Image,
  MapPin,
  Map,
  AudioLines,
  Bell,
  Trash2,
  CheckCheck
} from "lucide-react";

// List of predefined activities for quick status picker
const ACTIVITIES = [
  { label: "Ders Çalışıyor", emoji: "📚" },
  { label: "Kahve İçiyor", emoji: "☕" },
  { label: "Uykuda", emoji: "😴" },
  { label: "Müzik Dinliyor", emoji: "🎵" },
  { label: "Yolda", emoji: "🚶‍♂️" },
  { label: "Film İzliyor", emoji: "🎬" },
  { label: "Seni Düşünüyor", emoji: "💭" },
  { label: "Meşgul", emoji: "🤫" }
];

const getNotificationIcon = (type: string) => {
  switch (type) {
    case "note":
      return <StickyNote className="w-4 h-4 text-emerald-400" />;
    case "diary":
      return <BookOpen className="w-4 h-4 text-amber-400" />;
    case "status":
      return <Smile className="w-4 h-4 text-sky-400" />;
    case "quiz":
      return <Sparkles className="w-4 h-4 text-fuchsia-400" />;
    case "photo":
      return <Image className="w-4 h-4 text-rose-400" />;
    case "voice":
      return <AudioLines className="w-4 h-4 text-teal-400" />;
    case "location":
      return <MapPin className="w-4 h-4 text-indigo-400" />;
    default:
      return <Heart className="w-4 h-4 text-rose-450 fill-rose-500/20" />;
  }
};

const formatTimeAgo = (dateStr: string) => {
  if (!dateStr) return "Şimdi";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHrs = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHrs / 24);

  if (diffMins < 1) return "Şimdi";
  if (diffMins < 60) return `${diffMins} dk önce`;
  if (diffHrs < 24) return `${diffHrs} saat önce`;
  return `${diffDays} gün önce`;
};

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  
  // Email-based Authentication States
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authDisplayName, setAuthDisplayName] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [statuses, setStatuses] = useState<Record<string, StatusUpdate>>({});
  const [activeTab, setActiveTab] = useState<"board" | "journal" | "quiz" | "coach" | "profile" | "album" | "location" | "audio">("board");
  
  // Realtime Notifications State
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotificationsDropdown, setShowNotificationsDropdown] = useState(false);
  const [activeToast, setActiveToast] = useState<AppNotification | null>(null);

  // Quick status update states
  const [selectedActivity, setSelectedActivity] = useState(ACTIVITIES[0]);
  const [customStatusText, setCustomStatusText] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [showStatusSuccess, setShowStatusSuccess] = useState(false);

  // Gemini Love Coach State
  const [chatMessages, setChatMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([
    { role: "assistant", content: "Merhaba! Ben sizin yapay zekalı Aşk Koçunuzum. İlişkinizi daha da renklendirecek date fikirleri, mektup önerileri veya iletişim tüyoları almak için bana dilediğinizi yazabilirsiniz! 🤍" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isSendingToCoach, setIsSendingToCoach] = useState(false);

  // Letter Helper tools (within Love Coach)
  const [letterPrompt, setLetterPrompt] = useState("");
  const [letterMood, setLetterMood] = useState("Romantik");
  const [letterSuggestions, setLetterSuggestions] = useState<string[]>([]);
  const [isGeneratingLetters, setIsGeneratingLetters] = useState(false);
  const [copiedLetterIndex, setCopiedLetterIndex] = useState<number | null>(null);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    if (!authEmail || !authPassword) {
      setAuthError("Lütfen tüm alanları doldurunuz.");
      setAuthLoading(false);
      return;
    }

    if (authMode === "register" && !authDisplayName.trim()) {
      setAuthError("Lütfen bir isim veya takma ad giriniz.");
      setAuthLoading(false);
      return;
    }

    try {
      if (authMode === "login") {
        await loginWithEmail(authEmail, authPassword);
      } else {
        await registerWithEmail(authEmail, authPassword, authDisplayName);
      }
    } catch (err: any) {
      setAuthError(err.message || "Bir sorun oluştu.");
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    // Auth subscription to handle session + link profile metadata
    const authUnsub = subscribeToAuth((profile) => {
      setUser(profile);
    });

    // Real-time status update subscription
    const statusUnsub = subscribeToStatusUpdates((records) => {
      setStatuses(records);
    });

    // Real-time notifications subscription
    const notificationsUnsub = subscribeToNotifications((records) => {
      setNotifications(records);
      
      // Real-time notification toast/alerts
      const lastNotif = records[0];
      if (lastNotif && !lastNotif.isRead) {
        const diffMs = Date.now() - new Date(lastNotif.createdAt).getTime();
        if (diffMs < 8000) {
          setActiveToast(lastNotif);
          const t = setTimeout(() => {
            setActiveToast(null);
          }, 5000);
          return () => clearTimeout(t);
        }
      }
    });

    return () => {
      authUnsub && authUnsub();
      statusUnsub && statusUnsub();
      notificationsUnsub && notificationsUnsub();
    };
  }, []);

  // Update Status Action Handler
  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingStatus(true);
    try {
      await updateActivityStatus({
        activity: selectedActivity.label,
        activityEmoji: selectedActivity.emoji,
        customStatus: customStatusText.trim() || undefined
      });
      setShowStatusSuccess(true);
      setTimeout(() => setShowStatusSuccess(false), 2000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Chat request to custom Express API leveraging Gemini flash
  const handleSendToCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isSendingToCoach) return;

    const userMsg = chatInput.trim();
    setChatInput("");
    
    // Optimistic insert
    const updatedMessages = [...chatMessages, { role: "user" as const, content: userMsg }];
    setChatMessages(updatedMessages);
    setIsSendingToCoach(true);

    try {
      const resp = await fetch("/api/gemini/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages })
      });
      const data = await resp.json();
      if (data.reply) {
        setChatMessages([...updatedMessages, { role: "assistant" as const, content: data.reply }]);
      } else {
        throw new Error();
      }
    } catch (err) {
      setChatMessages([...updatedMessages, { role: "assistant" as const, content: "Üzgünüm sevgilim, aşk koçunuz küçük bir teknik sorunla karşılaştı. Lütfen daha sonra tekrar deneyin." }]);
    } finally {
      setIsSendingToCoach(false);
    }
  };

  // Letter generator leveraging express backend AI route
  const handleGenerateLetters = async () => {
    if (!letterPrompt.trim() || isGeneratingLetters) return;
    setIsGeneratingLetters(true);
    setLetterSuggestions([]);
    try {
      const resp = await fetch("/api/gemini/letter-help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptText: letterPrompt.trim(), mood: letterMood })
      });
      const data = await resp.json();
      if (data.suggestions && data.suggestions.length > 0) {
        setLetterSuggestions(data.suggestions);
      } else {
        throw new Error();
      }
    } catch (err) {
      setLetterSuggestions([
        "Sorumluluklarımdan dolayı dün çok az konuşabildik, her an seni düşündüğümü bilmeni istedim. Sen benim her şeyimsin. 💕",
        "Geçirdiğimiz o tatlı pazar gününün gülüşleri hala kulağımda. Bir an önce tekrar yan yana gelmek için sabırsızlanıyorum! ✨",
        "Hayatta her şey üst üste gelse de senin sesini duymak bana tüm yorgunluğumu unutturmaya yetiyor. İyi ki varsın. 🤍"
      ]);
    } finally {
      setIsGeneratingLetters(false);
    }
  };

  const handleCopyLetter = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedLetterIndex(idx);
    setTimeout(() => setCopiedLetterIndex(null), 2000);
  };

  // Landing Unauthenticated View
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0d0c12] text-slate-200 flex items-center justify-center p-4 relative overflow-hidden">
        {/* Glow Effects */}
        <div className="absolute -top-32 -left-32 w-80 h-80 bg-rose-500/20 rounded-full blur-[100px]"></div>
        <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-blue-500/10 rounded-full blur-[100px]"></div>

        <div className="max-w-md w-full bg-white/5 border border-white/10 backdrop-blur-xl rounded-3xl p-8 shadow-2xl relative z-10 space-y-6">
          <div className="space-y-3 text-center">
            <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
              <Heart className="w-8 h-8 text-rose-400 fill-rose-400/20 heartpulse" />
            </div>
            
            <h1 className="text-3xl font-serif italic tracking-wider text-rose-100">
              TwoHearts
            </h1>
            <p className="text-sm font-semibold text-rose-400 uppercase tracking-widest text-[9px]">Sevgililerin Ortak Yaşam Alanı</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              Sevgilinizle aynı uygulamayı paylaşarak anlık durum takibi yapın, ortak notlar alın, günlük tutun ve günlük çift sorularıyla birbirinizi daha derinden keşfedin!
            </p>
          </div>

          <div className="space-y-4 pt-2">
            {isMockMode ? (
              <div className="space-y-2 text-center">
                <button
                  onClick={() => loginMockUser("user-emre")}
                  className="w-full py-3.5 px-4 bg-rose-500/80 hover:bg-rose-500 text-white rounded-2xl font-semibold text-sm tracking-wide shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 border border-rose-400/30"
                >
                  <Heart className="w-4 h-4 fill-current text-white" />
                  Giriş Yap (Simülatörlü Ortak Alan)
                </button>
                <p className="text-[10px] text-slate-500">
                  *AI Studio deneme sunucusunda hızlı test için simülasyon modu aktiftir. Giriş yaparak Emre ve Gökçe arasındaki çift etkileşimini anında test edebilirsiniz!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Custom Auth Tabs */}
                <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
                  <button
                    onClick={() => {
                      setAuthMode("login");
                      setAuthError("");
                    }}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer text-center ${
                      authMode === "login"
                        ? "bg-rose-500/20 text-rose-300 border border-gradient"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Giriş Yap (APK / Mobil)
                  </button>
                  <button
                    onClick={() => {
                      setAuthMode("register");
                      setAuthError("");
                    }}
                    className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer text-center ${
                      authMode === "register"
                        ? "bg-rose-500/20 text-rose-300 border border-gradient"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Kayıt Ol (Yeni Hesap)
                  </button>
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  {authMode === "register" && (
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">İsim / Takma Ad</label>
                      <input
                        type="text"
                        placeholder="Örn: Gökçe veya Emre"
                        value={authDisplayName}
                        onChange={(e) => setAuthDisplayName(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/50 transition-colors"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">E-Posta Adresi</label>
                    <input
                      type="email"
                      placeholder="e-posta@ornek.com"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/50 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Şifre</label>
                    <input
                      type="password"
                      placeholder="••••••"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/50 transition-colors"
                    />
                  </div>

                  {authError && (
                    <p className="text-xs text-rose-400 text-center font-medium bg-rose-500/10 border border-rose-500/20 rounded-lg p-2 animate-pulse">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full mt-2 py-3 bg-rose-500/80 hover:bg-rose-500 disabled:bg-rose-500/40 text-white rounded-xl font-semibold text-xs tracking-wide shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-rose-400/20"
                  >
                    {authLoading ? (
                      <span className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    ) : authMode === "login" ? (
                      "Güvenli Giriş Yap"
                    ) : (
                      "Hesabımı Oluştur"
                    )}
                  </button>
                </form>

                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-white/5"></div>
                  <span className="flex-shrink mx-3 text-[9px] text-slate-500 font-bold uppercase tracking-widest text-center">veya</span>
                  <div className="flex-grow border-t border-white/5"></div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={loginWithGoogle}
                    className="w-full py-3 px-4 bg-white/5 hover:bg-white/10 active:bg-white/15 text-white rounded-xl font-medium text-xs tracking-wide shadow-sm border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <svg className="w-3.5 h-3.5 text-white animate-pulse" viewBox="0 0 24 24">
                      <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Google ile Oturum Aç (Tarayıcı Linki)
                  </button>
                  <p className="text-[9px] text-slate-500 text-center uppercase tracking-wider leading-relaxed">
                    *Google Girişi Web tarayıcılarda çalışır. APK veya WebView üzerindeyken yukarıdaki <b>E-posta Girişi</b> veya <b>Kayıt Ol</b> bölümlerini kullanın.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/5 flex items-center justify-center gap-2 text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-rose-400" />
            <span>Güvenli & Uçtan Uca Kişisel Alan</span>
          </div>
        </div>
      </div>
    );
  }

  // Get current partner's real-time status details if synced
  const partnerStatus = user.partnerUid ? statuses[user.partnerUid] : null;
  const myStatus = statuses[user.uid] || null;

  return (
    <div className="min-h-screen bg-[#0d0c12] text-slate-200 flex flex-col justify-between selection:bg-rose-950 selection:text-rose-200 relative overflow-hidden">
      {/* Background blurs */}
      <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none"></div>
      
      {/* 1. TOP HEADER & COUPLING BROADCAST BANNER */}
      <header className="bg-white/5 border-b border-white/10 sticky top-0 z-40 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3 mr-4">
            <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center shadow-inner">
              <Heart className="w-5 h-5 text-rose-400 fill-rose-500/30" />
            </div>
            <div>
              <h1 className="text-xl font-serif italic text-rose-100 tracking-wider leading-none">TwoHearts</h1>
              <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold block mt-0.5">Ortak Sevgi Alanı</span>
            </div>
          </div>

          {/* Coupled status bar */}
          <div className="hidden sm:flex items-center gap-3">
            {user.partnerUid ? (
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-1.5 text-xs text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-medium text-slate-350"><b>{user.displayName || "Sen"}</b> & <b>{user.partnerName || "Ortağın"}</b> bağlantıda</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 rounded-full px-4 py-1.5 text-xs text-rose-300 font-semibold animate-pulse">
                Ortak aranıyor, ayarları tamamlayın
              </div>
            )}
          </div>

          {/* Quick profile switch tool when mock mode and logout button */}
          <div className="flex items-center gap-2 relative">
            {/* Realtime Notification Bell Dropdown Panel */}
            <div className="relative">
              <button
                id="notification-bell-btn"
                onClick={() => {
                  setShowNotificationsDropdown(!showNotificationsDropdown);
                }}
                className={`p-2.5 rounded-xl hover:bg-white/5 transition-all cursor-pointer relative ${
                  showNotificationsDropdown ? "text-rose-400 bg-white/5" : "text-slate-400 hover:text-slate-200"
                }`}
                title="Bildirimler"
              >
                <Bell className="w-5 h-5" />
                {notifications.filter(n => !n.isRead).length > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-[#0d0c12] animate-pulse" />
                )}
              </button>

              {showNotificationsDropdown && (
                <div className="absolute right-0 mt-2 bg-[#17161e]/95 border border-white/10 shadow-2xl rounded-2xl z-50 p-4 w-80 sm:w-96 text-left max-h-96 overflow-y-auto space-y-3 backdrop-blur-xl">
                  <div className="flex items-center justify-between pb-2 border-b border-white/5">
                    <h4 className="font-serif italic text-rose-100 text-sm">İlişki Hareketleri</h4>
                    {notifications.length > 0 && (
                      <button
                        onClick={async () => {
                          await clearAllNotifications();
                        }}
                        className="text-[10px] text-slate-500 hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer font-semibold uppercase tracking-wider"
                      >
                        <Trash2 className="w-3 h-3" />
                        Tümünü Temizle
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 divide-y divide-white/5">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-slate-500 space-y-2 select-none">
                        <Heart className="w-8 h-8 text-rose-950/40 mx-auto fill-rose-950/10" />
                        <div>
                          <p className="text-xs font-semibold text-slate-400">Henüz bildirim yok.</p>
                          <p className="text-[10px] text-slate-500 mt-1">Yapılan aktiviteler burada listelenir sevgilim. 🤍</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-1 max-h-80 overflow-y-auto pr-1">
                        {notifications.map((notif) => (
                          <div
                            key={notif.id}
                            onClick={async () => {
                              if (!notif.isRead) {
                                await markNotificationAsRead(notif.id);
                              }
                            }}
                            className={`flex items-start gap-3 p-2.5 rounded-xl transition-all cursor-pointer border ${
                              notif.isRead 
                                ? "bg-transparent border-transparent hover:bg-white/5" 
                                : "bg-rose-500/5 border-rose-500/10 hover:border-rose-500/20"
                            }`}
                          >
                            <div className={`p-2 rounded-lg ${
                              notif.isRead ? "bg-white/5" : "bg-rose-500/10"
                            }`}>
                              {getNotificationIcon(notif.type)}
                            </div>
                            <div className="flex-1 min-w-0 space-y-0.5">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-rose-100 truncate">{notif.title}</span>
                                <span className="text-[9px] text-slate-500 whitespace-nowrap">{formatTimeAgo(notif.createdAt)}</span>
                              </div>
                              <p className="text-[11px] text-slate-350 leading-relaxed break-words">{notif.message}</p>
                            </div>
                            {!notif.isRead && (
                              <div className="w-2 h-2 rounded-full bg-rose-550 self-center shrink-0" title="Okunmadı" />
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setActiveTab("profile")}
              className="p-2.5 text-slate-400 hover:text-slate-200 rounded-xl hover:bg-white/5 transition-all cursor-pointer"
              title="Ayarlar & Eşleşme"
            >
              <User className="w-5 h-5" />
            </button>
            <button
              onClick={handleSignOut}
              className="p-2.5 text-slate-400 hover:text-rose-400 rounded-xl hover:bg-white/5 transition-all cursor-pointer"
              title="Oturumu Kapat"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN GRID CONTAINER WITH LIVE FEED SIDEBAR & MAIN BODY */}
      <main className="max-w-6xl w-full mx-auto px-4 py-6 flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 items-start relative z-10">
        
        {/* SIDEBAR: ACTIVE STATUS AND PARTNER FEED CARD */}
        <div className="lg:col-span-1 space-y-5">
          
          {/* USER ACTIVE STATUS WIDGET (What you are doing right now) */}
          <div className="bg-white/5 rounded-3xl p-5 border border-white/10 backdrop-blur-md shadow-2xl space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10">
              <Clock className="w-4 h-4 text-rose-400" />
              <h3 className="font-serif italic text-sm text-rose-100">Şu An Ne Yapıyorsunuz?</h3>
            </div>

            <form onSubmit={handleUpdateStatus} className="space-y-3">
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1.5 tracking-wider">Aktivite Seç</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {ACTIVITIES.map((act) => (
                    <button
                      key={act.label}
                      type="button"
                      onClick={() => setSelectedActivity(act)}
                      title={act.label}
                      className={`p-2 rounded-xl text-center border transition-all cursor-pointer text-xl ${
                        selectedActivity.label === act.label 
                          ? "bg-rose-500/20 border-rose-500/50 transform scale-105" 
                          : "bg-white/5 border-white/5 hover:border-white/20 text-white"
                      }`}
                    >
                      {act.emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase mb-1.5 tracking-wider">Özel Durum Notu (Aşk Mesajı)</label>
                <input
                  type="text"
                  maxLength={65}
                  placeholder="Sevgiline küçük bir not..."
                  value={customStatusText}
                  onChange={(e) => setCustomStatusText(e.target.value)}
                  className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400 placeholder-slate-600 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingStatus}
                className="w-full py-2 bg-rose-500/80 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold hover:shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1 border border-rose-450/20"
              >
                <span>Durumumu Güncelle</span>
                <span>{selectedActivity.emoji}</span>
              </button>

              {showStatusSuccess && (
                <p className="text-[10px] text-emerald-400 text-center font-bold">Durumunuz güncellendi! ✨</p>
              )}
            </form>
          </div>

          {/* PARTNER LIVE FEED PANEL DISPLAY */}
          <div className="bg-[#1a1821] rounded-3xl p-5 border border-white/5 shadow-2.5xl space-y-4">
            <h3 className="font-serif italic text-sm text-rose-100 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
              Sevgilinin Canlı Akışı
            </h3>

            {user.partnerUid ? (
              <div className="space-y-4">
                {partnerStatus ? (
                  <div className="space-y-3 bg-white/5 border border-white/10 p-4 rounded-2xl relative overflow-hidden text-center sm:text-left">
                    <div className="flex flex-col sm:flex-row items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-3xl shadow-inner">
                        {partnerStatus.activityEmoji || "🌸"}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{user.partnerName || "Sevgilin"}</p>
                        <p className="text-sm font-semibold text-slate-100 leading-tight">
                          {partnerStatus.activity || "Cevap Hazırlıyor"}
                        </p>
                      </div>
                    </div>

                    {partnerStatus.customStatus && (
                      <p className="text-xs italic text-slate-300 bg-black/40 border border-white/5 p-2 rounded-xl text-center leading-relaxed">
                        "{partnerStatus.customStatus}"
                      </p>
                    )}

                    <div className="text-[9px] text-slate-500 font-medium text-right mt-1">
                      Son güncelleme: {new Date(partnerStatus.updatedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                ) : (
                  <div className="bg-white/5 rounded-2xl p-4 text-center border border-white/5">
                    <p className="text-xs font-bold text-slate-400">Durum Yok</p>
                    <p className="text-[10px] text-slate-500 mt-1">Sevgiliniz bugün henüz durum girmemiştir.</p>
                  </div>
                )}

                {/* Sending interactive heart instant buzzer/notification */}
                <button
                  type="button"
                  id="send-heart-btn"
                  onClick={async () => {
                    await createAndSendNotification(
                      "general",
                      "love",
                      "Sevgi Dolan Bir Kalp! 💖",
                      `${user.displayName || "Sevgilin"} sana kocaman tatlı dijital bir kalp gönderdi sevgilim! 🥰`
                    );
                    const btn = document.getElementById("send-heart-btn");
                    if (btn) {
                      btn.innerText = "Kalp Gönderildi! 💖";
                      setTimeout(() => {
                        if (btn) {
                          btn.innerText = "Sıcak Bir Kalp Gönder 💖";
                        }
                      }, 2000);
                    }
                  }}
                  className="w-full py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:border-rose-500/60 rounded-xl text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 focus:outline-none"
                >
                  Sıcak Bir Kalp Gönder 💖
                </button>
              </div>
            ) : (
              <div className="text-center p-4 bg-white/5 rounded-2xl border border-dashed border-white/10">
                <p className="text-xs font-bold text-slate-400">Bağlantılı Eş Yok</p>
                <p className="text-[10px] text-slate-500 mt-1">
                  Sevgilinizle karşılıklı durum takibi yapabilmek için Profil sekmesinden eşleşmelisiniz.
                </p>
                <button
                  onClick={() => setActiveTab("profile")}
                  className="mt-3 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 rounded-lg text-[10px] font-bold transition-all cursor-pointer border border-rose-500/20"
                >
                  Kodunu Gir & Bağlan
                </button>
              </div>
            )}
          </div>

        </div>

        {/* MAIN DESCRIPTER BODY AREA (Changes with tabs) */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* TABS SELECTOR SYSTEM */}
          <div className="flex bg-white/5 p-1.5 rounded-2xl border border-white/10 shadow-lg overflow-x-auto scrollbar-none gap-1 shrink-0">
            <button
              onClick={() => setActiveTab("board")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "board" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              Ortak Panomuz
            </button>
            
            <button
              onClick={() => setActiveTab("journal")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "journal" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Aşk Günlüğümüz
            </button>

            <button
              onClick={() => setActiveTab("album")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "album" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <Image className="w-3.5 h-3.5" />
              Fotoğraf Albümü
            </button>

            <button
              onClick={() => setActiveTab("location")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "location" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              Aşk Radarı
            </button>

            <button
              onClick={() => setActiveTab("audio")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "audio" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <AudioLines className="w-3.5 h-3.5" />
              Müzik & Ses Odası
            </button>

            <button
              onClick={() => setActiveTab("quiz")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "quiz" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Günün Keşfi
            </button>

            <button
              onClick={() => setActiveTab("coach")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "coach" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              AI Aşk Koçu
            </button>

            <button
              onClick={() => setActiveTab("profile")}
              className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-tight transition-all cursor-pointer leading-none whitespace-nowrap ${
                activeTab === "profile" 
                  ? "bg-rose-500/80 text-white shadow-md" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Aşk Kartı / Ayarlar
            </button>
          </div>

          {/* ACTIVE TAB DISPLAY CONTAINER */}
          <div className="transition-all duration-200">
            {activeTab === "board" && (
              <NotesTab currentUserId={user.uid} />
            )}

            {activeTab === "journal" && (
              <JournalTab currentUserId={user.uid} />
            )}

            {activeTab === "album" && (
              <PhotoAlbumTab currentUserId={user.uid} />
            )}

            {activeTab === "location" && (
              <LocationSharingTab 
                currentUserId={user.uid} 
                partnerId={user.partnerUid} 
                partnerName={user.partnerName} 
              />
            )}

            {activeTab === "audio" && (
              <AudioSyncTab 
                currentUserId={user.uid} 
                partnerName={user.partnerName} 
              />
            )}

            {activeTab === "quiz" && (
              <QuizTab currentUserId={user.uid} partnerName={user.partnerName} />
            )}

            {activeTab === "profile" && (
              <ProfileSettings user={user} />
            )}

            {activeTab === "coach" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                
                {/* 1. CHAT WITH RE-COACH MODULE */}
                <div className="bg-[#1a1821] rounded-3xl p-6 border border-white/5 shadow-2xl space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-white/5">
                    <Sparkles className="w-5 h-5 text-rose-400 fill-rose-500/20" />
                    <div>
                      <h4 className="font-serif italic text-rose-100 text-lg leading-none">AI İlişki Danışmanı</h4>
                      <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block mt-1">Empatili Gemini Desteği</span>
                    </div>
                  </div>

                  {/* Chat scrolling log */}
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {chatMessages.map((msg, idx) => {
                      const isAi = msg.role === "assistant";
                      return (
                        <div 
                          key={idx}
                          className={`flex flex-col gap-1 ${isAi ? "items-start" : "items-end"}`}
                        >
                          <span className="text-[9px] font-bold text-slate-500 px-1 font-mono">
                            {isAi ? "AŞK KOÇUMUZ" : "SEN"}
                          </span>
                          <div className={`p-3.5 rounded-2xl text-xs leading-relaxed max-w-[85%] border ${
                            isAi 
                              ? "bg-white/5 border-white/10 text-slate-200 rounded-tl-none font-medium" 
                              : "bg-rose-500/80 border-rose-400/20 text-white rounded-tr-none font-semibold"
                          }`}>
                            {msg.content}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Input form */}
                  <form onSubmit={handleSendToCoach} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Ortak bir date fikri iste, problem danış..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      disabled={isSendingToCoach}
                      required
                      className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-450 transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={isSendingToCoach || !chatInput.trim()}
                      className="px-4 bg-rose-500/80 hover:bg-rose-500 border border-rose-400/20 text-white rounded-2xl cursor-pointer flex items-center justify-center transition-all"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {/* 2. LETTER GENERATION / CARD LOVE HELP TOOL */}
                <div className="bg-white/5 rounded-3xl p-6 border border-white/10 backdrop-blur-md shadow-2xl space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-white/10">
                    <PenTool className="w-5 h-5 text-rose-400" />
                    <div>
                      <h4 className="font-serif italic text-rose-100 text-lg leading-none">Şair Sevgili Yardımcısı</h4>
                      <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block mt-1">Aşk Mektupları & Özür Kartları Tasarla</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    Sevgilinize yazmak istediğiniz duygusal bir durumu özetleyin; dilediğiniz tonda 3 farklı aşk mektubu/not şablonunu saniyeler içinde oluşturalım!
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Durumu Özetle (Neden yazıyorsunuz?)</label>
                      <textarea
                        rows={2}
                        placeholder="Örn: 'Dün gece yorgunluktan erken uyudum biraz kırıldı, tatlı bir sabah uyandırma mektubu yazmak istiyorum' veya 'yıldönümümüz için şirin bir anı'"
                        value={letterPrompt}
                        onChange={(e) => setLetterPrompt(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-400 transition-colors resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1">Duygu & Ton (Mood)</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {["Romantik 💖", "Eğlenceli 🧸", "Şiirsel 🖋️", "Özür Dileyen 🥺"].map((ton) => (
                          <button
                            key={ton}
                            type="button"
                            onClick={() => setLetterMood(ton)}
                            className={`py-1.5 px-2 rounded-xl text-center text-[10px] font-bold border transition-all cursor-pointer ${
                              letterMood === ton 
                                ? "bg-rose-500/20 border-rose-500/50 text-rose-300" 
                                : "bg-white/5 border-white/5 text-slate-400 hover:border-white/20"
                            }`}
                          >
                            {ton}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateLetters}
                      disabled={isGeneratingLetters || !letterPrompt.trim()}
                      className="w-full py-2.5 bg-rose-500/80 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold hover:shadow-sm transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 border border-rose-400/20"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-white animate-spin" style={{ animationDuration: isGeneratingLetters ? '3s' : '0s' }} />
                      Mektupları Kaleme Al (Gemini)
                    </button>
                  </div>

                  {/* Suggestions mapping output below */}
                  {letterSuggestions.length > 0 && (
                    <div className="space-y-3 pt-3 border-t border-white/10">
                      <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider">Senin İçin Hazırlanan 3 Alternatif</span>
                      {letterSuggestions.map((sug, sIdx) => (
                        <div 
                          key={sIdx}
                          className="bg-black/20 border border-white/10 rounded-2xl p-3.5 relative group hover:border-rose-500/30 transition-colors"
                        >
                          <p className="text-xs text-slate-300 leading-relaxed italic pr-8 whitespace-pre-line">
                            "{sug}"
                          </p>
                          <button
                            onClick={() => handleCopyLetter(sug, sIdx)}
                            className="absolute top-3.5 right-3.5 p-2 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-slate-400 hover:text-rose-450 transition-all cursor-pointer"
                            title="Notu Kopyala"
                          >
                            {copiedLetterIndex === sIdx ? (
                              <Check className="w-3.5 h-3.5 text-emerald-450" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>

        </div>

      </main>

      {/* 3. FOOTER */}
      <footer className="bg-transparent border-t border-white/5 mt-12 py-6 text-center text-xs text-slate-500 space-y-2 relative z-10">
        <div className="flex justify-center items-center gap-1.5 font-bold text-rose-450">
          <Heart className="w-4 h-4 fill-current heartpulse" />
          <span className="font-serif italic text-rose-200">TwoHearts</span>
        </div>
        <p className="text-[10px] text-slate-600 font-medium font-mono uppercase tracking-widest">Bu aşk ve güven alanı sevgilinizle paylaşımlı olarak korunmaktadır. © 2026</p>
      </footer>

      {/* Realtime floating Alert Toast banner */}
      {activeToast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-slate-900/95 border border-rose-500/30 backdrop-blur-md rounded-2xl p-4 shadow-2xl flex items-start gap-3 animate-slide-in">
          <div className="p-2.5 bg-rose-500/10 rounded-xl">
            {getNotificationIcon(activeToast.type)}
          </div>
          <div className="flex-1 min-w-0 space-y-0.5 text-left">
            <p className="text-xs font-bold text-rose-100 truncate">{activeToast.title}</p>
            <p className="text-[11px] text-slate-300 leading-relaxed font-semibold break-words">{activeToast.message}</p>
          </div>
          <button
            onClick={() => setActiveToast(null)}
            className="text-slate-400 hover:text-slate-200 transition-colors p-1 cursor-pointer font-bold select-none text-base"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
