import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Music, AudioWaveform, Volume2, Trash2, Download, 
  Search, Library, Loader2, Play, Pause, Tag, X, Plus,
  MoreVertical, Copy, Pencil, FolderOpen, Folder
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
  { value: "all", label: "Todas as Pastas", icon: FolderOpen },
  { value: "marketing", label: "Marketing", icon: Folder },
  { value: "notificacao", label: "Notificação", icon: Folder },
  { value: "jingle", label: "Jingle", icon: Folder },
  { value: "podcast", label: "Podcast", icon: Folder },
  { value: "campanha", label: "Campanha", icon: Folder },
  { value: "sem-pasta", label: "Sem Pasta", icon: Folder },
];

export default function AudioLibrary({ onSelectAudio }: AudioLibraryProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [audios, setAudios] = useState<AudioItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterTag, setFilterTag] = useState<string>("all");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const [editingTagsId, setEditingTagsId] = useState<string | null>(null);
  const [newTag, setNewTag] = useState("");
  
  // Edit dialog state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingAudio, setEditingAudio] = useState<AudioItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadAudios();
    } else {
      setIsLoading(false);
      setAudios([]);
    }
  }, [user?.id]);

  const loadAudios = async () => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }
    
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("audio_library")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error loading audios:", error);
        // Silently fail - empty library is fine
        setAudios([]);
        return;
      }
      setAudios(data || []);
    } catch (error) {
      console.error("Error loading audios:", error);
      // Don't show error toast for library loading - just show empty state
      setAudios([]);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteAudio = async (id: string) => {
    if (!user?.id) return;
    try {
      const { error } = await supabase
        .from("audio_library")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (error) throw error;
      setAudios((prev) => prev.filter((a) => a.id !== id));
      toast({ title: "Áudio excluído" });
    } catch (error) {
      console.error("Error deleting audio:", error);
      toast({ title: "Erro", description: "Falha ao excluir áudio", variant: "destructive" });
    }
  };

  const duplicateAudio = async (audio: AudioItem) => {
    if (!user?.id) return;
    try {
      const { data, error } = await supabase
        .from("audio_library")
        .insert({
          user_id: user.id,
          name: `${audio.name} (cópia)`,
          description: audio.description,
          audio_type: audio.audio_type,
          audio_content: audio.audio_content,
          voice_id: audio.voice_id,
          language: audio.language,
          duration_seconds: audio.duration_seconds,
          prompt: audio.prompt,
          tags: audio.tags,
        })
        .select()
        .single();

      if (error) throw error;
      setAudios(prev => [data, ...prev]);
      toast({ title: "Áudio duplicado", description: "Uma cópia foi criada" });
    } catch (error) {
      console.error("Error duplicating audio:", error);
      toast({ title: "Erro", description: "Falha ao duplicar áudio", variant: "destructive" });
    }
  };

  const openEditDialog = (audio: AudioItem) => {
    setEditingAudio(audio);
    setEditName(audio.name);
    setEditDescription(audio.description || "");
    // Extract category from tags
    const categoryTag = (audio.tags || []).find(t => 
      AUDIO_CATEGORIES.some(c => c.value === t && c.value !== "all" && c.value !== "sem-pasta")
    );
    setEditCategory(categoryTag || "");
    setEditDialogOpen(true);
  };

  const saveAudioEdit = async () => {
    if (!editingAudio || !editName.trim() || !user?.id) return;
    
    setIsSaving(true);
    try {
      // Update tags with category
      let newTags = (editingAudio.tags || []).filter(t => 
        !AUDIO_CATEGORIES.some(c => c.value === t)
      );
      if (editCategory && editCategory !== "sem-pasta") {
        newTags = [editCategory, ...newTags];
      }

      const { error } = await supabase
        .from("audio_library")
        .update({ 
          name: editName.trim(),
          description: editDescription.trim() || null,
          tags: newTags
        })
        .eq("id", editingAudio.id);

      if (error) throw error;
      
      setAudios(prev => prev.map(a => 
        a.id === editingAudio.id 
          ? { ...a, name: editName.trim(), description: editDescription.trim() || null, tags: newTags }
          : a
      ));
      setEditDialogOpen(false);
      setEditingAudio(null);
      toast({ title: "Áudio atualizado" });
    } catch (error) {
      console.error("Error updating audio:", error);
      toast({ title: "Erro", description: "Falha ao atualizar áudio", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const addTagToAudio = async (audioId: string, tag: string) => {
    if (!user?.id) return;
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
    if (!user?.id) return;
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

  // Get all unique tags from audios (excluding category tags)
  const allTags = Array.from(new Set(audios.flatMap(a => 
    (a.tags || []).filter(t => !AUDIO_CATEGORIES.some(c => c.value === t))
  )));

  // Get category for an audio
  const getAudioCategory = (audio: AudioItem): string => {
    return (audio.tags || []).find(t => 
      AUDIO_CATEGORIES.some(c => c.value === t && c.value !== "all" && c.value !== "sem-pasta")
    ) || "sem-pasta";
  };

  const filteredAudios = audios.filter((audio) => {
    const matchesSearch = audio.name.toLowerCase().includes(search.toLowerCase()) ||
      (audio.prompt?.toLowerCase().includes(search.toLowerCase())) ||
      (audio.description?.toLowerCase().includes(search.toLowerCase()));
    const matchesType = filterType === "all" || audio.audio_type === filterType;
    const matchesTag = filterTag === "all" || (audio.tags || []).includes(filterTag);
    
    // Category filter
    let matchesCategory = true;
    if (filterCategory !== "all") {
      const audioCategory = getAudioCategory(audio);
      matchesCategory = filterCategory === audioCategory;
    }
    
    return matchesSearch && matchesType && matchesTag && matchesCategory;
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

  const getCategoryLabel = (category: string) => {
    return AUDIO_CATEGORIES.find(c => c.value === category)?.label || category;
  };

  return (
    <>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Library className="w-4 h-4" />
            Biblioteca de Áudios
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-3xl max-h-[85vh]">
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
                  <SelectTrigger className="w-[110px]">
                    <SelectValue placeholder="Tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="music">Músicas</SelectItem>
                    <SelectItem value="sfx">Efeitos</SelectItem>
                    <SelectItem value="tts">Vozes</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-[140px]">
                    <SelectValue placeholder="Pasta" />
                  </SelectTrigger>
                  <SelectContent>
                    {AUDIO_CATEGORIES.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>
                        <span className="flex items-center gap-2">
                          <cat.icon className="w-3 h-3" />
                          {cat.label}
                        </span>
                      </SelectItem>
                    ))}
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
                  {allTags.slice(0, 8).map(tag => (
                    <Badge 
                      key={tag}
                      variant={filterTag === tag ? "default" : "outline"}
                      className="cursor-pointer text-xs"
                      onClick={() => setFilterTag(tag)}
                    >
                      {tag}
                    </Badge>
                  ))}
                  {allTags.length > 8 && (
                    <span className="text-xs text-muted-foreground">+{allTags.length - 8}</span>
                  )}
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
                        {audio.description && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {audio.description}
                          </p>
                        )}
                        {!audio.description && audio.prompt && (
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {audio.prompt}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge variant="secondary" className="text-[10px]">
                            {getTypeLabel(audio.audio_type)}
                          </Badge>
                          {getAudioCategory(audio) !== "sem-pasta" && (
                            <Badge variant="outline" className="text-[10px] gap-0.5">
                              <Folder className="w-2 h-2" />
                              {getCategoryLabel(getAudioCategory(audio))}
                            </Badge>
                          )}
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
                          {(audio.tags || [])
                            .filter(t => !AUDIO_CATEGORIES.some(c => c.value === t))
                            .slice(0, 3)
                            .map(tag => (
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
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditDialog(audio)}>
                              <Pencil className="w-4 h-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => duplicateAudio(audio)}>
                              <Copy className="w-4 h-4 mr-2" />
                              Duplicar
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => downloadAudio(audio)}>
                              <Download className="w-4 h-4 mr-2" />
                              Download
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => deleteAudio(audio.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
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

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5" />
              Editar Áudio
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Nome</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Nome do áudio"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Descrição</label>
              <Textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Descrição opcional..."
                rows={3}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Pasta/Categoria</label>
              <Select value={editCategory} onValueChange={setEditCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma pasta" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sem-pasta">Sem Pasta</SelectItem>
                  {AUDIO_CATEGORIES
                    .filter(c => c.value !== "all" && c.value !== "sem-pasta")
                    .map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>
                        <span className="flex items-center gap-2">
                          <Folder className="w-3 h-3" />
                          {cat.label}
                        </span>
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={saveAudioEdit} disabled={isSaving || !editName.trim()}>
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
