import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Globe, 
  Play,
  Monitor,
  Chrome
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ScrapingAnalyticsDashboard from "@/components/ScrapingAnalyticsDashboard";
import FloatingBrowser from "@/components/FloatingBrowser";

export default function BrowsersPage() {
  const [activeTab, setActiveTab] = useState("browser");
  const [showBrowser, setShowBrowser] = useState(false);

  const openBrowser = () => {
    setShowBrowser(true);
  };

  const closeBrowser = () => {
    setShowBrowser(false);
  };

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
            <Monitor className="h-8 w-8 text-primary" />
            Navegador Virtual
          </h1>
          <p className="text-muted-foreground mt-1">
            Navegue na web de forma integrada
          </p>
        </div>

        <Button onClick={openBrowser}>
          <Play className="h-4 w-4 mr-2" />
          Abrir Navegador
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="browser">
            <Chrome className="h-4 w-4 mr-2" />
            Navegador
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <Monitor className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browser" className="space-y-6">
          {/* Browser Status Card */}
          {showBrowser && (
            <Card className="border-primary/50 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 bg-green-500 rounded-full animate-pulse" />
                    <span className="font-medium">
                      🌐 Navegador ativo
                    </span>
                  </div>
                  <Button variant="outline" size="sm" onClick={closeBrowser}>
                    Fechar
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Main Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Navegador Web
              </CardTitle>
              <CardDescription>
                Clique em "Abrir Navegador" para iniciar uma sessão de navegação
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Monitor className="h-16 w-16 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">Navegador Integrado</h3>
                <p className="text-muted-foreground mb-4 max-w-md">
                  Use o navegador integrado para acessar sites diretamente na plataforma
                </p>
                <Button onClick={openBrowser} size="lg">
                  <Play className="h-5 w-5 mr-2" />
                  Iniciar Navegação
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <ScrapingAnalyticsDashboard />
        </TabsContent>
      </Tabs>

      {/* Floating Browser */}
      <FloatingBrowser
        isOpen={showBrowser}
        onClose={closeBrowser}
        initialUrl="https://www.google.com"
      />
    </div>
  );
}
