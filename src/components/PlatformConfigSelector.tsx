import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  MessageCircle,
  Send,
  Settings,
  Code,
  CheckCircle2,
  AlertCircle,
  RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PlatformScript {
  id: string;
  platform: string;
  script_name: string;
  script_content: string;
  selectors: unknown;
  description: string | null;
  version: string;
  is_active: boolean;
}

interface PlatformConfig {
  platform: string;
  name: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  scripts: PlatformScript[];
  isConfigured: boolean;
}

interface PlatformConfigSelectorProps {
  selectedPlatform: string;
  onPlatformChange: (platform: string) => void;
  onConfigReady?: (scripts: PlatformScript[]) => void;
  className?: string;
}

const PLATFORM_META: Record<string, { name: string; icon: React.ReactNode; color: string; bgColor: string }> = {
  whatsapp: {
    name: "WhatsApp",
    icon: <MessageCircle className="h-5 w-5" />,
    color: "text-whatsapp",
    bgColor: "bg-whatsapp/10",
  },
  telegram: {
    name: "Telegram",
    icon: <Send className="h-5 w-5" />,
    color: "text-telegram",
    bgColor: "bg-telegram/10",
  },
  facebook: {
    name: "Facebook",
    icon: <MessageCircle className="h-5 w-5" />,
    color: "text-blue-600",
    bgColor: "bg-blue-600/10",
  },
  instagram: {
    name: "Instagram",
    icon: <MessageCircle className="h-5 w-5" />,
    color: "text-pink-500",
    bgColor: "bg-pink-500/10",
  },
  twitter: {
    name: "Twitter/X",
    icon: <MessageCircle className="h-5 w-5" />,
    color: "text-sky-500",
    bgColor: "bg-sky-500/10",
  },
};

const REQUIRED_SCRIPTS = [
  "initiate_sender",
  "initiate_message",
  "click_send",
  "is_invalid",
  "is_logged_in",
];

