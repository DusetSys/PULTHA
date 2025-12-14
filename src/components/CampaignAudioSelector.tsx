import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Music, AudioWaveform, Volume2, Play, Pause, Check, Library, Search, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import AudioWaveformPlayer from "@/components/AudioWaveformPlayer";

interface AudioItem {
  id: string;
  name: string;
  description: string | null;
  audio_type: string;
  audio_content: string;
  prompt: string | null;
  tags: string[] | null;
  created_at: string;
}

interface CampaignAudioSelectorProps {
  onSelectAudio: (audio: { id: string; name: string; content: string; type: string }) => void;
  selectedAudioId?: string;
}

export default function CampaignAudioSelector({ onSelectAudio, selectedAudioId }: CampaignAudioSelectorProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");
  const [filterTag, setFilterTag] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [previewAudio, setPreviewAudio] = useState<AudioItem | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (user && open) {
      loadAudios();
    }
  }, [user, open]);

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

  const handleSelect = (audio: AudioItem) => {
    onSelectAudio({
      id: audio.id,
      name: audio.name,
      content: audio.audio_content,
      type: audio.audio_type,
    });
    setOpen(false);
    toast({ title: "Áudio selecionado", description: audio.name });
  };

  // Get all unique tags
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
      case 'sfx': return 'Efeito';
      case 'tts': return 'Voz';
      default: return type;
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Library className="w-4 h-4" />
          Selecionar Áudio
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Music className="w-5 h-5 text-purple-500" />
            Biblioteca de Áudios para Campanha
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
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
                <SelectTrigger className="w-[120px]">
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

          {/* Preview Panel */}
          {previewAudio && (
            <div className="p-3 rounded-lg border border-primary/30 bg-primary/5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {getTypeIcon(previewAudio.audio_type)}
                  <span className="font-medium text-sm">{previewAudio.name}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setPreviewAudio(null)}
                  className="text-xs h-6"
                >
                  Fechar Preview
                </Button>
              </div>
              <AudioWaveformPlayer
                audioBase64={previewAudio.audio_content}
                className="w-full"
              />
              <div className="flex justify-end mt-2">
                <Button
                  size="sm"
                  onClick={() => handleSelect(previewAudio)}
                  className="gap-1"
                >
                  <Check className="w-3 h-3" /> Usar este áudio
                </Button>
              </div>
            </div>
          )}

          {/* Audio List */}
          <ScrollArea className="h-[300px] pr-2">
            {isLoading ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground">
                Carregando...
              </div>
            ) : filteredAudios.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Music className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhum áudio disponível</p>
                <p className="text-xs mt-1">Gere áudios no BADARO IA primeiro</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredAudios.map((audio) => (
                  <div
                    key={audio.id}
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${
                      selectedAudioId === audio.id 
                        ? 'border-primary bg-primary/10' 
                        : 'border-border hover:bg-muted/50'
                    }`}
                  >
                    {/* Play Button */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        playAudio(audio);
                      }}
                    >
                      {playingId === audio.id ? (
                        <Pause className="w-4 h-4 text-primary" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </Button>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {getTypeIcon(audio.audio_type)}
                        <span className="font-medium text-sm truncate">{audio.name}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <Badge variant="secondary" className="text-[10px]">
                          {getTypeLabel(audio.audio_type)}
                        </Badge>
                        {(audio.tags || []).slice(0, 2).map(tag => (
                          <Badge key={tag} variant="outline" className="text-[9px]">
                            {tag}
                          </Badge>
                        ))}
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(audio.created_at).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewAudio(audio)}
                        className="text-xs h-7"
                      >
                        Preview
                      </Button>
                      <Button
                        variant={selectedAudioId === audio.id ? "default" : "ghost"}
                        size="sm"
                        onClick={() => handleSelect(audio)}
                        className="text-xs h-7"
                      >
                        {selectedAudioId === audio.id ? (
                          <><Check className="w-3 h-3 mr-1" /> Selecionado</>
                        ) : (
                          "Usar"
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          <p className="text-xs text-muted-foreground text-center">
            {filteredAudios.length} áudios disponíveis
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
