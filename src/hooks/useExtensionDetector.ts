import { useState, useEffect, useCallback } from "react";

export interface ExtensionStatus {
  isInstalled: boolean;
  isActive: boolean;
  version: string | null;
  lastChecked: Date | null;
  checking: boolean;
}

export function useExtensionDetector() {
  const [status, setStatus] = useState<ExtensionStatus>({
    isInstalled: false,
    isActive: false,
    version: null,
    lastChecked: null,
    checking: false,
  });

  const checkExtension = useCallback(() => {
    setStatus((prev) => ({ ...prev, checking: true }));

    // Abre o WhatsApp Web em um iframe oculto para verificar a extensão
    // Isso não funciona diretamente por segurança do navegador,
    // então usamos uma abordagem alternativa com localStorage

    // Verifica se há registro no localStorage de que a extensão foi detectada
    const extensionData = localStorage.getItem("badaro_extension_status");
    if (extensionData) {
      try {
        const parsed = JSON.parse(extensionData);
        const lastCheck = new Date(parsed.lastChecked);
        const hourAgo = new Date(Date.now() - 60 * 60 * 1000);

        // Se foi checado na última hora, considera válido
        if (lastCheck > hourAgo) {
          setStatus({
            isInstalled: parsed.isInstalled,
            isActive: parsed.isActive,
            version: parsed.version,
            lastChecked: lastCheck,
            checking: false,
          });
          return;
        }
      } catch {
        // Ignora erros de parse
      }
    }

    // Se não tem dados recentes, marca como desconhecido
    setStatus({
      isInstalled: false,
      isActive: false,
      version: null,
      lastChecked: new Date(),
      checking: false,
    });
  }, []);

  // Função para marcar a extensão como detectada (chamada manualmente após teste)
  const markAsInstalled = useCallback((version: string = "1.0.0") => {
    const data = {
      isInstalled: true,
      isActive: true,
      version,
      lastChecked: new Date().toISOString(),
    };
    localStorage.setItem("badaro_extension_status", JSON.stringify(data));
    setStatus({
      isInstalled: true,
      isActive: true,
      version,
      lastChecked: new Date(),
      checking: false,
    });
  }, []);

  const markAsNotInstalled = useCallback(() => {
    localStorage.removeItem("badaro_extension_status");
    setStatus({
      isInstalled: false,
      isActive: false,
      version: null,
      lastChecked: new Date(),
      checking: false,
    });
  }, []);

  useEffect(() => {
    checkExtension();
  }, [checkExtension]);

  return {
    status,
    checkExtension,
    markAsInstalled,
    markAsNotInstalled,
  };
}
