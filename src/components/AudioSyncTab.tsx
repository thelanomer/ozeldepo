import React, { useState, useEffect, useRef } from "react";
import { VoiceMessage, SharedMusicState } from "../types";
import { subscribeToVoices, addVoiceMessage, deleteVoiceMessage, subscribeToMusicState, updateMusicState } from "../firebase";
import { 
  Music, Mic, Play, Pause, Square, Trash2, Volume2, 
  Disc, Heart, Sparkles, Send, SkipForward, AlertCircle, RefreshCw, AudioLines
} from "lucide-react";

interface AudioSyncTabProps {
  currentUserId: string;
  partnerName: string | null;
}

// Preset dynamic romantic tracks
const ROMANTIC_PLAYLIST = [
  {
    id: "track-1",
    title: "Sonsuz Aşk (Calm Piano)",
    artist: "Aşk Esintisi Trio",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    color: "from-rose-500/20 to-purple-500/20"
  },
  {
    id: "track-2",
    title: "Yıldızlı Gece (Synth Lounge)",
    artist: "Rüya Melodileri",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
    color: "from-indigo-500/20 to-sky-500/20"
  },
  {
    id: "track-3",
    title: "Sabah Kahvesi (Acoustic Ambient)",
    artist: "Güneşli Gün Tınıları",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
    color: "from-amber-500/20 to-orange-500/20"
  },
  {
    id: "track-4",
    title: "Sahil Esintisi (Acoustic Solo)",
    artist: "Ege Rüzgarları",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
    color: "from-teal-500/20 to-emerald-500/20"
  },
  {
    id: "track-5",
    title: "Gömülü Hatıralar (Lofi Dream)",
    artist: "Nostalji Ritimleri",
    url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3",
    color: "from-violet-500/20 to-pink-500/20"
  }
];

