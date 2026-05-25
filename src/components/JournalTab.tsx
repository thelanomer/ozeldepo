import React, { useState, useRef, useEffect } from "react";
import { DiaryEntry } from "../types";
import { subscribeToDiaries, addDiaryEntry, deleteDiaryEntry } from "../firebase";
import { BookOpen, Calendar, Heart, Trash2, Camera, Sparkles, Filter, Smile, Image as ImageIcon } from "lucide-react";

const MOODS = [
  { label: "💖 Aşık", color: "bg-rose-950/50 text-rose-300 border-rose-500/20" },
  { label: "😊 Mutlu", color: "bg-emerald-950/50 text-emerald-300 border-emerald-500/20" },
  { label: "🥰 Şanslı", color: "bg-amber-950/50 text-amber-300 border-amber-500/20" },
  { label: "🥺 Özlemiş", color: "bg-indigo-950/50 text-indigo-300 border-indigo-500/20" },
  { label: "🧸 Duygusal", color: "bg-purple-950/50 text-purple-300 border-purple-500/20" },
  { label: "😴 Yorgun", color: "bg-white/5 text-slate-300 border-white/10" }
];

const CATEGORIES = [
  "Ortak Günlük",
  "Date Gecesi",
  "Güzel An",
  "Özel Gün & Yıldönümü",
  "Rüya",
  "Yolculuklar"
];

interface JournalTabProps {
  currentUserId: string;
}

