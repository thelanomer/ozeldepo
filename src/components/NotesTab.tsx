import React, { useState, useEffect } from "react";
import { SharedNote, TodoItem } from "../types";
import { subscribeToNotes, addSharedNote, updateSharedNote, deleteSharedNote } from "../firebase";
import { Pin, Trash2, Plus, Check, Square, CheckSquare, Sparkles, StickyNote, Filter, Circle, Edit3 } from "lucide-react";

const CARD_COLORS = [
  { id: "rose", bg: "bg-rose-950/30 border-rose-500/30", accent: "text-rose-400", bgBar: "bg-rose-500" },
  { id: "amber", bg: "bg-amber-950/30 border-amber-500/30", accent: "text-amber-400", bgBar: "bg-amber-500" },
  { id: "teal", bg: "bg-teal-950/30 border-teal-500/30", accent: "text-teal-400", bgBar: "bg-teal-500" },
  { id: "indigo", bg: "bg-indigo-950/30 border-indigo-500/30", accent: "text-indigo-400", bgBar: "bg-indigo-500" },
  { id: "purple", bg: "bg-purple-950/30 border-purple-500/30", accent: "text-purple-400", bgBar: "bg-purple-500" },
  { id: "neutral", bg: "bg-white/5 border-white/10", accent: "text-slate-300", bgBar: "bg-slate-400" }
];

interface NotesTabProps {
  currentUserId: string;
}

