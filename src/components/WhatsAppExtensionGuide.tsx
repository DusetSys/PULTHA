import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Download, Chrome, CheckCircle2, ExternalLink } from "lucide-react";

export function WhatsAppExtensionGuide() {
  const [step, setStep] = useState(1);

  const downloadExtension = () => {
    // Cria um arquivo ZIP da extensão
    const link = document.createElement("a");
    link.href = "/whatsapp-extension/manifest.json";
    link.download = "manifest.json";
    link.click();
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Chrome className="h-4 w-4" />
          Instalar Extensão
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Chrome className="h-5 w-5 text-primary" />
            Extensão Auto-Envio WhatsApp
          </DialogTitle>
          <DialogDescription>
            Instale esta extensão para enviar mensagens automaticamente
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-3">
            <div className={`flex items-start gap-3 p-3 rounded-lg ${step >= 1 ? 'bg-primary/10' : 'bg-muted'}`}>
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                1
              </div>
              <div className="space-y-1">
                <p className="font-medium">Baixe os arquivos da extensão</p>
                <p className="text-sm text-muted-foreground">
                  Clique no botão abaixo para baixar os arquivos necessários
                </p>
                <div className="flex gap-2 mt-2">
                  <Button size="sm" variant="secondary" onClick={downloadExtension} className="gap-2">
                    <Download className="h-4 w-4" />
                    Baixar Extensão
                  </Button>
                </div>
              </div>
            </div>

            <div className={`flex items-start gap-3 p-3 rounded-lg ${step >= 2 ? 'bg-primary/10' : 'bg-muted'}`}>
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                2
              </div>
              <div className="space-y-1">
                <p className="font-medium">Abra as extensões do Chrome</p>
                <p className="text-sm text-muted-foreground">
                  Digite <code className="bg-muted px-1 rounded">chrome://extensions</code> na barra de endereço
                </p>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => {
                    window.open('chrome://extensions', '_blank');
                    setStep(2);
                  }}
                  className="gap-2 mt-2"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir Extensões
                </Button>
              </div>
            </div>

            <div className={`flex items-start gap-3 p-3 rounded-lg ${step >= 3 ? 'bg-primary/10' : 'bg-muted'}`}>
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                3
              </div>
              <div className="space-y-1">
                <p className="font-medium">Ative o "Modo do desenvolvedor"</p>
                <p className="text-sm text-muted-foreground">
                  No canto superior direito da página de extensões
                </p>
              </div>
            </div>

            <div className={`flex items-start gap-3 p-3 rounded-lg ${step >= 4 ? 'bg-primary/10' : 'bg-muted'}`}>
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                4
              </div>
              <div className="space-y-1">
                <p className="font-medium">Carregue a extensão</p>
                <p className="text-sm text-muted-foreground">
                  Clique em "Carregar sem compactação" e selecione a pasta com os arquivos baixados
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
              <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-green-700 dark:text-green-400">Pronto!</p>
                <p className="text-sm text-muted-foreground">
                  Agora quando você enviar uma mensagem, ela será enviada automaticamente!
                </p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