export default function JournalTab({ currentUserId }: JournalTabProps) {
  const [diaries, setDiaries] = useState<DiaryEntry[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("Tümü");

  // Form states
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedMood, setSelectedMood] = useState("💖 Aşık");
  const [category, setCategory] = useState("Ortak Günlük");
  const [base64Image, setBase64Image] = useState<string | null>(null);
  
  const [isCompilingImage, setIsCompilingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeToDiaries((fetched) => {
      setDiaries(fetched);
    });
    return () => unsub && unsub();
  }, []);

  // Safe client-side image compression down to ~70kb
  const handleImageUpload = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Lütfen sadece resim yüklenebilecek dosyalar seçin.");
      return;
    }

    setIsCompilingImage(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Enforce max size limits of 450px while keeping proportions
        const maxWidth = 450;
        const scale = Math.min(maxWidth / img.width, 1);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        // Export to low quality JPEG base64 to prevent exceeding firestore bounds
        const compressedBase64 = canvas.toDataURL("image/jpeg", 0.65);
        setBase64Image(compressedBase64);
        setIsCompilingImage(false);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageUpload(e.target.files[0]);
    }
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    await addDiaryEntry({
      title: title.trim(),
      content: content.trim(),
      mood: selectedMood,
      category,
      imageUrl: base64Image || undefined
    });

    // Reset states
    setTitle("");
    setContent("");
    setSelectedMood("💖 Aşık");
    setCategory("Ortak Günlük");
    setBase64Image(null);
  };

  const handleDeleteEntry = async (id: string) => {
    if (confirm("Bu anıyı günlüğünüzden tamamen silmek istediğinizden emin misiniz?")) {
      await deleteDiaryEntry(id);
    }
  };

  const categoriesWithAll = ["Tümü", ...CATEGORIES];

  const filteredDiaries = selectedCategory === "Tümü" 
    ? diaries 
    : diaries.filter(d => d.category === selectedCategory);

  return (
    <div className="space-y-6">
      {/* Category selector slider */}
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 md:mx-0 md:px-0 scrollbar-none">
        {categoriesWithAll.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
              selectedCategory === cat 
                ? "bg-rose-500/85 text-white shadow-md border border-rose-500/20" 
                : "bg-white/5 text-slate-400 border border-white/10 hover:bg-white/10"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Memory Form Generator */}
        <div className="bg-[#1a1821] rounded-3xl p-6 border border-white/5 shadow-2xl space-y-4 lg:sticky lg:top-4">
          <div className="flex items-center gap-2 pb-2 border-b border-white/10">
            <BookOpen className="w-5 h-5 text-rose-450" />
            <h4 className="font-serif italic text-rose-100 text-lg">Aşk Günlüğümüze Yaz</h4>
          </div>

          <form onSubmit={handleCreateEntry} className="space-y-4">
            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Başlık</label>
              <input
                type="text"
                placeholder="Örn: Yağmurlu İstanbul Pazarımız"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm font-semibold text-white focus:outline-none focus:border-rose-450 transition-colors placeholder-slate-600"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#25222d] border border-white/10 rounded-2xl text-xs text-white focus:outline-none focus:border-rose-450 transition-colors"
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat} value={cat} className="bg-[#1a1821]">{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Nasıl Hissediyoruz?</label>
                <select
                  value={selectedMood}
                  onChange={(e) => setSelectedMood(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#25222d] border border-white/10 rounded-2xl text-xs text-white focus:outline-none focus:border-rose-450 transition-colors"
                >
                  {MOODS.map(m => (
                    <option key={m.label} value={m.label} className="bg-[#1a1821]">{m.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Anılar & Detaylar</label>
              <textarea
                placeholder="Bugün ne yaşadık, seni en çok ne mutlu etti? Günlüğe uzun uzun dökül..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={5}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white focus:outline-none focus:border-rose-400 transition-colors resize-none placeholder-slate-600"
                required
              />
            </div>

            {/* Photo Drag & Drop with Base64 Compression */}
            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Anı Fotoğrafı (İsteğe Bağlı)</label>
              
              <div
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-white/10 hover:border-rose-450 bg-white/5 rounded-2xl p-4 text-center cursor-pointer hover:bg-rose-500/5 transition-all space-y-2 group"
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept="image/*" 
                  className="hidden" 
                />

                {base64Image ? (
                  <div className="relative aspect-video rounded-xl overflow-hidden group/img">
                    <img 
                      src={base64Image} 
                      alt="Anı fotoğrafı" 
                      className="w-full h-full object-cover" 
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center text-xs text-white font-semibold">
                      Resmi Değiştirmek İçin Tıklayın
                    </div>
                  </div>
                ) : (
                  <div className="py-2">
                    <Camera className="w-8 h-8 text-slate-600 group-hover:text-rose-400 mx-auto mb-1 transition-colors" />
                    <p className="text-[11px] font-semibold text-slate-400 group-hover:text-slate-300">
                      Resmi buraya sürükleyin veya tıklayın
                    </p>
                    <p className="text-[9px] text-slate-500 mt-1">
                      Ölçüler otomatik optimize edilir (~70 KB)
                    </p>
                  </div>
                )}
              </div>

              {isCompilingImage && (
                <p className="text-[10px] text-rose-400 animate-pulse font-semibold mt-1">Görsel optimize edilip sıkıştırılıyor...</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isCompilingImage}
              className="w-full py-3 bg-rose-500/85 hover:bg-rose-500 active:bg-rose-700 text-white rounded-2xl text-sm font-semibold transition-transform cursor-pointer shadow-md flex items-center justify-center gap-2 border border-rose-400/20"
            >
              <Heart className="w-4 h-4 fill-current text-white heartpulse" />
              Anıyı Kalıcı Hale Getir
            </button>
          </form>
        </div>

        {/* Timeline representation for couple memories */}
        <div className="lg:col-span-2 space-y-6">
          {filteredDiaries.length === 0 ? (
            <div className="bg-white/5 rounded-3xl p-12 border border-white/10 text-center space-y-3 backdrop-blur-md">
              <BookOpen className="w-12 h-12 text-slate-600 mx-auto" />
              <p className="text-slate-400 font-semibold text-sm">Seçili kategoride anı bulunamadı</p>
              <p className="text-xs text-slate-500">Ortak günlüğünüze sevgilinizle beraber geçirdiğiniz tatlı anları yazın!</p>
            </div>
          ) : (
            <div className="relative border-l border-rose-500/20 pl-6 ml-4 space-y-8 py-2">
              {filteredDiaries.map((diary) => {
                const isCreatorMe = diary.createdBy === currentUserId;
                const dateHeader = new Date(diary.createdAt).toLocaleDateString("tr-TR", {
                  year: "numeric",
                  month: "long",
                  day: "numeric"
                });

                return (
                  <div key={diary.id} className="relative group">
                    {/* Ring dot indicative of timeline node */}
                    <div className="absolute -left-[31px] top-1.5 w-3.5 h-3.5 bg-[#0e0c15] border-2 border-rose-455 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                      <div className="w-1.5 h-1.5 bg-rose-400 rounded-full" />
                    </div>

                    <div className="bg-white/5 rounded-3xl p-6 border border-white/10 shadow-lg backdrop-blur-md hover:border-white/20 transition-all">
                      {/* Timeline Header */}
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1 font-mono uppercase tracking-wider">
                              <Calendar className="w-3 h-3" />
                              {dateHeader}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-white/5 text-slate-400 border border-white/5">
                              {diary.category}
                            </span>
                          </div>
                          
                          <h4 className="text-lg font-serif italic text-rose-100 tracking-tight">
                            {diary.title}
                          </h4>
                        </div>

                        {/* Mood and Delete tags */}
                        <div className="flex items-center gap-2">
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-300 border border-rose-500/25">
                            {diary.mood}
                          </span>
                          
                          <button
                            onClick={() => handleDeleteEntry(diary.id)}
                            className="p-1.5 rounded-lg hover:bg-white/5 text-slate-500 hover:text-rose-400 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Content block */}
                      <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                        {diary.content}
                      </p>

                      {/* Associated Base64 Image Render */}
                      {diary.imageUrl && (
                        <div className="mt-4 rounded-2xl overflow-hidden border border-white/5 max-h-80 select-none">
                          <img 
                            src={diary.imageUrl} 
                            alt={diary.title} 
                            className="w-full h-full object-cover hover:scale-102 transition-transform duration-300" 
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}

                      {/* Footer signatures */}
                      <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Kaleminden: <b className="text-slate-400">{diary.createdByName}</b></span>
                        <span className="italic flex items-center gap-1 text-rose-455">
                          <Heart className="w-3 h-3 fill-current" />
                          Ortak Yaşam Günlüğü
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