export default function NotesTab({ currentUserId }: NotesTabProps) {
  const [notes, setNotes] = useState<SharedNote[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedColor, setSelectedColor] = useState("rose");
  const [filterType, setFilterType] = useState<"all" | "pinned" | "todo">("all");

  // Form states
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  
  // Note editing states
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingContent, setEditingContent] = useState("");
  
  const handleStartEdit = (note: SharedNote) => {
    setEditingNoteId(note.id);
    setEditingTitle(note.title);
    setEditingContent(note.content);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editingTitle.trim() && !editingContent.trim()) return;
    await updateSharedNote(id, {
      title: editingTitle.trim() || "Başlıksız Not 📝",
      content: editingContent.trim()
    });
    setEditingNoteId(null);
  };
  
  // Todo creation helper inside note creation
  const [todoBuffer, setTodoBuffer] = useState("");
  const [subTodos, setSubTodos] = useState<string[]>([]);

  useEffect(() => {
    const unsub = subscribeToNotes((fetchedNotes) => {
      setNotes(fetchedNotes);
    });
    return () => unsub && unsub();
  }, []);

  const handleAddTodoToBuffer = () => {
    if (todoBuffer.trim()) {
      setSubTodos([...subTodos, todoBuffer.trim()]);
      setTodoBuffer("");
    }
  };

  const handleRemoveTodoFromBuffer = (idx: number) => {
    setSubTodos(subTodos.filter((_, i) => i !== idx));
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;

    const todoItems: TodoItem[] = subTodos.map(text => ({
      id: "todo-" + Math.random().toString(36).substring(2, 9),
      text,
      isDone: false
    }));

    await addSharedNote({
      title: title.trim() || "Başlıksız Not 📝",
      content: content.trim(),
      isPinned,
      color: selectedColor,
      isCompleted: false,
      todoItems
    });

    // Reset fields
    setTitle("");
    setContent("");
    setIsPinned(false);
    setSubTodos([]);
  };

  const TogglePin = async (note: SharedNote) => {
    await updateSharedNote(note.id, { isPinned: !note.isPinned });
  };

  const handleToggleTodo = async (note: SharedNote, todoId: string) => {
    const updatedTodos = note.todoItems?.map(item => {
      if (item.id === todoId) {
        return { ...item, isDone: !item.isDone };
      }
      return item;
    }) || [];

    await updateSharedNote(note.id, { todoItems: updatedTodos });
  };

  const handleDelete = async (id: string) => {
    if (confirm("Bu notu silmek istediğinize emin misiniz?")) {
      await deleteSharedNote(id);
    }
  };

  const filteredNotes = notes.filter((note) => {
    const textMatch = note.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                      note.content.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (!textMatch) return false;
    if (filterType === "pinned") return note.isPinned;
    if (filterType === "todo") return note.todoItems && note.todoItems.length > 0;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top dashboard query and switches */}
      <div className="flex flex-col md:flex-row items-center gap-4 justify-between bg-white/5 rounded-3xl p-4 border border-white/10 backdrop-blur-md shadow-lg">
        <div className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Ortak notlarda ara..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-4 pr-10 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white focus:outline-none focus:border-rose-450 transition-colors placeholder-slate-600"
          />
        </div>

        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <button
            onClick={() => setFilterType("all")}
            className={`px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-all whitespace-nowrap ${
              filterType === "all" ? "bg-rose-500/80 text-white" : "bg-white/5 text-slate-400 hover:bg-white/10"
            }`}
          >
            Tüm Notlar ({notes.length})
          </button>
          <button
            onClick={() => setFilterType("pinned")}
            className={`px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              filterType === "pinned" ? "bg-rose-500/85 text-white" : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-rose-300"
            }`}
          >
            <Pin className="w-3.5 h-3.5" /> Sabitlenenler ({notes.filter(n => n.isPinned).length})
          </button>
          <button
            onClick={() => setFilterType("todo")}
            className={`px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 whitespace-nowrap ${
              filterType === "todo" ? "bg-rose-500/85 text-white" : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-rose-300"
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" /> Görev Listeleri
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Note Creator Section */}
        <div className="bg-[#1a1821] rounded-3xl p-6 border border-white/5 shadow-2xl space-y-4 lg:sticky lg:top-4">
          <div className="flex items-center gap-2 pb-2 border-b border-white/10">
            <StickyNote className="w-5 h-5 text-rose-400" />
            <h4 className="font-serif italic text-rose-100 text-lg">Yeni Ortak Not</h4>
          </div>

          <form onSubmit={handleCreateNote} className="space-y-4">
            <div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Not Başlığı..."
                maxLength={80}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm font-semibold text-white focus:outline-none focus:border-rose-450 transition-colors placeholder-slate-600"
                required
              />
            </div>

            <div>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Aklına gelen tatlı bir fikir, alınacaklar listesi veya hatırlatıcı..."
                rows={4}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-2xl text-sm text-white focus:outline-none focus:border-rose-450 transition-colors placeholder-slate-600 resize-none"
              />
            </div>

            {/* In-Note checklist building */}
            <div className="space-y-2 bg-white/5 rounded-2xl p-3 border border-white/10">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Görev / Madde Ekle</span>
              
              <div className="flex gap-2">
                <input
                  type="text"
                  value={todoBuffer}
                  onChange={(e) => setTodoBuffer(e.target.value)}
                  placeholder="Sevgilim bunu unutma..."
                  className="flex-1 px-3 py-2 bg-black/20 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-rose-400 placeholder-slate-600"
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddTodoToBuffer())}
                />
                <button
                  type="button"
                  onClick={handleAddTodoToBuffer}
                  className="p-2 bg-rose-550/80 hover:bg-rose-500 text-white rounded-xl cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {subTodos.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/10">
                  {subTodos.map((td, index) => (
                    <div key={index} className="flex items-center justify-between bg-black/10 px-2.5 py-1.5 rounded-lg border border-white/5 text-xs">
                      <span className="text-slate-300">{td}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTodoFromBuffer(index)}
                        className="text-rose-400 hover:text-rose-500 font-bold"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Custom Color Selector */}
            <div>
              <span className="block text-[9px] font-bold text-slate-500 uppercase tracking-wider mb-2">Not Rengi</span>
              <div className="flex gap-2">
                {CARD_COLORS.map((c) => {
                  const bgClass = c.id === "rose" ? "bg-rose-500/80" :
                                  c.id === "amber" ? "bg-amber-500/80" :
                                  c.id === "teal" ? "bg-teal-500/85" :
                                  c.id === "indigo" ? "bg-indigo-500/85" :
                                  c.id === "purple" ? "bg-purple-500/85" : "bg-slate-400/80";
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedColor(c.id)}
                      className={`w-6 h-6 rounded-full ${bgClass} cursor-pointer transition-transform relative ${
                        selectedColor === c.id ? "scale-125 ring-2 ring-rose-400 ring-offset-1" : "hover:scale-110"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Pinned toggle option */}
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="rounded border-white/10 text-rose-500 focus:ring-rose-400 bg-black/25"
                />
                Panoya Sabitle
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-rose-500/80 hover:bg-rose-500 active:bg-rose-600 text-white rounded-2xl text-sm font-semibold transition-transform cursor-pointer shadow-md flex items-center justify-center gap-2 border border-rose-400/20"
            >
              <Plus className="w-4 h-4" />
              Notu Panoya As
            </button>
          </form>
        </div>

        {/* Notes Grid List display */}
        <div className="lg:col-span-2 space-y-4">
          {filteredNotes.length === 0 ? (
            <div className="bg-white/5 rounded-3xl p-12 border border-white/10 text-center space-y-3 backdrop-blur-md">
              <StickyNote className="w-12 h-12 text-slate-600 mx-auto" style={{ strokeWidth: "1.2px" }} />
              <p className="text-slate-400 font-semibold text-sm">Hiç ortak not bulunamadı</p>
              <p className="text-xs text-slate-500">Sevgilinizle beraber düzenlemek için ilk notunuzu şimdi asın!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredNotes.map((note) => {
                const colorConfig = CARD_COLORS.find(c => c.id === note.color) || CARD_COLORS[0];
                const isEditing = editingNoteId === note.id;
                return (
                  <div
                    key={note.id}
                    className={`rounded-3xl border p-5 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between backdrop-blur-md ${colorConfig.bg}`}
                  >
                    <div>
                      {/* Note Header Area */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            className="flex-1 px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-rose-450"
                            placeholder="Başlık..."
                          />
                        ) : (
                          <h5 className="font-serif italic text-rose-100 text-base leading-tight">
                            {note.title}
                          </h5>
                        )}
                        
                        <div className="flex gap-1.5 shrink-0">
                          {!isEditing && (
                            <>
                              <button
                                onClick={() => handleStartEdit(note)}
                                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-500 hover:text-rose-450 cursor-pointer transition-colors"
                                title="Notu Düzenle"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>

                              <button
                                onClick={() => TogglePin(note)}
                                className={`p-1.5 rounded-lg hover:bg-white/10 cursor-pointer transition-colors ${
                                  note.isPinned ? "text-rose-450" : "text-slate-500"
                                }`}
                                title="Sabitle"
                              >
                                <Pin className="w-4 h-4 fill-current" />
                              </button>
                            </>
                          )}
                          
                          <button
                            onClick={() => handleDelete(note.id)}
                            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-500 hover:text-rose-450 cursor-pointer transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-3 mb-4">
                          <textarea
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            className="w-full px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-slate-200 focus:outline-none focus:border-rose-450 resize-none font-sans"
                            rows={3}
                            placeholder="İçerik..."
                          />
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => setEditingNoteId(null)}
                              className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-slate-350 border border-white/10 rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                            >
                              Vazgeç
                            </button>
                            <button
                              onClick={() => handleSaveEdit(note.id)}
                              className="px-2.5 py-1 bg-rose-500/85 hover:bg-rose-505 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                            >
                              Kaydet
                            </button>
                          </div>
                        </div>
                      ) : (
                        note.content && (
                          <p className="text-xs text-slate-300 leading-relaxed mb-4 whitespace-pre-line">
                            {note.content}
                          </p>
                        )
                      )}

                      {/* Nested Checklists (To-Dos) Display */}
                      {note.todoItems && note.todoItems.length > 0 && (
                        <div className="space-y-2 border-t border-white/10 pt-3 mb-4">
                          <p className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Görevler</p>
                          <div className="space-y-1.5">
                            {note.todoItems.map((todo) => (
                              <button
                                key={todo.id}
                                onClick={() => handleToggleTodo(note, todo.id)}
                                className="w-full text-left flex items-start gap-2 py-1 px-1.5 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                              >
                                {todo.isDone ? (
                                  <CheckSquare className={`w-4 h-4 shrink-0 rounded ${colorConfig.accent}`} />
                                ) : (
                                  <Square className="w-4 h-4 shrink-0 rounded text-slate-500" />
                                )}
                                <span className={`text-xs ${todo.isDone ? "line-through text-slate-500" : "text-slate-300"}`}>
                                  {todo.text}
                                </span>
                              </button>
                            ))}
                          </div>

                          {/* Fast completion meter */}
                          <div className="pt-2">
                            <div className="flex justify-between text-[9px] font-bold text-slate-500 mb-1">
                              <span>İlerleme Barı</span>
                              <span>
                                {Math.round(
                                  (note.todoItems.filter(t => t.isDone).length / note.todoItems.length) * 100
                                )}%
                              </span>
                            </div>
                            <div className="w-full bg-white/5 rounded-full h-1 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  note.color === "rose" ? "bg-rose-500" :
                                  note.color === "amber" ? "bg-amber-500" :
                                  note.color === "teal" ? "bg-teal-500" :
                                  note.color === "indigo" ? "bg-indigo-500" :
                                  note.color === "purple" ? "bg-purple-500" : "bg-slate-400"
                                }`}
                                style={{
                                  width: `${(note.todoItems.filter(t => t.isDone).length / note.todoItems.length) * 100}%`
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Footer - createdBy indicators */}
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-2 border-t border-white/10 mt-2">
                      <span>Ekleyen: <b className="text-slate-400">{note.createdByName}</b></span>
                      <span>
                        {new Date(note.updatedAt).toLocaleDateString("tr-TR", {
                          month: "short",
                          day: "numeric"
                        })}
                      </span>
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
