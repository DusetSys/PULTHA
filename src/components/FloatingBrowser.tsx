import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Globe,
  X,
  Plus,
  ExternalLink,
  Trash2,
} from "lucide-react";

interface QuickLink {
  id: string;
  name: string;
  url: string;
}

interface FloatingBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  initialUrl?: string;
}

const defaultLinks: QuickLink[] = [
  { id: "1", name: "Google", url: "https://www.google.com" },
  { id: "2", name: "WhatsApp Web", url: "https://web.whatsapp.com" },
  { id: "3", name: "Instagram", url: "https://www.instagram.com" },
  { id: "4", name: "Facebook", url: "https://www.facebook.com" },
  { id: "5", name: "YouTube", url: "https://www.youtube.com" },
];

const FloatingBrowser = ({
  isOpen,
  onClose,
}: FloatingBrowserProps) => {
  const [links, setLinks] = useState<QuickLink[]>(defaultLinks);
  const [newUrl, setNewUrl] = useState("");
  const [newName, setNewName] = useState("");

  const openLink = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const addLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl) return;

    let finalUrl = newUrl;
    if (!newUrl.startsWith("http://") && !newUrl.startsWith("https://")) {
      finalUrl = "https://" + newUrl;
    }

    const name = newName || new URL(finalUrl).hostname;
    
    setLinks(prev => [...prev, {
      id: Date.now().toString(),
      name,
      url: finalUrl
    }]);
    
    setNewUrl("");
    setNewName("");
  };

  const removeLink = (id: string) => {
    setLinks(prev => prev.filter(l => l.id !== id));
  };

  const openUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl) return;

    let finalUrl = newUrl;
    if (!newUrl.startsWith("http://") && !newUrl.startsWith("https://")) {
      finalUrl = "https://" + newUrl;
    }

    window.open(finalUrl, "_blank", "noopener,noreferrer");
    setNewUrl("");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-4 bg-background border rounded-lg shadow-2xl flex flex-col z-50">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-muted/50 border-b">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          <h2 className="font-semibold">Navegador Rápido</h2>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={onClose}
          className="gap-2"
        >
          <X className="h-4 w-4" />
          Voltar ao Sistema
        </Button>
      </div>

      {/* URL Input */}
      <div className="p-4 border-b">
        <form onSubmit={openUrl} className="flex gap-2">
          <Input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="Digite uma URL e pressione Enter para abrir..."
            className="flex-1"
          />
          <Button type="submit" disabled={!newUrl}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Abrir
          </Button>
        </form>
      </div>

      {/* Quick Links */}
      <div className="flex-1 overflow-auto p-4">
        <h3 className="text-sm font-medium text-muted-foreground mb-3">Links Rápidos</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {links.map((link) => (
            <div
              key={link.id}
              className="group relative bg-card border rounded-lg p-4 hover:bg-accent/50 transition-colors"
            >
              <button
                onClick={() => openLink(link.url)}
                className="w-full text-center"
              >
                <div className="w-12 h-12 mx-auto mb-2 bg-primary/10 rounded-full flex items-center justify-center">
                  <Globe className="h-6 w-6 text-primary" />
                </div>
                <p className="text-sm font-medium truncate">{link.name}</p>
                <p className="text-xs text-muted-foreground truncate">{new URL(link.url).hostname}</p>
              </button>
              <button
                onClick={() => removeLink(link.id)}
                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-destructive/20 rounded"
              >
                <Trash2 className="h-3 w-3 text-destructive" />
              </button>
            </div>
          ))}
        </div>

        {/* Add New Link */}
        <div className="mt-6 p-4 border rounded-lg bg-muted/30">
          <h3 className="text-sm font-medium mb-3">Adicionar Link Rápido</h3>
          <form onSubmit={addLink} className="flex flex-col sm:flex-row gap-2">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome (opcional)"
              className="sm:w-40"
            />
            <Input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="URL do site"
              className="flex-1"
            />
            <Button type="submit" variant="secondary" disabled={!newUrl}>
              <Plus className="h-4 w-4 mr-2" />
              Adicionar
            </Button>
          </form>
        </div>
      </div>

      {/* Footer Info */}
      <div className="px-4 py-2 border-t bg-muted/30 text-center">
        <p className="text-xs text-muted-foreground">
          Os sites abrem em uma nova aba do navegador
        </p>
      </div>
    </div>
  );
};

export default FloatingBrowser;
