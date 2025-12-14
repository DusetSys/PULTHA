import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { 
  Phone, 
  Loader2, 
  RefreshCw, 
  MessageSquare, 
  X, 
  Check,
  Wallet,
  Globe,
  Clock,
  Copy
} from "lucide-react";

interface Country {
  name: string;
  iso: string;
  prefix: string;
}

interface Product {
  name: string;
  price: number;
  count: number;
}

interface Order {
  id: number;
  phone: string;
  operator: string;
  product: string;
  price: number;
  status: string;
  expires: string;
  sms: Array<{ code: string; text: string; created_at: string }>;
  country: string;
}

const POPULAR_SERVICES = [
  { id: 'whatsapp', name: 'WhatsApp', icon: '💬' },
  { id: 'telegram', name: 'Telegram', icon: '✈️' },
  { id: 'instagram', name: 'Instagram', icon: '📷' },
  { id: 'facebook', name: 'Facebook', icon: '👤' },
  { id: 'twitter', name: 'Twitter/X', icon: '🐦' },
  { id: 'tiktok', name: 'TikTok', icon: '🎵' },
  { id: 'google', name: 'Google', icon: '🔍' },
  { id: 'microsoft', name: 'Microsoft', icon: '🪟' },
];

export default function VirtualNumbersPage() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [countries, setCountries] = useState<Record<string, Country>>({});
  const [products, setProducts] = useState<Record<string, Product>>({});
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [searchCountry, setSearchCountry] = useState('');
  const [checkingOrders, setCheckingOrders] = useState<Set<number>>(new Set());

  useEffect(() => {
    loadBalance();
    loadCountries();
    loadOrders();
  }, []);

  useEffect(() => {
    if (selectedCountry) {
      loadProducts(selectedCountry);
    }
  }, [selectedCountry]);

  // Auto-refresh orders every 10 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeOrders.some(o => o.status === 'PENDING')) {
        activeOrders.forEach(order => {
          if (order.status === 'PENDING') {
            checkSMS(order.id);
          }
        });
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [activeOrders]);

  const loadBalance = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'get_balance' }
      });
      if (error) throw error;
      setBalance(data.balance);
    } catch (error) {
      console.error('Error loading balance:', error);
    }
  };

  const loadCountries = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'get_countries' }
      });
      if (error) throw error;
      setCountries(data);
    } catch (error) {
      toast({
        title: "Erro",
        description: "Falha ao carregar países",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadProducts = async (country: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'get_products', country }
      });
      if (error) throw error;
      setProducts(data);
    } catch (error) {
      toast({
        title: "Erro",
        description: "Falha ao carregar serviços",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadOrders = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'get_orders' }
      });
      if (error) throw error;
      if (data.Data) {
        setActiveOrders(data.Data.filter((o: Order) => 
          o.status === 'PENDING' || o.status === 'RECEIVED'
        ).slice(0, 20));
      }
    } catch (error) {
      console.error('Error loading orders:', error);
    }
  };

  const buyNumber = async () => {
    if (!selectedCountry || !selectedProduct) {
      toast({
        title: "Erro",
        description: "Selecione país e serviço",
        variant: "destructive"
      });
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { 
          action: 'buy_number', 
          country: selectedCountry,
          product: selectedProduct
        }
      });
      if (error) throw error;
      
      setActiveOrders(prev => [data, ...prev]);
      loadBalance();
      
      toast({
        title: "Número comprado!",
        description: `Número: ${data.phone}`,
      });
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error.message || "Falha ao comprar número",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const checkSMS = async (orderId: number) => {
    setCheckingOrders(prev => new Set(prev).add(orderId));
    try {
      const { data, error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'check_sms', orderId }
      });
      if (error) throw error;
      
      setActiveOrders(prev => prev.map(o => 
        o.id === orderId ? { ...o, ...data } : o
      ));

      if (data.sms?.length > 0) {
        toast({
          title: "SMS Recebido!",
          description: `Código: ${data.sms[data.sms.length - 1].code}`,
        });
      }
    } catch (error) {
      console.error('Error checking SMS:', error);
    } finally {
      setCheckingOrders(prev => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    }
  };

  const cancelOrder = async (orderId: number) => {
    try {
      const { error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'cancel_order', orderId }
      });
      if (error) throw error;
      
      setActiveOrders(prev => prev.filter(o => o.id !== orderId));
      loadBalance();
      
      toast({
        title: "Pedido cancelado",
        description: "Saldo devolvido",
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Falha ao cancelar",
        variant: "destructive"
      });
    }
  };

  const finishOrder = async (orderId: number) => {
    try {
      const { error } = await supabase.functions.invoke('fivesim-numbers', {
        body: { action: 'finish_order', orderId }
      });
      if (error) throw error;
      
      setActiveOrders(prev => prev.filter(o => o.id !== orderId));
      
      toast({
        title: "Concluído",
        description: "Número finalizado com sucesso",
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Falha ao finalizar",
        variant: "destructive"
      });
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!", description: text });
  };

  const filteredCountries = Object.entries(countries).filter(([key, country]) =>
    country.name?.toLowerCase().includes(searchCountry.toLowerCase()) ||
    key.toLowerCase().includes(searchCountry.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge variant="outline" className="bg-yellow-500/20 text-yellow-400">Aguardando SMS</Badge>;
      case 'RECEIVED':
        return <Badge variant="outline" className="bg-green-500/20 text-green-400">SMS Recebido</Badge>;
      case 'CANCELED':
        return <Badge variant="outline" className="bg-red-500/20 text-red-400">Cancelado</Badge>;
      case 'FINISHED':
        return <Badge variant="outline" className="bg-blue-500/20 text-blue-400">Finalizado</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <DashboardLayout title="Números Virtuais" description="Compre números temporários para verificação SMS">
      <div className="space-y-6">
        <div className="flex items-center justify-end gap-4">
          <Card className="px-4 py-2">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-green-500" />
              <span className="font-bold">
              {balance !== null ? `₽${balance.toFixed(2)}` : '...'}
            </span>
          </div>
        </Card>
        <Button variant="outline" onClick={loadBalance}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        </div>

        <Tabs defaultValue="buy" className="space-y-4">
          <TabsList>
            <TabsTrigger value="buy">
              <Phone className="h-4 w-4 mr-2" />
              Comprar Número
            </TabsTrigger>
            <TabsTrigger value="orders">
              <MessageSquare className="h-4 w-4 mr-2" />
              Meus Pedidos ({activeOrders.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="buy" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {/* Country Selection */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Globe className="h-5 w-5" />
                    Selecionar País
                  </CardTitle>
                  <CardDescription>
                    {Object.keys(countries).length} países disponíveis
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    placeholder="Buscar país..."
                    value={searchCountry}
                    onChange={(e) => setSearchCountry(e.target.value)}
                  />
                  <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                    <SelectTrigger>
                      <SelectValue placeholder="Escolha um país" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {filteredCountries.slice(0, 50).map(([key, country]) => (
                        <SelectItem key={key} value={key}>
                          {country.name || key} {country.prefix && `(+${country.prefix})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              {/* Service Selection */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    Selecionar Serviço
                  </CardTitle>
                  <CardDescription>
                    {Object.keys(products).length} serviços disponíveis
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Popular Services */}
                  <div className="grid grid-cols-4 gap-2">
                    {POPULAR_SERVICES.map(service => {
                      const product = products[service.id];
                      return (
                        <Button
                          key={service.id}
                          variant={selectedProduct === service.id ? "default" : "outline"}
                          className="flex flex-col h-auto py-3"
                          onClick={() => product && setSelectedProduct(service.id)}
                          disabled={!product || (product.count === 0)}
                        >
                          <span className="text-xl">{service.icon}</span>
                          <span className="text-xs mt-1">{service.name}</span>
                          {product && (
                            <span className="text-xs text-muted-foreground">
                              ₽{product.price?.toFixed(2) || '?'}
                            </span>
                          )}
                        </Button>
                      );
                    })}
                  </div>

                  <div className="relative">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">
                        ou escolha outro
                      </span>
                    </div>
                  </div>

                  <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                    <SelectTrigger>
                      <SelectValue placeholder="Escolha um serviço" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {Object.entries(products)
                        .filter(([_, p]) => p.count > 0)
                        .sort((a, b) => a[0].localeCompare(b[0]))
                        .map(([key, product]) => (
                          <SelectItem key={key} value={key}>
                            {key} - ₽{product.price?.toFixed(2)} ({product.count} disponíveis)
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            </div>

            {/* Buy Button */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-lg font-medium">
                      {selectedCountry && selectedProduct ? (
                        <>
                          {countries[selectedCountry]?.name || selectedCountry} - {selectedProduct}
                          {products[selectedProduct] && (
                            <span className="ml-2 text-green-500">
                              ₽{products[selectedProduct].price?.toFixed(2)}
                            </span>
                          )}
                        </>
                      ) : (
                        'Selecione país e serviço'
                      )}
                    </p>
                  </div>
                  <Button 
                    size="lg" 
                    onClick={buyNumber}
                    disabled={isLoading || !selectedCountry || !selectedProduct}
                  >
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Phone className="h-4 w-4 mr-2" />
                    )}
                    Comprar Número
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Pedidos Ativos</CardTitle>
                  <Button variant="outline" size="sm" onClick={loadOrders}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Atualizar
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {activeOrders.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Phone className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>Nenhum pedido ativo</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Número</TableHead>
                        <TableHead>Serviço</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>SMS</TableHead>
                        <TableHead>Expira</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeOrders.map(order => (
                        <TableRow key={order.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-mono">{order.phone}</span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => copyToClipboard(order.phone)}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>{order.product}</TableCell>
                          <TableCell>{getStatusBadge(order.status)}</TableCell>
                          <TableCell>
                            {order.sms && order.sms.length > 0 ? (
                              <div className="flex items-center gap-2">
                                <Badge className="bg-green-500">
                                  {order.sms[order.sms.length - 1].code}
                                </Badge>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => copyToClipboard(order.sms[order.sms.length - 1].code)}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {order.expires ? new Date(order.expires).toLocaleTimeString() : '-'}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => checkSMS(order.id)}
                                disabled={checkingOrders.has(order.id)}
                              >
                                {checkingOrders.has(order.id) ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-4 w-4" />
                                )}
                              </Button>
                              {order.sms && order.sms.length > 0 && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="text-green-500"
                                  onClick={() => finishOrder(order.id)}
                                >
                                  <Check className="h-4 w-4" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-red-500"
                                onClick={() => cancelOrder(order.id)}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