export default function PlatformConfigSelector({
  selectedPlatform,
  onPlatformChange,
  onConfigReady,
  className,
}: PlatformConfigSelectorProps) {
  const [platforms, setPlatforms] = useState<PlatformConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedScripts, setSelectedScripts] = useState<PlatformScript[]>([]);

  useEffect(() => {
    const fetchScripts = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from("platform_scripts")
        .select("*")
        .eq("is_active", true)
        .order("platform", { ascending: true });

      if (!error && data) {
        // Group scripts by platform
        const grouped = data.reduce((acc, script) => {
          if (!acc[script.platform]) {
            acc[script.platform] = [];
          }
          acc[script.platform].push(script);
          return acc;
        }, {} as Record<string, PlatformScript[]>);

        // Create platform configs
        const configs: PlatformConfig[] = Object.entries(PLATFORM_META).map(
          ([platform, meta]) => ({
            platform,
            ...meta,
            scripts: grouped[platform] || [],
            isConfigured: REQUIRED_SCRIPTS.every((scriptName) =>
              (grouped[platform] || []).some((s) => s.script_name === scriptName)
            ),
          })
        );

        setPlatforms(configs);

        // Set selected platform scripts
        const selected = grouped[selectedPlatform] || [];
        setSelectedScripts(selected);
        onConfigReady?.(selected);
      }

      setLoading(false);
    };

    fetchScripts();
  }, [selectedPlatform, onConfigReady]);

  const handlePlatformSelect = (platform: string) => {
    onPlatformChange(platform);
    const config = platforms.find((p) => p.platform === platform);
    if (config) {
      setSelectedScripts(config.scripts);
      onConfigReady?.(config.scripts);
    }
  };

  const getScriptStatus = (scripts: PlatformScript[]) => {
    const configured = REQUIRED_SCRIPTS.filter((name) =>
      scripts.some((s) => s.script_name === name)
    ).length;
    return { configured, total: REQUIRED_SCRIPTS.length };
  };

  if (loading) {
    return (
      <Card className={cn("border-border/50", className)}>
        <CardContent className="py-6">
          <div className="flex items-center justify-center">
            <RefreshCw className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("border-border/50", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Settings className="h-4 w-4 text-primary" />
          Configuração de Plataforma
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Platform Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {platforms.map((platform) => {
            const status = getScriptStatus(platform.scripts);
            const isSelected = platform.platform === selectedPlatform;

            return (
              <Button
                key={platform.platform}
                variant={isSelected ? "default" : "outline"}
                className={cn(
                  "h-auto py-3 flex-col gap-1 relative",
                  isSelected && platform.bgColor
                )}
                onClick={() => handlePlatformSelect(platform.platform)}
              >
                <div className={cn("", isSelected ? "text-foreground" : platform.color)}>
                  {platform.icon}
                </div>
                <span className="text-xs">{platform.name}</span>
                
                {/* Configuration Status */}
                <div className="absolute top-1 right-1">
                  {platform.isConfigured ? (
                    <CheckCircle2 className="h-3 w-3 text-whatsapp" />
                  ) : (
                    <AlertCircle className="h-3 w-3 text-yellow-500" />
                  )}
                </div>
              </Button>
            );
          })}
        </div>

        {/* Selected Platform Details */}
        {selectedPlatform && (
          <Tabs defaultValue="scripts" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="scripts">Scripts</TabsTrigger>
              <TabsTrigger value="selectors">Seletores</TabsTrigger>
            </TabsList>

            <TabsContent value="scripts" className="mt-2">
              <ScrollArea className="h-48">
                <div className="space-y-2">
                  {REQUIRED_SCRIPTS.map((scriptName) => {
                    const script = selectedScripts.find(
                      (s) => s.script_name === scriptName
                    );
                    const isConfigured = !!script;

                    return (
                      <div
                        key={scriptName}
                        className={cn(
                          "p-2 rounded-lg border",
                          isConfigured
                            ? "bg-whatsapp/5 border-whatsapp/20"
                            : "bg-yellow-500/5 border-yellow-500/20"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Code className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm font-mono">{scriptName}</span>
                          </div>
                          <Badge
                            variant={isConfigured ? "default" : "outline"}
                            className={cn(
                              "text-xs",
                              isConfigured ? "bg-whatsapp" : "text-yellow-500"
                            )}
                          >
                            {isConfigured ? "OK" : "Pendente"}
                          </Badge>
                        </div>
                        {script?.description && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {script.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="selectors" className="mt-2">
              <ScrollArea className="h-48">
                <div className="space-y-2">
                  {selectedScripts.map((script) => (
                    <div key={script.id} className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">
                        {script.script_name}
                      </span>
                      {Object.entries(script.selectors || {}).map(([key, value]) => (
                        <div
                          key={key}
                          className="flex items-center gap-2 p-1.5 bg-muted/50 rounded text-xs"
                        >
                          <span className="text-muted-foreground">{key}:</span>
                          <code className="font-mono text-primary truncate">
                            {value}
                          </code>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        )}

        {/* Configuration Status Summary */}
        {selectedPlatform && (() => {
          const config = platforms.find((p) => p.platform === selectedPlatform);
          if (!config) return null;

          const status = getScriptStatus(config.scripts);

          return (
            <div className={cn(
              "p-2 rounded-lg flex items-center justify-between",
              config.isConfigured ? "bg-whatsapp/10" : "bg-yellow-500/10"
            )}>
              <div className="flex items-center gap-2">
                {config.isConfigured ? (
                  <CheckCircle2 className="h-4 w-4 text-whatsapp" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-yellow-500" />
                )}
                <span className="text-sm">
                  {config.isConfigured
                    ? "Plataforma configurada"
                    : `${status.configured}/${status.total} scripts configurados`}
                </span>
              </div>
              <Badge variant="outline">v{config.scripts[0]?.version || "1.0"}</Badge>
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}
