import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Music, AudioWaveform, Volume2, Trash2, Download, 
  Search, Library, Loader2, Play, Pause, Tag, X, Plus 
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface AudioItem {
  id: string;
  name: string;
  description: string | null;
  audio_type: string;
  audio_content: string;
  voice_id: string | null;
  language: string | null;
  duration_seconds: number | null;
  prompt: string | null;
  tags: string[] | null;
  created_at: string;
}

interface AudioLibraryProps {
  onSelectAudio?: (audio: AudioItem) => void;
}

const AUDIO_CATEGORIES = [
  { value: "all", label: "Todos" },
  { value: "marketing", label: "Marketing" },
  { value: "notificacao", label: "Notificação" },
  { value: "jingle", label: "Jingle" },
  { value: "podcast", label: "Podcast" },
  { value: "campanha", label: "Campanha" },
  { value: "outro", label: "Outro" },
];

export default function AudioLibrary({ onSelectAudio }: AudioLibraryProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterTag, setFilterTag] = useState<string>("all");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [editingTagsId, setEditingTagsId] = useState<string | null>(null);
  const [newTag, setNewTag] = useState("");

  useEffect(() => {
    if (user) {
      loadAudios();
    }
  }, [user]);

  const loadAudios = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("audio_library")
        .select("*")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAudios(data || []);
    } catch (error) {
      console.error("Error loading audios:", error);
      toast({ title: "Erro", description: "Falha ao carregar biblioteca", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const deleteAudio = async (id: string) => {
    try {
      const { error } = await supabase
        .from("audio_library")
        .delete()
        .eq("id", id);

      if (error) throw error;
      setAudios((prev) => prev.filter((a) => a.id !== id));
      toast({ title: "Áudio excluído" });
    } catch (error) {
      console.error("Error deleting audio:", error);
      toast({ title: "Erro", description: "Falha ao excluir áudio", variant: "destructive" });
    }
  };

  const addTagToAudio = async (audioId: string, tag: string) => {
    const audio = audios.find(a => a.id === audioId);
    if (!audio || !tag.trim()) return;

    const currentTags = audio.tags || [];
    if (currentTags.includes(tag.toLowerCase())) {
      toast({ title: "Tag já existe" });
      return;
    }

    const newTags = [...currentTags, tag.toLowerCase()];
    
    try {
      const { error } = await supabase
        .from("audio_library")
        .update({ tags: newTags })
        .eq("id", audioId);

      if (error) throw error;
      setAudios(prev => prev.map(a => a.id === audioId ? { ...a, tags: newTags } : a));
      setNewTag("");
      toast({ title: "Tag adicionada" });
    } catch (error) {
      console.error("Error adding tag:", error);
      toast({ title: "Erro", description: "Falha ao adicionar tag", variant: "destructive" });
    }
  };

  const removeTagFromAudio = async (audioId: string, tag: string) => {
    const audio = audios.find(a => a.id === audioId);
    if (!audio) return;

    const newTags = (audio.tags || []).filter(t => t !== tag);
    
    try {
      const { error } = await supabase
        .from("audio_library")
        .update({ tags: newTags })
        .eq("id", audioId);

      if (error) throw error;
      setAudios(prev => prev.map(a => a.id === audioId ? { ...a, tags: newTags } : a));
      toast({ title: "Tag removida" });
    } catch (error) {
      console.error("Error removing tag:", error);
    }
  };

  const playAudio = (audio: AudioItem) => {
    if (audioElement) {
      audioElement.pause();
      setAudioElement(null);
    }

    if (playingId === audio.id) {
      setPlayingId(null);
      return;
    }

    const audioUrl = `data:audio/mpeg;base64,${audio.audio_content}`;
    const newAudio = new Audio(audioUrl);
    
    newAudio.onended = () => {
      setPlayingId(null);
      setAudioElement(null);
    };

    newAudio.play();
    setAudioElement(newAudio);
    setPlayingId(audio.id);
  };

  const downloadAudio = (audio: AudioItem) => {
    const link = document.createElement("a");
    link.href = `data:audio/mpeg;base64,${audio.audio_content}`;
    link.download = `${audio.name.replace(/\s+/g, '-')}-${Date.now()}.mp3`;
    link.click();
    toast({ title: "Download iniciado" });
  };

  // Get all unique tags from audios
  const allTags = Array.from(new Set(audios.flatMap(a => a.tags || [])));

  const filteredAudios = audios.filter((audio) => {
    const matchesSearch = audio.name.toLowerCase().includes(search.toLowerCase()) ||
      (audio.prompt?.toLowerCase().includes(search.toLowerCase()));
    const matchesType = filterType === "all" || audio.audio_type === filterType;
    const matchesTag = filterTag === "all" || (audio.tags || []).includes(filterTag);
    return matchesSearch && matchesType && matchesTag;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'music': return <Music className="w-4 h-4 text-purple-500" />;
      case 'sfx': return <AudioWaveform className="w-4 h-4 text-yellow-500" />;
      case 'tts': return <Volume2 className="w-4 h-4 text-blue-500" />;
      default: return <Music className="w-4 h-4" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'music': return 'Música';
      case 'sfx': return 'Efeito Sonoro';
      case 'tts': return 'Voz (TTS)';
      default: return type;
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Library className="w-4 h-4" />
          Biblioteca de Áudios
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Library className="w-5 h-5 text-purple-500" />
            Biblioteca de Áudios
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar áudios..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="music">Músicas</SelectItem>
                  <SelectItem value="sfx">Efeitos</SelectItem>
                  <SelectItem value="tts">Vozes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {allTags.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Tag className="w-3 h-3 text-muted-foreground" />
                <Badge 
                  variant={filterTag === "all" ? "default" : "outline"}
                  className="cursor-pointer text-xs"
                  onClick={() => setFilterTag("all")}
                >
                  Todas
                </Badge>
                {allTags.map(tag => (
                  <Badge 
                    key={tag}
                    variant={filterTag === tag ? "default" : "outline"}
                    className="cursor-pointer text-xs"
                    onClick={() => setFilterTag(tag)}
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Audio List */}
          <ScrollArea className="h-[400px] pr-4">
            {isLoading ? (
              <div className="flex items-center justify-center h-32">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : filteredAudios.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Music className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Nenhum áudio na biblioteca</p>
                <p className="text-xs mt-1">Gere áudios no BADARO IA e salve aqui</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredAudios.map((audio) => (
                  <div
                    key={audio.id}
                    className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors"
                  >
                    {/* Play Button */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      onClick={() => playAudio(audio)}
                    >
                      {playingId === audio.id ? (
                        <Pause className="w-5 h-5 text-primary" />
                      ) : (
                        <Play className="w-5 h-5" />
                      )}
                    </Button>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {getTypeIcon(audio.audio_type)}
                        <span className="font-medium truncate">{audio.name}</span>
                      </div>
                      {audio.prompt && (
                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                          {audio.prompt}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="secondary" className="text-[10px]">
                          {getTypeLabel(audio.audio_type)}
                        </Badge>
                        {audio.duration_seconds && (
                          <span className="text-[10px] text-muted-foreground">
                            {audio.duration_seconds}s
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(audio.created_at).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                      {/* Tags */}
                      <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                        {(audio.tags || []).map(tag => (
                          <Badge 
                            key={tag} 
                            variant="outline" 
                            className="text-[9px] px-1.5 py-0 h-4 gap-0.5"
                          >
                            {tag}
                            {editingTagsId === audio.id && (
                              <X 
                                className="w-2.5 h-2.5 cursor-pointer hover:text-destructive" 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeTagFromAudio(audio.id, tag);
                                }}
                              />
                            )}
                          </Badge>
                        ))}
                        {editingTagsId === audio.id ? (
                          <div className="flex items-center gap-1">
                            <Input
                              value={newTag}
                              onChange={(e) => setNewTag(e.target.value)}
                              placeholder="Tag..."
                              className="h-5 w-16 text-[10px] px-1"
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  addTagToAudio(audio.id, newTag);
                                }
                              }}
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-4 w-4"
                              onClick={() => addTagToAudio(audio.id, newTag)}
                            >
                              <Plus className="w-2.5 h-2.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-4 w-4"
                              onClick={() => {
                                setEditingTagsId(null);
                                setNewTag("");
                              }}
                            >
                              <X className="w-2.5 h-2.5" />
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-4 w-4"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTagsId(audio.id);
                            }}
                          >
                            <Tag className="w-2.5 h-2.5" />
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      {onSelectAudio && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onSelectAudio(audio)}
                          className="text-xs"
                        >
                          Usar
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => downloadAudio(audio)}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteAudio(audio.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Stats */}
          <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-3">
            <span>{filteredAudios.length} áudios</span>
            <div className="flex gap-3">
              <span>{audios.filter(a => a.audio_type === 'music').length} músicas</span>
              <span>{audios.filter(a => a.audio_type === 'sfx').length} efeitos</span>
              <span>{audios.filter(a => a.audio_type === 'tts').length} vozes</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
