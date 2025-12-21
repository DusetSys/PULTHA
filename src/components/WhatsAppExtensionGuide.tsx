import { useState } from "react";
import JSZip from "jszip";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Download, Chrome, CheckCircle2, ExternalLink, FileArchive } from "lucide-react";

export function WhatsAppExtensionGuide() {
  const [step, setStep] = useState(1);
  const [isDownloading, setIsDownloading] = useState(false);

  const downloadExtensionZip = async () => {
    try {
      setIsDownloading(true);

      const [manifestText, contentJsText] = await Promise.all([
        fetch("/whatsapp-extension/manifest.json").then((r) => {
          if (!r.ok) throw new Error("Não foi possível baixar o manifest.json");
          return r.text();
        }),
        fetch("/whatsapp-extension/content.js").then((r) => {
          if (!r.ok) throw new Error("Não foi possível baixar o content.js");
          return r.text();
        }),
      ]);

      const zip = new JSZip();
      zip.file("manifest.json", manifestText);
      zip.file("content.js", contentJsText);

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = "badaro-whatsapp-extension.zip";
      link.click();

      URL.revokeObjectURL(url);

      setStep(2);
      toast.success("Extensão baixada! Agora extraia o ZIP e carregue a pasta no Chrome.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao baixar extensão";
      toast.error(msg);
    } finally {
      setIsDownloading(false);
    }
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
            Baixe o ZIP (manifest.json + content.js), extraia e carregue a pasta no Chrome.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-3">
            <div
              className={`flex items-start gap-3 p-3 rounded-lg ${
                step >= 1 ? "bg-primary/10" : "bg-muted"
              }`}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                1
              </div>
              <div className="space-y-1">
                <p className="font-medium">Baixe a extensão (ZIP)</p>
                <p className="text-sm text-muted-foreground">
                  O Chrome exige uma pasta com <code className="bg-muted px-1 rounded">manifest.json</code> e{" "}
                  <code className="bg-muted px-1 rounded">content.js</code>. Por isso o download é um ZIP.
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={downloadExtensionZip}
                    disabled={isDownloading}
                    className="gap-2"
                  >
                    <FileArchive className="h-4 w-4" />
                    {isDownloading ? "Baixando..." : "Baixar ZIP"}
                  </Button>

                  <Button asChild size="sm" variant="outline" className="gap-2">
                    <a href="/whatsapp-extension/manifest.json" download>
                      <Download className="h-4 w-4" />
                      manifest.json
                    </a>
                  </Button>

                  <Button asChild size="sm" variant="outline" className="gap-2">
                    <a href="/whatsapp-extension/content.js" download>
                      <Download className="h-4 w-4" />
                      content.js
                    </a>
                  </Button>
                </div>
              </div>
            </div>

            <div
              className={`flex items-start gap-3 p-3 rounded-lg ${
                step >= 2 ? "bg-primary/10" : "bg-muted"
              }`}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                2
              </div>
              <div className="space-y-1">
                <p className="font-medium">Extraia o ZIP em uma pasta</p>
                <p className="text-sm text-muted-foreground">
                  Ex: <code className="bg-muted px-1 rounded">Downloads/badaro-whatsapp-extension</code>
                </p>
              </div>
            </div>

            <div
              className={`flex items-start gap-3 p-3 rounded-lg ${
                step >= 3 ? "bg-primary/10" : "bg-muted"
              }`}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                3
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
                    window.open("chrome://extensions", "_blank");
                    setStep(4);
                  }}
                  className="gap-2 mt-2"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir Extensões
                </Button>
              </div>
            </div>

            <div
              className={`flex items-start gap-3 p-3 rounded-lg ${
                step >= 4 ? "bg-primary/10" : "bg-muted"
              }`}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                4
              </div>
              <div className="space-y-1">
                <p className="font-medium">Ative o "Modo do desenvolvedor"</p>
                <p className="text-sm text-muted-foreground">
                  No canto superior direito da página de extensões
                </p>
              </div>
            </div>

            <div
              className={`flex items-start gap-3 p-3 rounded-lg ${
                step >= 5 ? "bg-primary/10" : "bg-muted"
              }`}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                5
              </div>
              <div className="space-y-1">
                <p className="font-medium">Carregue a extensão</p>
                <p className="text-sm text-muted-foreground">
                  Clique em "Carregar sem compactação" e selecione a pasta extraída.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
              <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-green-700 dark:text-green-400">Pronto!</p>
                <p className="text-sm text-muted-foreground">
                  Agora, quando você clicar em enviar no app, o WhatsApp Web vai abrir e a extensão vai apertar o botão de enviar automaticamente.
                </p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

