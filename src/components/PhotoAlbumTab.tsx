import React, { useState, useEffect, useRef } from "react";
import { PhotoAlbumEntry } from "../types";
import { subscribeToPhotos, addPhotoEntry, deletePhotoEntry } from "../firebase";
import { Image as ImageIcon, Plus, Trash2, Camera, Calendar, User, Eye, X, Sparkles, Heart } from "lucide-react";

interface PhotoAlbumTabProps {
  currentUserId: string;
}

export default function PhotoAlbumTab({ currentUserId }: PhotoAlbumTabProps) {
  const [photos, setPhotos] = useState<PhotoAlbumEntry[]>([]);
  const [title, setTitle] = useState("");
  const [base64Image, setBase64Image] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Lightbox view state
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoAlbumEntry | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeToPhotos((fetchedPhotos) => {
      setPhotos(fetchedPhotos);
    });
    return () => unsub && unsub();
  }, []);

  // Process selected details and translate to Base64
  const processFile = (file: File) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Yalnızca resim dosyalarını yükleyebilirsiniz.");
      return;
    }

    // Limit size check (limit to ~3.5MB to avoid firestore doc limit)
    if (file.size > 3.5 * 1024 * 1024) {
      setErrorMessage("Resim boyutu 3.5MB'tan küçük olmalıdır.");
      return;
    }

    setErrorMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = reader.result as string;
      setBase64Image(resultStr);
      setImagePreview(resultStr);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!base64Image || isUploading) return;

    setIsUploading(true);
    try {
      await addPhotoEntry({
        title: title.trim() || "Muhteşem Bir Anı 📸",
        imageUrl: base64Image
      });

      // Reset
      setTitle("");
      setBase64Image("");
      setImagePreview(null);
    } catch (err) {
      console.error(err);
      setErrorMessage("Fotoğraf yükleme başarısız oldu.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm("Bu fotoğrafı albümden silmek istediğinize emin misiniz?")) {
      try {
        await deletePhotoEntry(id);
      } catch (err) {
        console.error(err);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/5 rounded-3xl p-6 border border-white/10 backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-3 pb-3 border-b border-white/10 mb-4">
          <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center">
            <Camera className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h3 className="font-serif italic text-rose-100 text-lg">Ortak Fotoğraf Albümümüz</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mt-0.5">En Güzel Hatıralarınızı Paylaşın</span>
          </div>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Birlikte geçirdiğiniz o özel günlerden fotoğraflar yükleyin. Albüme eklenen tüm anılar eş zamanlı olarak her iki sevgilinin de panosunda anında görünecektir. En tatlı dijital anı defteriniz sizi bekliyor!
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Photo Upload Zone */}
        <div className="bg-[#1a1821] rounded-3xl p-6 border border-white/5 shadow-2xl space-y-4 lg:sticky lg:top-4">
          <h4 className="font-serif italic text-rose-100 text-base border-b border-white/10 pb-2 flex items-center gap-2">
            <Plus className="w-4 h-4 text-rose-400" /> Anı Fotoğrafı Ekle
          </h4>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Click and DragDrop Area */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 min-h-[160px] relative overflow-hidden ${
                dragActive 
                  ? "border-rose-450 bg-rose-500/10 scale-[1.02]" 
                  : "border-white/10 hov-bg-white/5 hover:border-white/20 bg-black/10"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {imagePreview ? (
                <>
                  <img
                    src={imagePreview}
                    alt="Loaded preview"
                    className="absolute inset-0 w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[1px] hover:backdrop-none transition-all flex items-center justify-center">
                    <span className="bg-black/80 px-3 py-1.5 rounded-xl border border-white/10 text-[10px] font-bold text-rose-300 uppercase tracking-widest flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-rose-400" /> Resmi Değiştir
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center">
                    <Camera className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-300">Resmi Sürükle veya Tıkla</p>
                    <p className="text-[10px] text-slate-500">Maksimum 3.5MB • PNG, JPG, WEBP</p>
                  </div>
                </>
              )}
            </div>

            {errorMessage && (
              <p className="text-[10px] text-rose-400 font-bold bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/20 text-center">
                {errorMessage}
              </p>
            )}

            <div>
              <label className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Anının Adı (Küçük Bir Not)</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: 'Kadıköy'deki o tatlı pazar ☕'"
                maxLength={60}
                required
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-455 transition-all font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={isUploading || !base64Image}
              className="w-full py-3 bg-rose-500/80 hover:bg-rose-500 active:bg-rose-605 disabled:opacity-50 text-white rounded-2xl text-xs font-bold transition-transform cursor-pointer shadow-md flex items-center justify-center gap-1.5 border border-rose-400/20"
            >
              <Plus className="w-4 h-4" />
              {isUploading ? "Yükleniyor..." : "Albüme Kaydet"}
            </button>
          </form>
        </div>

        {/* Dynamic Album Grid Display */}
        <div className="lg:col-span-2 space-y-4">
          {photos.length === 0 ? (
            <div className="bg-white/5 rounded-3xl p-12 border border-white/10 text-center space-y-3 backdrop-blur-md">
              <Camera className="w-12 h-12 text-slate-600 mx-auto" />
              <p className="text-slate-450 font-semibold text-sm">Albümde henüz fotoğraf yok</p>
              <p className="text-xs text-slate-550 max-w-xs mx-auto">İlk anı parçanızı sol taraftaki yükleme panelini kullanarak albüme ekleyin!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  onClick={() => setSelectedPhoto(photo)}
                  className="group relative rounded-3xl overflow-hidden border border-white/5 bg-slate-900 aspect-square shadow-md hover:shadow-xl hover:border-white/10 cursor-pointer transition-all duration-300"
                >
                  {/* Photo content */}
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transform scale-100 group-hover:scale-105 transition-transform duration-500"
                  />

                  {/* Gradient dark overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-black/20 opacity-90 group-hover:opacity-95 transition-opacity" />

                  {/* Card Actions overlay overlay */}
                  <div className="absolute top-3.5 right-3.5 z-20 flex gap-2">
                    <button
                      onClick={(e) => handleDelete(e, photo.id)}
                      className="p-1.5 bg-black/60 backdrop-blur-md hover:bg-rose-500/90 text-slate-350 hover:text-white rounded-xl border border-white/10 transition-all cursor-pointer"
                      title="Fotoğrafı Sil"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Content details description */}
                  <div className="absolute bottom-0 inset-x-0 p-4 z-10 space-y-2">
                    <h5 className="font-serif text-sm font-semibold text-white leading-snug tracking-wide group-hover:text-rose-200 transition-colors">
                      {photo.title}
                    </h5>

                    <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-slate-400">
                      <div className="flex items-center gap-1">
                        <User className="w-3 h-3 text-rose-400" />
                        <span>Ekleyen: <b>{photo.createdByName}</b></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>
                          {new Date(photo.createdAt).toLocaleDateString("tr-TR", {
                            month: "short",
                            day: "numeric"
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Click to hover review */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    <div className="bg-rose-500/80 px-3 py-1.5 rounded-full border border-white/20 text-[10px] font-bold text-white uppercase tracking-widest flex items-center gap-1.5 shadow-lg scale-90 group-hover:scale-100 transition-transform duration-300">
                      <Eye className="w-3.5 h-3.5" /> Görüntüle
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LIGHTBOX MODAL FULLSCREEN VIEW */}
      {selectedPhoto && (
        <div 
          className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          onClick={() => setSelectedPhoto(null)}
        >
          <div 
            className="relative max-w-4xl w-full h-[85vh] flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top exit button */}
            <div className="absolute top-4 right-4 z-50 flex gap-2">
              <button
                onClick={() => setSelectedPhoto(null)}
                className="p-2 bg-slate-950/80 hover:bg-rose-500 text-white rounded-full border border-white/15 transition-all shadow-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Display Image */}
            <div className="flex-1 flex items-center justify-center overflow-hidden">
              <img
                src={selectedPhoto.imageUrl}
                alt={selectedPhoto.title}
                className="max-h-full max-w-full object-contain rounded-2xl shadow-2xl"
              />
            </div>

            {/* Bottom details card */}
            <div className="bg-slate-900/95 border border-white/10 rounded-2xl p-4 mt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 backdrop-blur-md">
              <div className="space-y-1">
                <p className="text-xs uppercase font-bold tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> Ortak Anı Fotoğrafı
                </p>
                <h4 className="text-base font-serif italic text-white leading-tight">
                  {selectedPhoto.title}
                </h4>
              </div>

              <div className="flex flex-col text-slate-400 text-xs text-left sm:text-right font-medium">
                <span>Yükleyen: <b className="text-slate-200">{selectedPhoto.createdByName}</b></span>
                <span className="text-[10px] text-slate-500">
                  Tarih: {new Date(selectedPhoto.createdAt).toLocaleDateString("tr-TR", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