export default function AudioSyncTab({ currentUserId, partnerName }: AudioSyncTabProps) {
  // Sync state & Local activations
  const [voices, setVoices] = useState<VoiceMessage[]>([]);
  const [musicState, setMusicState] = useState<SharedMusicState | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Activated state allows overcoming generic browser autoplay block rules
  const [isRadioActivated, setIsRadioActivated] = useState(false);
  
  // Voice Recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordedBase64, setRecordedBase64] = useState<string | null>(null);
  const [voiceNoteLabel, setVoiceNoteLabel] = useState("");
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Active playing Voice note
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [voicePlayProgress, setVoicePlayProgress] = useState(0);

  // Refs
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const voicePlayerRef = useRef<HTMLAudioElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const lastSyncTriggerRef = useRef<number | undefined>(undefined);

  // Real-time Subscriptions Lifecycle
  useEffect(() => {
    const unsubVoices = subscribeToVoices((fetchedVoices) => {
      setVoices(fetchedVoices);
    });

    const unsubMusic = subscribeToMusicState((fetchedMusicState) => {
      setMusicState(fetchedMusicState);
    });

    return () => {
      unsubVoices && unsubVoices();
      unsubMusic && unsubMusic();
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, []);

  // Sync Local Audio Element with Server Music state updates
  useEffect(() => {
    if (!audioPlayerRef.current || !musicState || !isRadioActivated) return;

    const audio = audioPlayerRef.current;
    const activeTrack = ROMANTIC_PLAYLIST.find(t => t.id === musicState.currentSongId) || ROMANTIC_PLAYLIST[0];

    // Determine if we need to switch sources
    const currentSrc = audio.src;
    if (!currentSrc || !currentSrc.includes(activeTrack.url)) {
      audio.src = activeTrack.url;
      audio.load();
    }

    // Adjust playback positions if drifted by more than 1.5 seconds, or if forceSyncTrigger has changed
    const forceSync = musicState.forceSyncTrigger !== undefined && musicState.forceSyncTrigger !== lastSyncTriggerRef.current;
    const diff = Math.abs(audio.currentTime - musicState.playbackPosition);
    if (diff > 1.5 || forceSync) {
      audio.currentTime = musicState.playbackPosition;
      if (forceSync) {
        lastSyncTriggerRef.current = musicState.forceSyncTrigger;
      }
    }

    // Toggle Play / Pause element behavior safely
    if (musicState.isPlaying) {
      audio.play().catch((err) => {
        console.warn("Autoplay block or playback interruption", err);
      });
    } else {
      audio.pause();
    }
  }, [musicState, isRadioActivated]);

  // Handle continuous audio position updates periodically
  // We periodically update coordinates ONLY if this browser is the active sender to avoid circular sync updates
  useEffect(() => {
    if (!audioPlayerRef.current || !musicState || !isRadioActivated) return;

    const interval = setInterval(() => {
      const audio = audioPlayerRef.current;
      if (audio && !audio.paused && musicState.isPlaying && musicState.updatedBy === currentUserId) {
        // Feed position back to database so partner matches
        updateMusicState({
          isPlaying: true,
          playbackPosition: audio.currentTime,
          currentSongId: musicState.currentSongId
        });
      }
    }, 4500); // Send sync updates every 4.5s to keep alignment smooth but minimize database calls

    return () => clearInterval(interval);
  }, [musicState?.isPlaying, musicState?.currentSongId, isRadioActivated, currentUserId]);

  // Audio Playback event listeners inside element to capture end and start
  const handleLocalTogglePlay = async () => {
    if (!isRadioActivated) {
      setIsRadioActivated(true);
    }

    if (!musicState) return;

    const nextPlaying = !musicState.isPlaying;
    const currentPos = audioPlayerRef.current ? audioPlayerRef.current.currentTime : 0;

    await updateMusicState({
      isPlaying: nextPlaying,
      playbackPosition: currentPos,
      currentSongId: musicState.currentSongId
    });
  };

  const handleLocalChangeTrack = async (trackId: string) => {
    if (!isRadioActivated) {
      setIsRadioActivated(true);
    }

    await updateMusicState({
      isPlaying: true,
      playbackPosition: 0,
      currentSongId: trackId
    });
  };

  // Sync coordinates on-demand with master-control trigger
  const handleOnDemandSync = async () => {
    if (!isRadioActivated) {
      setIsRadioActivated(true);
    }
    const audio = audioPlayerRef.current;
    if (audio && musicState) {
      setIsSyncing(true);
      const newTrigger = Math.random();
      lastSyncTriggerRef.current = newTrigger;
      
      // Publish our current playback position as ground truth and signal partner
      await updateMusicState({
        isPlaying: musicState.isPlaying,
        playbackPosition: audio.currentTime,
        currentSongId: musicState.currentSongId,
        forceSyncTrigger: newTrigger
      });
      setTimeout(() => setIsSyncing(false), 1200);
    }
  };

  // ----------------------------------------------------
  // RECORDING IMPLEMENTATION
  // ----------------------------------------------------
  const handleStartRecording = async () => {
    setVoiceError(null);
    setRecordedBase64(null);
    setRecordingSeconds(0);
    voiceChunksRef.current = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setVoiceError("Tarayıcınız ses kaydını desteklemiyor.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          voiceChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const compositeBlob = new Blob(voiceChunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          setRecordedBase64(reader.result as string);
        };
        reader.readAsDataURL(compositeBlob);

        // Turn off stream tracks safely
        stream.getTracks().forEach(t => t.stop());
      };

      // Start actual recorder
      mediaRecorder.start(250);
      setIsRecording(true);

      // Start display timer
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.error(err);
      setVoiceError("Mikrofon izni verilmedi veya erişilemiyor.");
    }
  };

  const handleStopRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }

    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleSendVoiceMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordedBase64) return;

    try {
      await addVoiceMessage(
        recordedBase64,
        voiceNoteLabel.trim() || "Muhteşem Bir Sesli Not 💌",
        recordingSeconds || 3
      );
      // Reset after successful creation
      setRecordedBase64(null);
      setVoiceNoteLabel("");
      setRecordingSeconds(0);
    } catch (err) {
      console.error(err);
      setVoiceError("Sesli not kaydedilemedi.");
    }
  };

  // ----------------------------------------------------
  // PLAY VOICE NOTES WITH CHIME FALLBACK
  // ----------------------------------------------------
  const playVoiceMessage = (voice: VoiceMessage) => {
    if (!voicePlayerRef.current) return;

    if (playingVoiceId === voice.id) {
      // Pause if already playing same voice message
      voicePlayerRef.current.pause();
      setPlayingVoiceId(null);
      return;
    }

    setPlayingVoiceId(voice.id);
    setVoicePlayProgress(0);

    // Fallback cute chime synthesizer for seeded mock messages
    if (voice.audioData.startsWith("MOCK_AUDIO_DATA_")) {
      playMockSpeechSynth(voice.audioData);
      
      // Animate progress bar cleanly over mock duration
      let p = 0;
      const step = 100 / (voice.duration * 10);
      const timer = setInterval(() => {
        p += step;
        if (p >= 100) {
          clearInterval(timer);
          setPlayingVoiceId(null);
          setVoicePlayProgress(0);
        } else {
          setVoicePlayProgress(p);
        }
      }, 100);
      return;
    }

    // Actual HTML5 audio playback for user recorded tracks
    voicePlayerRef.current.src = voice.audioData;
    voicePlayerRef.current.load();
    
    // Wire up dynamic visual progress tracker
    voicePlayerRef.current.ontimeupdate = () => {
      if (voicePlayerRef.current) {
        const percent = (voicePlayerRef.current.currentTime / voicePlayerRef.current.duration) * 100;
        setVoicePlayProgress(percent || 0);
      }
    };

    voicePlayerRef.current.onended = () => {
      setPlayingVoiceId(null);
      setVoicePlayProgress(0);
    };

    voicePlayerRef.current.play().catch(err => {
      console.warn("Speech playback error:", err);
      // fallback ending
      setPlayingVoiceId(null);
    });
  };

  // Synthesis module generates romantic melodies to fulfill mock placeholders
  const playMockSpeechSynth = (type: string) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      
      const playFreq = (freq: number, start: number, length: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.18, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + length);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + length);
      };

      if (type.includes("SURPRISE")) {
        // Emre's morning romance arpeggio
        playFreq(329.63, now, 0.45); // E4
        playFreq(392.00, now + 0.15, 0.45); // G4
        playFreq(523.25, now + 0.3, 0.45);  // C5
        playFreq(659.25, now + 0.45, 0.85);  // E5
      } else {
        // Gokce's cute chime arpeggio
        playFreq(392.00, now, 0.35); // G4
        playFreq(440.00, now + 0.1, 0.35); // A4
        playFreq(523.25, now + 0.2, 0.35); // C5
        playFreq(587.33, now + 0.3, 0.35); // D5
        playFreq(698.46, now + 0.4, 0.7);  // F5
      }
    } catch(e) {
      console.warn(e);
    }
  };

  const handleDeleteVoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Bu sesli mesajı silmek istediğinize emin misiniz?")) {
      await deleteVoiceMessage(id);
      if (playingVoiceId === id) {
        setPlayingVoiceId(null);
      }
    }
  };

  const getActiveTrack = () => {
    if (!musicState) return ROMANTIC_PLAYLIST[0];
    return ROMANTIC_PLAYLIST.find(t => t.id === musicState.currentSongId) || ROMANTIC_PLAYLIST[0];
  };

  const currentTrack = getActiveTrack();

  return (
    <div className="space-y-6">
      {/* Description header card */}
      <div className="bg-white/5 rounded-3xl p-6 border border-white/10 backdrop-blur-md shadow-lg">
        <div className="flex items-center gap-3 pb-3 border-b border-white/10 mb-4">
          <div className="w-10 h-10 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center">
            <AudioLines className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h3 className="font-serif italic text-rose-100 text-lg">Müzik Odası & Sesli Günlükler</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block mt-0.5">Eş Zamanlı Melodiler, Sıcak Ses Notları</span>
          </div>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Uzakları yakın eden iki harika özellik bir arada! <b>Müzik Odasında</b> sevgilinizle aynı anda aynı şarkıyı dinleyin; siz başlattığınızda sevgilinizin telefonundan da şarkı başlayacaktır. <b>Sesli Notlar</b> alanında ise birbirinize günün sıcaklığını taşıyacak sesli hatıralar bırakabilirsiniz.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* SYNCED MUSIC STREAMING CARD */}
        <div className={`bg-gradient-to-br ${currentTrack.color} rounded-3xl p-6 border border-white/10 shadow-xl space-y-6 flex flex-col justify-between min-h-[460px] relative overflow-hidden backdrop-blur-sm transition-all duration-500`}>
          <div className="absolute top-0 right-0 p-3 opacity-15">
            <Music className="w-32 h-32 text-white" />
          </div>

          <div className="space-y-4 relative z-10">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 bg-black/40 border border-white/10 rounded-full text-[9px] font-bold text-rose-300 uppercase tracking-widest flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${musicState?.isPlaying ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`} />
                Radyo Canlı Yayını
              </span>

              <button
                onClick={handleOnDemandSync}
                disabled={isSyncing}
                className={`p-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 text-slate-350 hover:text-white transition-all text-[10px] font-bold cursor-pointer font-mono ${isSyncing ? "opacity-75" : ""}`}
                title="Şarkı Zamanını Eşitle"
              >
                {isSyncing ? "Eşitlendi! ✨" : "Eşzamanla ⚡"}
              </button>
            </div>

            {/* Rotating vinyl decoration */}
            <div className="flex flex-col items-center py-6">
              <div className="relative">
                <div className={`w-32 h-32 rounded-full bg-slate-950 border-4 border-slate-800 shadow-2xl flex items-center justify-center relative overflow-hidden ring-4 ring-rose-500/10 ${
                  isRadioActivated && musicState?.isPlaying ? "animate-spin" : ""
                }`} style={{ animationDuration: "14s" }}>
                  {/* Vinyl inner detail */}
                  <div className="w-12 h-12 rounded-full bg-rose-550 flex items-center justify-center border border-white/20">
                    <Heart className="w-5 h-5 text-white/80 fill-current" />
                  </div>
                  <div className="absolute inset-0 border border-white/5 rounded-full"></div>
                </div>

                {isRadioActivated && musicState?.isPlaying && (
                  <>
                    <Heart className="absolute -top-1 -right-1 w-4 h-4 text-rose-400 fill-current animate-bounce" style={{ animationDelay: "0.2s" }} />
                    <Heart className="absolute -bottom-1 -left-2 w-3.5 h-3.5 text-purple-400 fill-current animate-pulse" style={{ animationDelay: "0.5s" }} />
                    <Sparkles className="absolute top-1/2 -right-6 w-3 h-3 text-amber-400 animate-ping" />
                  </>
                )}
              </div>

              <div className="text-center mt-6 space-y-1">
                <h4 className="text-base font-serif italic text-white font-bold">{currentTrack.title}</h4>
                <p className="text-[10px] text-slate-450 uppercase tracking-wider font-bold">{currentTrack.artist}</p>
              </div>
            </div>
          </div>

          {/* Sync Radio warning placeholder */}
          {!isRadioActivated && (
            <div className="bg-black/50 border border-rose-500/20 p-3 rounded-2xl relative z-10 text-center space-y-2">
              <p className="text-[10px] text-amber-300 font-medium">Auto-play engellerini aşmak ve senkronize çalmayı etkinleştirmek için radyoyu aktifleştirin.</p>
              <button
                onClick={() => {
                  setIsRadioActivated(true);
                  if (audioPlayerRef.current) audioPlayerRef.current.play().catch(() => {});
                }}
                className="px-4 py-1.5 bg-rose-500 hover:bg-rose-600 text-white text-[10px] font-bold uppercase rounded-xl transition-all cursor-pointer"
              >
                Radyoyu Aktifleştir
              </button>
            </div>
          )}

          {/* Synced Controls */}
          <div className="space-y-3 relative z-10">
            <div className="flex justify-center items-center gap-4">
              <button
                onClick={handleLocalTogglePlay}
                className="w-12 h-12 rounded-full bg-[#16141c] hover:bg-[#1f1c27] text-white flex items-center justify-center border border-white/10 transition-transform active:scale-95 shadow-lg cursor-pointer"
              >
                {musicState?.isPlaying ? (
                  <Pause className="w-5 h-5 text-rose-400 fill-current" />
                ) : (
                  <Play className="w-5 h-5 text-emerald-400 fill-current translate-x-0.5" />
                )}
              </button>
            </div>

            {/* Hidden HTML5 Native Player in background */}
            <audio 
              ref={audioPlayerRef} 
              loop
              preload="auto"
            />

            {/* List Selection of Romantic Tracks */}
            <div className="bg-[#100f16]/90 border border-white/5 rounded-2xl p-2 max-h-[140px] overflow-y-auto scrollbar-none space-y-1">
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest px-2 pt-1 pb-1.5">Şarkı Listesi (Beraber Seçin)</p>
              {ROMANTIC_PLAYLIST.map((track) => {
                const isSelected = musicState?.currentSongId === track.id;
                return (
                  <button
                    key={track.id}
                    onClick={() => handleLocalChangeTrack(track.id)}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                      isSelected 
                        ? "bg-rose-500/15 text-rose-300 border border-rose-500/20" 
                        : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                    }`}
                  >
                    <div className="flex items-center gap-2 overflow-hidden truncate">
                      <Music className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-rose-400 animate-bounce" : "text-slate-600"}`} />
                      <div className="truncate">
                        <span className="font-semibold block truncate leading-none">{track.title}</span>
                        <span className="text-[9px] text-slate-550 block">{track.artist}</span>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="text-[9px] uppercase font-mono tracking-widest text-emerald-400 font-bold">Çalıyor</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* HEARTFELT INTERACTIVE VOICE MESSAGES CO-DIARY */}
        <div className="bg-[#17151e] rounded-3xl p-6 border border-white/5 shadow-2xl space-y-5 flex flex-col justify-between min-h-[460px]">
          {/* Header */}
          <div className="space-y-4">
            <h4 className="font-serif italic text-rose-100 text-base border-b border-white/10 pb-2 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Mic className="w-4.5 h-4.5 text-rose-400" /> Sesli Mesaj Günlüklerimiz
              </span>
              <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">Sesiniz Ondadır</span>
            </h4>

            {/* Recoding Box Frame Trigger */}
            <div className="bg-black/30 rounded-2xl p-4 border border-white/5 flex flex-col items-center justify-center text-center gap-4 relative overflow-hidden min-h-[140px]">
              {isRecording ? (
                <>
                  <div className="w-12 h-12 rounded-full bg-rose-550/20 border-2 border-rose-500 flex items-center justify-center text-rose-400 animate-pulse">
                    <Mic className="w-5 h-5 animate-bounce" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-rose-300">Sesiniz Kaydediliyor...</p>
                    <p className="font-mono text-lg font-bold text-white tracking-widest">
                      00:{String(recordingSeconds).padStart(2, '0')}
                    </p>
                  </div>
                  <button
                    onClick={handleStopRecording}
                    className="px-5 py-1.5 bg-rose-650 hover:bg-rose-550 active:bg-rose-700 text-white rounded-xl text-[10px] font-bold uppercase transition-colors cursor-pointer"
                  >
                    Kaydı Durdur ⏹️
                  </button>
                </>
              ) : recordedBase64 ? (
                <form onSubmit={handleSendVoiceMessage} className="w-full space-y-3">
                  <div className="flex items-center justify-center gap-2 text-rose-450 text-xs font-bold font-mono">
                    <AudioLines className="w-4 h-4 animate-pulse" /> Kayıt Tamamlandı ({recordingSeconds}s)
                  </div>
                  
                  <input
                    type="text"
                    value={voiceNoteLabel}
                    onChange={(e) => setVoiceNoteLabel(e.target.value)}
                    placeholder="Örn: 'Sırf canım sıkıldığı için... 🥰'"
                    maxLength={50}
                    className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-rose-455 font-medium"
                    required
                  />

                  <div className="flex gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => setRecordedBase64(null)}
                      className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-350 rounded-xl text-[10px] font-bold uppercase cursor-pointer"
                    >
                      Sil
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1.5"
                    >
                      Gönder <Send className="w-3 h-3" />
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-400">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-300">Sesli Not Bırak</p>
                    <p className="text-[10px] text-slate-500">Mikrofona fısıldayın ve ona can sıcak bir selam bırakın</p>
                  </div>
                  <button
                    onClick={handleStartRecording}
                    className="px-5 py-2 bg-rose-500/80 hover:bg-rose-500 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest shadow-md transition-transform cursor-pointer"
                  >
                    Kayıt Almaya Başla 🎙️
                  </button>
                </>
              )}

              {voiceError && (
                <div className="text-[10px] text-rose-450 font-bold bg-rose-500/10 px-2.5 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {voiceError}
                </div>
              )}
            </div>
          </div>

          {/* Hidden voice notes speech element */}
          <audio ref={voicePlayerRef} className="hidden" />

          {/* Audio notes library logs */}
          <div className="flex-1 space-y-2 mt-4">
            <span className="text-[9px] text-slate-550 font-bold uppercase tracking-wider block">Gelen Sesli Not Sandığı ({voices.length})</span>
            
            <div className="max-h-[170px] overflow-y-auto scrollbar-none space-y-2">
              {voices.length === 0 ? (
                <div className="text-center py-6 text-slate-600 italic text-[11px] font-serif">
                  Henüz kaydedilmiş ses kutusu bulunmuyor. İlk sesli sevgini sen bırak!
                </div>
              ) : (
                voices.map((voice) => {
                  const isThisPlaying = playingVoiceId === voice.id;
                  const isMine = voice.createdBy === currentUserId;
                  return (
                    <div 
                      key={voice.id}
                      className="bg-black/25 border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between gap-2.5 hover:border-white/10 transition-all shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 overflow-hidden">
                          <button
                            onClick={() => playVoiceMessage(voice)}
                            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-md cursor-pointer transition-colors ${
                              isThisPlaying ? "bg-rose-500 text-white animate-pulse" : "bg-white/5 hover:bg-white/10 text-rose-300"
                            }`}
                          >
                            {isThisPlaying ? (
                              <Square className="w-3 h-3 fill-current" />
                            ) : (
                              <Play className="w-3 h-3 fill-current translate-x-0.5" />
                            )}
                          </button>
                          
                          <div className="overflow-hidden truncate">
                            <span className="text-xs font-serif italic text-slate-200 block truncate leading-none mb-1">
                              "{voice.title}"
                            </span>
                            <span className="text-[9.5px] text-slate-500 block leading-none font-bold">
                              {voice.createdByName} • {voice.duration}s
                            </span>
                          </div>
                        </div>

                        {/* Delete trigger */}
                        <button
                          onClick={(e) => handleDeleteVoice(voice.id, e)}
                          className="p-1.5 text-slate-500 hover:text-rose-500 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                          title="Sil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Mini Visual Audio Wavebar Track */}
                      {isThisPlaying ? (
                        <div className="w-full bg-slate-950 rounded-full h-1 relative overflow-hidden">
                          <div 
                            className="bg-rose-500 h-full transition-all duration-100"
                            style={{ width: `${voicePlayProgress}%` }}
                          />
                        </div>
                      ) : (
                        <div className="w-full bg-white/5 rounded-full h-0.5 relative overflow-hidden" />
                      )}

                      <div className="flex items-center justify-between text-[8px] text-slate-655 font-semibold text-right">
                        <span>
                          {isMine ? "Giden Sesli Not" : "Gelen Sesli Not"}
                        </span>
                        <span>
                          {new Date(voice.createdAt).toLocaleDateString("tr-TR", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
