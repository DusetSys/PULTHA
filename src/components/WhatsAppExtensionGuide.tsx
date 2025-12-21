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
import {
  Download,
  Chrome,
  CheckCircle2,
  ExternalLink,
  FileArchive,
  XCircle,
  RefreshCw,
  Loader2,
  CircleDashed,
} from "lucide-react";
import { useExtensionDetector } from "@/hooks/useExtensionDetector";

export function WhatsAppExtensionGuide() {
  const [step, setStep] = useState(1);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const { status, checkExtension, markAsInstalled, markAsNotInstalled } =
    useExtensionDetector();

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
      toast.success(
        "Extensão baixada! Agora extraia o ZIP e carregue a pasta no Chrome."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao baixar extensão";
      toast.error(msg);
    } finally {
      setIsDownloading(false);
    }
  };

  const testExtension = () => {
    setIsTesting(true);
    // Abre o WhatsApp Web para testar se a extensão está funcionando
    const testWindow = window.open(
      "https://web.whatsapp.com/?badaro_test=1",
      "_blank",
      "width=800,height=600"
    );

    // Instrui o usuário
    toast.info(
      "Abriu o WhatsApp Web. Se a extensão estiver instalada, você verá um atributo especial na página. Feche a janela e clique em 'Confirmar instalação' se funcionou.",
      { duration: 8000 }
    );

    // Após alguns segundos, habilita o botão de confirmação
    setTimeout(() => {
      setIsTesting(false);
    }, 3000);
  };

  const StatusIcon = ({
    ok,
    pending,
  }: {
    ok: boolean;
    pending?: boolean;
  }) => {
    if (pending) {
      return <CircleDashed className="h-4 w-4 text-muted-foreground" />;
    }
    return ok ? (
      <CheckCircle2 className="h-4 w-4 text-green-500" />
    ) : (
      <XCircle className="h-4 w-4 text-destructive" />
    );
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Chrome className="h-4 w-4" />
          Instalar Extensão
          {status.isInstalled && (
            <CheckCircle2 className="h-3 w-3 text-green-500" />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Chrome className="h-5 w-5 text-primary" />
            Extensão Auto-Envio WhatsApp
          </DialogTitle>
          <DialogDescription>
            Baixe o ZIP (manifest.json + content.js), extraia e carregue a pasta
            no Chrome.
          </DialogDescription>
        </DialogHeader>

        {/* Status Checklist */}
        <div className="rounded-lg border p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-sm">Status da Extensão</h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={checkExtension}
              disabled={status.checking}
              className="h-7 px-2"
            >
              {status.checking ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
            </Button>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <StatusIcon
                ok={status.isInstalled}
                pending={!status.lastChecked}
              />
              <span>Extensão instalada</span>
              {status.version && (
                <span className="text-xs text-muted-foreground">
                  v{status.version}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <StatusIcon ok={status.isActive} pending={!status.lastChecked} />
              <span>Extensão ativa</span>
            </div>
          </div>

          {status.lastChecked && (
            <p className="text-xs text-muted-foreground">
              Última verificação:{" "}
              {status.lastChecked.toLocaleTimeString("pt-BR")}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-2 border-t">
            <Button
              size="sm"
              variant="outline"
              onClick={testExtension}
              disabled={isTesting}
              className="gap-1"
            >
              {isTesting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <ExternalLink className="h-3 w-3" />
              )}
              Testar
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => markAsInstalled()}
              className="gap-1"
            >
              <CheckCircle2 className="h-3 w-3" />
              Confirmar instalação
            </Button>
            {status.isInstalled && (
              <Button
                size="sm"
                variant="ghost"
                onClick={markAsNotInstalled}
                className="gap-1 text-destructive"
              >
                <XCircle className="h-3 w-3" />
                Remover
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-4 py-2">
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
                  O Chrome exige uma pasta com{" "}
                  <code className="bg-muted px-1 rounded">manifest.json</code> e{" "}
                  <code className="bg-muted px-1 rounded">content.js</code>. Por
                  isso o download é um ZIP.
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

                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="gap-2"
                  >
                    <a href="/whatsapp-extension/manifest.json" download>
                      <Download className="h-4 w-4" />
                      manifest.json
                    </a>
                  </Button>

                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="gap-2"
                  >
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
                  Ex:{" "}
                  <code className="bg-muted px-1 rounded">
                    Downloads/badaro-whatsapp-extension
                  </code>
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
                  Digite{" "}
                  <code className="bg-muted px-1 rounded">
                    chrome://extensions
                  </code>{" "}
                  na barra de endereço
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
                  Clique em "Carregar sem compactação" e selecione a pasta
                  extraída.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20">
              <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-green-700 dark:text-green-400">
                  Pronto!
                </p>
                <p className="text-sm text-muted-foreground">
                  Agora, quando você clicar em enviar no app, o WhatsApp Web vai
                  abrir e a extensão vai apertar o botão de enviar
                  automaticamente.
                </p>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
