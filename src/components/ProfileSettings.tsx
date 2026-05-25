import React, { useState } from "react";
import { UserProfile } from "../types";
import { 
  updateProfileDetails, 
  connectPartnerByCode, 
  discountPartnerConnection, 
  isMockMode, 
  loginMockUser 
} from "../firebase";
import { Copy, Check, Link, Link2Off, RefreshCw, User, Sparkles, Heart } from "lucide-react";

interface ProfileSettingsProps {
  user: UserProfile;
}

const AVATARS = [
  { id: "1", label: "Gökçe (Karakter 1)", emoji: "🌸" },
  { id: "2", label: "Emre (Karakter 2)", emoji: "⚡" },
  { id: "3", label: "Kedi Sever", emoji: "🐱" },
  { id: "4", label: "Kahve Gurmesi", emoji: "☕" },
  { id: "5", label: "Rüya Gezgini", emoji: "🌙" },
  { id: "6", label: "Şef Aşçı", emoji: "🍳" }
];

export default function ProfileSettings({ user }: ProfileSettingsProps) {
  const [displayName, setDisplayName] = useState(user.displayName || "");
  const [avatarId, setAvatarId] = useState(user.avatarId || "1");
  const [partnerInputCode, setPartnerInputCode] = useState("");
  const [isCopied, setIsCopied] = useState(false);
  const [linkingStatus, setLinkingStatus] = useState<{ success?: boolean; message?: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(user.partnerCode);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Metin kopyalanamadı:", err);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await updateProfileDetails({
        displayName: displayName.trim() || undefined,
        avatarId
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConnectPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerInputCode.trim()) return;
    setLinkingStatus({ message: "Bağlantı aranıyor..." });
    const res = await connectPartnerByCode(partnerInputCode);
    setLinkingStatus(res);
    if (res.success) {
      setPartnerInputCode("");
    }
  };

  const handleDisconnect = async () => {
    if (window.confirm("Sevgilinizle olan ortak alanı ayırmak istediğinizden emin misiniz? Tutulan notlar silinmez fakat karşılıklı görme durdurulur.")) {
      await discountPartnerConnection();
      setLinkingStatus(null);
    }
  };

  // Demo Character Swapper Helper
  const handleSwapDemoUser = () => {
    const target = user.uid === "user-emre" ? "user-gokce" : "user-emre";
    loginMockUser(target);
  };

  const currentAvatarEmoji = AVATARS.find(a => a.id === user.avatarId)?.emoji || "🌸";

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Simulation/Demo indicator wrapper */}
      {isMockMode && (
        <div className="bg-slate-900/40 border border-white/10 text-slate-300 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="p-2 bg-white/5 rounded-xl text-amber-200 border border-white/5">
              <RefreshCw className="w-5 h-5 animate-spin text-rose-450" style={{ animationDuration: '6s' }} />
            </span>
            <div>
              <p className="font-semibold text-sm text-slate-200">Simülasyon (Deneme Modu) Aktif</p>
              <p className="text-xs text-slate-400">Her iki tarafın ekranını deneyimleyebilmek için karakterler arası geçiş yapabilirsiniz.</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={handleSwapDemoUser}
            className="w-full sm:w-auto px-4 py-2 bg-slate-800 hover:bg-slate-700/80 text-white rounded-xl text-xs font-semibold cursor-pointer border border-white/10 transition-colors whitespace-nowrap"
          >
            Aktif Kişiyi Değiştir ({user.uid === "user-emre" ? "Gökçe'ye Geç" : "Emre'ye Geç"})
          </button>
        </div>
      )}

      {/* Love couple profile banner */}
      <div className="bg-white/5 rounded-3xl p-6 border border-white/10 shadow-lg flex flex-col md:flex-row items-center gap-6 justify-between backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-center text-3xl shadow-inner">
            {currentAvatarEmoji}
          </div>
          <div>
            <h3 className="text-xl font-serif italic text-rose-100">{user.displayName || "Sevgili"}</h3>
            <p className="text-sm text-slate-400 font-medium font-mono">{user.email}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-300 border border-rose-500/20">
                Kodum: {user.partnerCode}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user.partnerUid ? (
            <div className="flex items-center gap-2 px-4 py-2 bg-rose-550/10 rounded-2xl border border-rose-500/20">
              <Heart className="w-4 h-4 text-rose-400 fill-current animate-pulse" />
              <span className="text-sm text-rose-300 font-semibold">{user.partnerName || "Ortağın"} ile Eşleşildi</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-505 bg-amber-500/10 rounded-2xl border border-amber-550/25">
              <span className="w-2 h-2 rounded-full bg-amber-450 animate-ping" />
              <span className="text-sm text-amber-300 font-semibold">Bağlantı Bekleniyor...</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profile Settings Card */}
        <div className="bg-[#1a1821] rounded-3xl p-6 border border-white/5 shadow-2xl space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-white/10">
            <User className="w-5 h-5 text-rose-455" />
            <h4 className="font-serif italic text-rose-100 text-lg">Profil Düzenle</h4>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Display Name (İsim)</label>
              <input 
                type="text" 
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={30}
                placeholder="Sevgilinin seni göreceği isim" 
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm focus:outline-none focus:border-rose-455 text-white transition-all placeholder-slate-600"
              />
            </div>

            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Avatar Seçimi (Emoji)</label>
              <div className="grid grid-cols-3 gap-2">
                {AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                      avatarId === av.id 
                        ? "bg-rose-500/10 border-rose-455 text-rose-300" 
                        : "bg-white/5 border-white/10 text-slate-400 hover:border-white/20"
                    }`}
                  >
                    <span className="text-2xl mb-1">{av.emoji}</span>
                    <span className="text-[10px] font-semibold text-center leading-tight truncate w-full">{av.label.split(" ")[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-3 bg-rose-500/80 hover:bg-rose-500 active:bg-rose-600 text-white rounded-2xl text-sm font-semibold border border-rose-400/20 shadow-md transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2 font-mono uppercase tracking-wider"
            >
              {isSaving ? "Kaydediliyor..." : "Profili Kaydet"}
            </button>
          </form>
        </div>

        {/* Linking Connections Area */}
        <div className="bg-white/5 rounded-3xl p-6 border border-white/10 shadow-lg flex flex-col justify-between gap-4 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 pb-2 border-b border-white/10 mb-4">
              <Link className="w-5 h-5 text-rose-455" />
              <h4 className="font-serif italic text-rose-100 text-lg">Sevgiliye Bağlan</h4>
            </div>

            {user.partnerUid ? (
              <div className="space-y-4">
                <div className="bg-white/5 rounded-2xl p-4 border border-white/5 space-y-2">
                  <p className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Eşleşilen Partner Bilgileri</p>
                  <p className="font-serif italic text-rose-100 text-base">{user.partnerName || "Sevgili"}</p>
                  <p className="text-xs text-slate-400 font-mono">{user.partnerEmail}</p>
                </div>

                <div className="text-slate-400 text-xs leading-relaxed font-mono">
                  Bağlantıyı kestiğinizde sevgi günlüğünüz ve ortak notlarınız kaybolmaz. Ancak birbirinizin yaptığı anlık durum güncellemelerini artık göremezsiniz.
                </div>

                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="w-full py-3 bg-white/5 hover:bg-rose-500/10 text-rose-350 rounded-2xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer border border-white/10"
                >
                  <Link2Off className="w-4 h-4 text-rose-400" />
                  Ortak Bağlantıyı Kes
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-400 leading-relaxed leading-6">
                  Partnerinizle ortak bir dijital dünya inşa etmek için kişisel kodunuzu paylaşın veya sevgilinizden aldığınız kodu girerek anında bağlanın!
                </p>

                {/* Copy Code component */}
                <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-4 flex items-center justify-between gap-2">
                  <div>
                    <span className="block text-[9px] font-bold text-rose-400 uppercase tracking-widest font-mono">Benim Davet Kodum</span>
                    <span className="text-xl font-bold text-rose-100 tracking-widest font-mono">{user.partnerCode}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-rose-500/15 text-rose-450 cursor-pointer transition-all shadow-sm"
                  >
                    {isCopied ? <Check className="w-4 h-4 text-emerald-400 animate-pulse" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                {/* Embed Partner Code form */}
                <form onSubmit={handleConnectPartner} className="space-y-3">
                  <div>
                    <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Partner Davet Kodu Gir</label>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={partnerInputCode}
                        onChange={(e) => setPartnerInputCode(e.target.value)}
                        placeholder="Örn: EMR347" 
                        className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm focus:outline-none focus:border-rose-455 text-white transition-colors placeholder-slate-650 uppercase tracking-widest font-mono"
                      />
                      <button
                        type="submit"
                        className="px-5 bg-rose-500/80 hover:bg-rose-500 text-white rounded-2xl text-sm font-semibold transition-colors cursor-pointer border border-rose-400/20 shadow-sm"
                      >
                        Bağlan
                      </button>
                    </div>
                  </div>

                  {linkingStatus && (
                    <div className={`p-3 rounded-xl border text-xs font-semibold ${
                      linkingStatus.success 
                        ? "bg-emerald-950/50 border-emerald-500/20 text-emerald-300" 
                        : "bg-rose-950/50 border-rose-500/20 text-rose-300"
                    }`}>
                      {linkingStatus.message}
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-white/10 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-current animate-pulse" />
            <span>Kişiselleştirilmiş kalplerle sevginizi ifade edin!</span>
          </div>
        </div>
      </div>
    </div>
  );
}
