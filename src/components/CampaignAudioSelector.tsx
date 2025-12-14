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
import { Music, AudioWaveform, Volume2, Play, Pause, Check, Library } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface AudioItem {
  id: string;
  name: string;
  description: string | null;
  audio_type: string;
  audio_content: string;
  prompt: string | null;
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
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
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

  const filteredAudios = audios.filter((audio) => {
    return filterType === "all" || audio.audio_type === filterType;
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
      <DialogContent className="max-w-lg max-h-[70vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Music className="w-5 h-5 text-purple-500" />
            Biblioteca de Áudios para Campanha
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* Filter */}
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Filtrar por tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              <SelectItem value="music">Músicas</SelectItem>
              <SelectItem value="sfx">Efeitos Sonoros</SelectItem>
              <SelectItem value="tts">Vozes (TTS)</SelectItem>
            </SelectContent>
          </Select>

          {/* Audio List */}
          <ScrollArea className="h-[350px] pr-2">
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
                    className={`flex items-center gap-3 p-3 rounded-lg border transition-colors cursor-pointer hover:bg-muted/50 ${
                      selectedAudioId === audio.id 
                        ? 'border-primary bg-primary/10' 
                        : 'border-border'
                    }`}
                    onClick={() => handleSelect(audio)}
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
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {getTypeLabel(audio.audio_type)}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(audio.created_at).toLocaleDateString("pt-BR")}
                        </span>
                      </div>
                    </div>

                    {/* Selected Check */}
                    {selectedAudioId === audio.id && (
                      <Check className="w-5 h-5 text-primary shrink-0" />
                    )}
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
