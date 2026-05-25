import React, { useState, useEffect } from "react";
import { DailyQuiz } from "../types";
import { subscribeToQuiz, submitQuizAnswer, isMockMode } from "../firebase";
import { Lock, Unlock, Sparkles, Send, Calendar, CheckCircle2, RotateCw } from "lucide-react";

interface QuizTabProps {
  currentUserId: string;
  partnerName: string | null;
}

export default function QuizTab({ currentUserId, partnerName }: QuizTabProps) {
  const [dateId] = useState(() => new Date().toISOString().split("T")[0]); // formatted today YYYY-MM-DD
  const [quiz, setQuiz] = useState<DailyQuiz | null>(null);
  const [answerInput, setAnswerInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingQuestion, setIsFetchingQuestion] = useState(false);
  
  const [questionError, setQuestionError] = useState("");

  const loadDailyQuestion = async (forceRefresh = false) => {
    setIsFetchingQuestion(true);
    setQuestionError("");
    try {
      const response = await fetch("/api/gemini/quiz-question");
      const data = await response.json();
      if (data.question) {
        // Submit quiz container to DB if not present
        await submitQuizAnswer(dateId, data.question, ""); // initialize but empty answer
      }
    } catch (err) {
      console.error(err);
      setQuestionError("Soru yüklenirken bir sorun oluştu.");
    } finally {
      setIsFetchingQuestion(false);
    }
  };

  useEffect(() => {
    // Subscribe to today's quiz
    const unsub = subscribeToQuiz(dateId, (fetchedQuiz) => {
      setQuiz(fetchedQuiz);
    });

    return () => unsub && unsub();
  }, [dateId]);

  // If no quiz exists today, load it from Gemini
  useEffect(() => {
    if (quiz === null && !isFetchingQuestion) {
      loadDailyQuestion();
    }
  }, [quiz]);

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerInput.trim() || !quiz) return;

    setIsSubmitting(true);
    try {
      await submitQuizAnswer(dateId, quiz.question, answerInput.trim());
      setAnswerInput("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const myAnswer = quiz?.answers?.[currentUserId]?.text || "";
  
  // Find partner's UID inside answers map (the key that is NOT currentUserId)
  const partnerUid = Object.keys(quiz?.answers || {}).find(uid => uid !== currentUserId);
  const partnerAnswerObj = partnerUid ? quiz?.answers?.[partnerUid] : null;

  // Have both answered? We only reveal partner's answer if current user has answered!
  // Note: we check if myAnswer exists and is non-empty, and partnerAnswer exists and is non-empty.
  const hasMyAnswer = myAnswer.length > 0;
  const hasPartnerAnswer = partnerAnswerObj && partnerAnswerObj.text.length > 0;
  const isRevealed = hasMyAnswer && hasPartnerAnswer;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Daily Quiz Jumbotron Card */}
      <div className="bg-gradient-to-br from-[#1f1a2e]/90 to-[#120e20]/95 text-white rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl relative overflow-hidden">
        {/* Decorative ambient bubbles */}
        <div className="absolute top-0 right-0 w-36 h-36 bg-rose-500/5 rounded-full -mr-10 -mt-10 blur-xl" />
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-rose-400/5 rounded-full -ml-8 -mb-8 blur-xl" />

        <div className="relative space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/5 border border-white/5 rounded-full text-xs font-semibold text-rose-350">
              <Sparkles className="w-3.5 h-3.5 text-rose-400 fill-rose-450" />
              Günün Ortak Keşfi
            </span>
            <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono tracking-wide">
              <Calendar className="w-3.5 h-3.5 text-rose-450/70" />
              {new Date().toLocaleDateString("tr-TR", { month: "short", day: "numeric", weekday: "long" })}
            </span>
          </div>

          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-serif italic text-rose-100 tracking-tight leading-snug">
              {isFetchingQuestion ? "Gemini yeni bir keşif sorusu tasarlıyor..." : quiz?.question || "Keşif sorusu hazırlanıyor..."}
            </h3>
            {questionError && <p className="text-xs text-rose-400 font-semibold">{questionError}</p>}
          </div>

          {/* Refresh action */}
          <div className="flex justify-end pt-2">
            <button
              onClick={() => loadDailyQuestion(true)}
              disabled={isFetchingQuestion}
              className="text-slate-350 hover:text-white text-xs font-semibold flex items-center gap-1.5 opacity-90 hover:opacity-100 transition-opacity cursor-pointer bg-white/5 px-3 py-1.5 rounded-xl border border-white/5 active:bg-white/10 disabled:opacity-50"
            >
              <RotateCw className={`w-3 h-3 text-rose-400 ${isFetchingQuestion ? "animate-spin" : ""}`} />
              Soruyu Değiştir (Gemini)
            </button>
          </div>
        </div>
      </div>

      {/* Answers Display Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* User's Answer Panel */}
        <div className="bg-white/5 rounded-3xl p-6 border border-white/10 shadow-xl backdrop-blur-md flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between col-span-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono">Senin Cevabın</span>
              {hasMyAnswer && (
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Gönderildi
                </span>
              )}
            </div>

            {hasMyAnswer ? (
              <p className="text-slate-300 text-sm leading-relaxed p-4 bg-white/5 rounded-2xl border border-white/5 italic">
                "{myAnswer}"
              </p>
            ) : (
              <form onSubmit={handleSubmitAnswer} className="space-y-3">
                <textarea
                  placeholder="Sevgiline söylemek istediğin cevabın... (Eşinin bunu görmesi için senin de göndermen gerekir)"
                  value={answerInput}
                  onChange={(e) => setAnswerInput(e.target.value)}
                  rows={4}
                  required
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white focus:outline-none focus:border-rose-450 transition-colors resize-none placeholder-slate-600"
                />
                <button
                  type="submit"
                  disabled={isSubmitting || !answerInput.trim()}
                  className="w-full py-2.5 bg-rose-500/80 hover:bg-rose-500 active:bg-rose-600 text-white rounded-2xl text-sm font-semibold border border-rose-400/20 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-4 h-4" />
                  Cevabımı Kaydet
                </button>
              </form>
            )}
          </div>

          <div className="text-[10px] text-slate-500 font-medium font-mono uppercase tracking-wider">
            🔒 Sadece sevgilinle aranda saklanır.
          </div>
        </div>

        {/* Partner's Answer Panel */}
        <div className="bg-white/5 rounded-3xl p-6 border border-white/10 shadow-xl backdrop-blur-md flex flex-col justify-between gap-4 min-h-60 relative overflow-hidden">
          <div className="space-y-3 h-full flex flex-col justify-between">
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest font-mono mb-2">
                {partnerName || "Ortağının"} Cevabı
              </span>

              {/* Blurred Cover for unanswered cases */}
              {!isRevealed ? (
                <div className="relative py-8 flex flex-col items-center justify-center text-center space-y-3 select-none h-full min-h-[140px]">
                  {/* Frosted glass backdrop blur effect */}
                  <div className="absolute inset-0 bg-[#161220]/75 backdrop-blur-md rounded-2xl border border-white/5" />
                  
                  <div className="relative z-10 space-y-3 flex flex-col items-center">
                    <div className="p-3 bg-rose-500/10 text-rose-400 rounded-full border border-rose-500/20">
                      <Lock className="w-5 h-5 animate-pulse" />
                    </div>
                    
                    {!hasMyAnswer ? (
                      <div className="space-y-1">
                        <p className="font-bold text-rose-200 text-sm">Cevap Kilitli 🔒</p>
                        <p className="text-[11px] text-slate-400 max-w-xs px-2 leading-relaxed">
                          Sevgilinin cevabını görmek için önce kendi cevabını yazıp göndermelisin.
                        </p>
                      </div>
                    ) : !hasPartnerAnswer ? (
                      <div className="space-y-1">
                        <p className="font-bold text-amber-200 text-sm">Sevgilin Henüz Cevaplamadı ⏳</p>
                        <p className="text-[11px] text-slate-400 max-w-xs px-2 leading-relaxed">
                          Sen cevabını girdin! Sevgilin de yanıtını gönderdiği an birbirinizin cevabını göreceksiniz.
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-300 bg-rose-950/40 border border-rose-500/20 px-2 py-0.5 rounded-full mb-1 font-mono uppercase tracking-wider">
                    <Unlock className="w-3 h-3" /> Kilitsiz & Görünür
                  </span>
                  <p className="text-slate-300 text-sm leading-relaxed p-4 bg-white/5 rounded-2xl border border-white/5 italic">
                    "{partnerAnswerObj?.text}"
                  </p>
                </div>
              )}
            </div>

            {isRevealed && (
              <div className="text-[11px] text-slate-400 flex items-center gap-1.5 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-500 inline" />
                <span>Birbirinizi ne güzel tanıyorsunuz! 🤍</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
