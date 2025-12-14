import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Phone,
  Mail,
  Hash,
  Copy,
  Shuffle,
  SortAsc,
  Trash2,
  Download,
  Loader2,
  Sparkles,
  Globe,
  User,
  MapPin,
  Building,
  CreditCard,
  Calendar,
  Languages,
  Wand2,
  CheckCircle,
  RefreshCw,
  FileText,
  Zap,
  ShieldCheck,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface Props {
  onDataProcessed?: (data: string[]) => void;
}

// Country data for fake generator
const COUNTRIES = [
  { code: "BR", name: "Brasil", phonePrefix: "+55", locale: "pt-BR" },
  { code: "US", name: "Estados Unidos", phonePrefix: "+1", locale: "en-US" },
  { code: "UK", name: "Reino Unido", phonePrefix: "+44", locale: "en-GB" },
  { code: "DE", name: "Alemanha", phonePrefix: "+49", locale: "de-DE" },
  { code: "FR", name: "França", phonePrefix: "+33", locale: "fr-FR" },
  { code: "ES", name: "Espanha", phonePrefix: "+34", locale: "es-ES" },
  { code: "IT", name: "Itália", phonePrefix: "+39", locale: "it-IT" },
  { code: "PT", name: "Portugal", phonePrefix: "+351", locale: "pt-PT" },
  { code: "JP", name: "Japão", phonePrefix: "+81", locale: "ja-JP" },
  { code: "CN", name: "China", phonePrefix: "+86", locale: "zh-CN" },
  { code: "IN", name: "Índia", phonePrefix: "+91", locale: "hi-IN" },
  { code: "MX", name: "México", phonePrefix: "+52", locale: "es-MX" },
  { code: "AR", name: "Argentina", phonePrefix: "+54", locale: "es-AR" },
  { code: "CO", name: "Colômbia", phonePrefix: "+57", locale: "es-CO" },
  { code: "CL", name: "Chile", phonePrefix: "+56", locale: "es-CL" },
  { code: "RU", name: "Rússia", phonePrefix: "+7", locale: "ru-RU" },
  { code: "KR", name: "Coreia do Sul", phonePrefix: "+82", locale: "ko-KR" },
  { code: "AU", name: "Austrália", phonePrefix: "+61", locale: "en-AU" },
  { code: "CA", name: "Canadá", phonePrefix: "+1", locale: "en-CA" },
  { code: "ZA", name: "África do Sul", phonePrefix: "+27", locale: "en-ZA" },
];

const FIRST_NAMES: Record<string, string[]> = {
  BR: [
    "João",
    "Maria",
    "Pedro",
    "Ana",
    "Carlos",
    "Juliana",
    "Lucas",
    "Beatriz",
    "Gabriel",
    "Larissa",
    "Rafael",
    "Fernanda",
    "Matheus",
    "Amanda",
    "Gustavo",
    "Camila",
  ],
  US: [
    "James",
    "Mary",
    "John",
    "Patricia",
    "Robert",
    "Jennifer",
    "Michael",
    "Linda",
    "William",
    "Elizabeth",
    "David",
    "Barbara",
    "Richard",
    "Susan",
    "Joseph",
    "Jessica",
  ],
  UK: [
    "Oliver",
    "Olivia",
    "George",
    "Amelia",
    "Harry",
    "Isla",
    "Jack",
    "Ava",
    "Charlie",
    "Emily",
    "Thomas",
    "Sophia",
    "Oscar",
    "Grace",
    "William",
    "Mia",
  ],
  DE: [
    "Lukas",
    "Marie",
    "Leon",
    "Sophie",
    "Finn",
    "Anna",
    "Paul",
    "Leonie",
    "Felix",
    "Lena",
    "Noah",
    "Mia",
    "Ben",
    "Emma",
    "Tim",
    "Hannah",
  ],
  FR: [
    "Lucas",
    "Emma",
    "Gabriel",
    "Jade",
    "Louis",
    "Louise",
    "Raphaël",
    "Alice",
    "Arthur",
    "Chloé",
    "Hugo",
    "Léa",
    "Jules",
    "Manon",
    "Adam",
    "Inès",
  ],
  ES: [
    "Hugo",
    "Lucía",
    "Daniel",
    "Sofía",
    "Pablo",
    "María",
    "Alejandro",
    "Paula",
    "Álvaro",
    "Daniela",
    "Adrián",
    "Alba",
    "David",
    "Sara",
    "Carlos",
    "Valeria",
  ],
  IT: [
    "Francesco",
    "Giulia",
    "Alessandro",
    "Sofia",
    "Lorenzo",
    "Aurora",
    "Leonardo",
    "Alice",
    "Matteo",
    "Emma",
    "Andrea",
    "Ginevra",
    "Gabriele",
    "Chiara",
    "Tommaso",
    "Anna",
  ],
  PT: [
    "Miguel",
    "Maria",
    "João",
    "Leonor",
    "Rodrigo",
    "Matilde",
    "Martim",
    "Beatriz",
    "Afonso",
    "Carolina",
    "Tomás",
    "Ana",
    "Guilherme",
    "Mariana",
    "Santiago",
    "Inês",
  ],
  JP: [
    "Haruto",
    "Himari",
    "Yuto",
    "Hina",
    "Sota",
    "Yui",
    "Haruki",
    "Aoi",
    "Yuki",
    "Akari",
    "Hayato",
    "Mei",
    "Ren",
    "Sakura",
    "Riku",
    "Koharu",
  ],
  CN: [
    "Wei",
    "Fang",
    "Ming",
    "Xiu",
    "Jun",
    "Lan",
    "Tao",
    "Mei",
    "Cheng",
    "Ying",
    "Hong",
    "Jing",
    "Ping",
    "Hui",
    "Lei",
    "Na",
  ],
  IN: [
    "Aarav",
    "Aanya",
    "Vihaan",
    "Saanvi",
    "Aditya",
    "Ishita",
    "Arjun",
    "Ananya",
    "Vivaan",
    "Diya",
    "Reyansh",
    "Myra",
    "Krishna",
    "Aadhya",
    "Kabir",
    "Kiara",
  ],
  MX: [
    "Santiago",
    "Sofía",
    "Mateo",
    "Valentina",
    "Sebastián",
    "Isabella",
    "Leonardo",
    "Camila",
    "Diego",
    "María",
    "Emiliano",
    "Regina",
    "Miguel",
    "Ximena",
    "Daniel",
    "Natalia",
  ],
  AR: [
    "Benjamín",
    "Valentina",
    "Bautista",
    "Emma",
    "Mateo",
    "Catalina",
    "Santino",
    "Mía",
    "Thiago",
    "Martina",
    "Agustín",
    "Delfina",
    "Lautaro",
    "Olivia",
    "Juan",
    "Josefina",
  ],
  CO: [
    "Samuel",
    "Valeria",
    "Santiago",
    "Gabriela",
    "Matías",
    "Sara",
    "Nicolás",
    "Isabella",
    "Alejandro",
    "María",
    "Sebastián",
    "Sofía",
    "Juan",
    "Luciana",
    "Daniel",
    "Mariana",
  ],
  CL: [
    "Agustín",
    "Sofía",
    "Benjamín",
    "Martina",
    "Vicente",
    "Florencia",
    "Martín",
    "Isidora",
    "Matías",
    "Valentina",
    "Tomás",
    "Catalina",
    "Sebastián",
    "Emilia",
    "Joaquín",
    "Antonella",
  ],
  RU: [
    "Aleksandr",
    "Anastasiya",
    "Dmitri",
    "Anna",
    "Maxim",
    "Mariya",
    "Sergei",
    "Ekaterina",
    "Andrei",
    "Elena",
    "Ivan",
    "Olga",
    "Alexei",
    "Natalia",
    "Mikhail",
    "Tatiana",
  ],
  KR: [
    "Minjun",
    "Seo-yeon",
    "Seo-jun",
    "Ha-yoon",
    "Do-yoon",
    "Seo-yoon",
    "Ye-jun",
    "Ji-yu",
    "Si-woo",
    "Ha-rin",
    "Yu-jun",
    "Yun-seo",
    "Ji-ho",
    "Ji-woo",
    "Jun-seo",
    "Chae-won",
  ],
  AU: [
    "Oliver",
    "Charlotte",
    "William",
    "Olivia",
    "Jack",
    "Amelia",
    "Noah",
    "Isla",
    "Thomas",
    "Ava",
    "Leo",
    "Mia",
    "Henry",
    "Grace",
    "Charlie",
    "Chloe",
  ],
  CA: [
    "Liam",
    "Emma",
    "Noah",
    "Olivia",
    "Ethan",
    "Ava",
    "Lucas",
    "Sophia",
    "James",
    "Isabella",
    "Benjamin",
    "Mia",
    "Logan",
    "Charlotte",
    "Alexander",
    "Amelia",
  ],
  ZA: [
    "Junior",
    "Enzokuhle",
    "Liam",
    "Rethabile",
    "Lubanzi",
    "Melokuhle",
    "Amogelang",
    "Omphile",
    "Bandile",
    "Amahle",
    "Siyabonga",
    "Minenhle",
    "Thabo",
    "Naledi",
    "Themba",
    "Lerato",
  ],
};

const LAST_NAMES: Record<string, string[]> = {
  BR: [
    "Silva",
    "Santos",
    "Oliveira",
    "Souza",
    "Rodrigues",
    "Ferreira",
    "Alves",
    "Pereira",
    "Lima",
    "Gomes",
    "Costa",
    "Ribeiro",
    "Martins",
    "Carvalho",
    "Almeida",
    "Lopes",
  ],
  US: [
    "Smith",
    "Johnson",
    "Williams",
    "Brown",
    "Jones",
    "Garcia",
    "Miller",
    "Davis",
    "Rodriguez",
    "Martinez",
    "Hernandez",
    "Lopez",
    "Gonzalez",
    "Wilson",
    "Anderson",
    "Thomas",
  ],
  UK: [
    "Smith",
    "Jones",
    "Williams",
    "Taylor",
    "Brown",
    "Davies",
    "Evans",
    "Wilson",
    "Thomas",
    "Johnson",
    "Roberts",
    "Robinson",
    "Thompson",
    "Wright",
    "Walker",
    "White",
  ],
  DE: [
    "Müller",
    "Schmidt",
    "Schneider",
    "Fischer",
    "Weber",
    "Meyer",
    "Wagner",
    "Becker",
    "Schulz",
    "Hoffmann",
    "Schäfer",
    "Koch",
    "Bauer",
    "Richter",
    "Klein",
    "Wolf",
  ],
  FR: [
    "Martin",
    "Bernard",
    "Dubois",
    "Thomas",
    "Robert",
    "Richard",
    "Petit",
    "Durand",
    "Leroy",
    "Moreau",
    "Simon",
    "Laurent",
    "Lefebvre",
    "Michel",
    "Garcia",
    "David",
  ],
  ES: [
    "García",
    "Rodríguez",
    "Martínez",
    "López",
    "González",
    "Hernández",
    "Pérez",
    "Sánchez",
    "Ramírez",
    "Torres",
    "Flores",
    "Rivera",
    "Gómez",
    "Díaz",
    "Reyes",
    "Cruz",
  ],
  IT: [
    "Rossi",
    "Russo",
    "Ferrari",
    "Esposito",
    "Bianchi",
    "Romano",
    "Colombo",
    "Ricci",
    "Marino",
    "Greco",
    "Bruno",
    "Gallo",
    "Conti",
    "De Luca",
    "Mancini",
    "Costa",
  ],
  PT: [
    "Silva",
    "Santos",
    "Ferreira",
    "Pereira",
    "Oliveira",
    "Costa",
    "Rodrigues",
    "Martins",
    "Jesus",
    "Sousa",
    "Fernandes",
    "Gonçalves",
    "Gomes",
    "Lopes",
    "Marques",
    "Alves",
  ],
  JP: [
    "Sato",
    "Suzuki",
    "Takahashi",
    "Tanaka",
    "Watanabe",
    "Ito",
    "Yamamoto",
    "Nakamura",
    "Kobayashi",
    "Kato",
    "Yoshida",
    "Yamada",
    "Sasaki",
    "Yamaguchi",
    "Matsumoto",
    "Inoue",
  ],
  CN: [
    "Wang",
    "Li",
    "Zhang",
    "Liu",
    "Chen",
    "Yang",
    "Huang",
    "Zhao",
    "Wu",
    "Zhou",
    "Xu",
    "Sun",
    "Ma",
    "Zhu",
    "Hu",
    "Guo",
  ],
  IN: [
    "Sharma",
    "Verma",
    "Gupta",
    "Singh",
    "Kumar",
    "Patel",
    "Shah",
    "Joshi",
    "Reddy",
    "Rao",
    "Nair",
    "Menon",
    "Iyer",
    "Pillai",
    "Das",
    "Roy",
  ],
  MX: [
    "Hernández",
    "García",
    "Martínez",
    "López",
    "González",
    "Rodríguez",
    "Pérez",
    "Sánchez",
    "Ramírez",
    "Cruz",
    "Flores",
    "Gómez",
    "Morales",
    "Vázquez",
    "Reyes",
    "Torres",
  ],
  AR: [
    "González",
    "Rodríguez",
    "Gómez",
    "Fernández",
    "López",
    "Díaz",
    "Martínez",
    "Pérez",
    "García",
    "Sánchez",
    "Romero",
    "Sosa",
    "Torres",
    "Álvarez",
    "Ruiz",
    "Ramírez",
  ],
  CO: [
    "Rodríguez",
    "González",
    "Gómez",
    "García",
    "Martínez",
    "López",
    "Hernández",
    "Sánchez",
    "Pérez",
    "Ramírez",
    "Torres",
    "Flores",
    "Rivera",
    "Díaz",
    "Reyes",
    "Cruz",
  ],
  CL: [
    "González",
    "Muñoz",
    "Rojas",
    "Díaz",
    "Pérez",
    "Soto",
    "Contreras",
    "Silva",
    "Martínez",
    "Sepúlveda",
    "Morales",
    "Rodríguez",
    "López",
    "Fuentes",
    "Hernández",
    "García",
  ],
  RU: [
    "Ivanov",
    "Smirnov",
    "Kuznetsov",
    "Popov",
    "Sokolov",
    "Lebedev",
    "Kozlov",
    "Novikov",
    "Morozov",
    "Petrov",
    "Volkov",
    "Soloviev",
    "Vasiliev",
    "Zaicev",
    "Pavlov",
    "Semionov",
  ],
  KR: [
    "Kim",
    "Lee",
    "Park",
    "Choi",
    "Jung",
    "Kang",
    "Cho",
    "Yoon",
    "Jang",
    "Lim",
    "Han",
    "Oh",
    "Seo",
    "Shin",
    "Kwon",
    "Hwang",
  ],
  AU: [
    "Smith",
    "Jones",
    "Williams",
    "Brown",
    "Wilson",
    "Taylor",
    "Johnson",
    "White",
    "Martin",
    "Anderson",
    "Thompson",
    "Nguyen",
    "Thomas",
    "Walker",
    "Harris",
    "Lee",
  ],
  CA: [
    "Smith",
    "Brown",
    "Wilson",
    "Thomson",
    "Campbell",
    "Anderson",
    "MacDonald",
    "Stewart",
    "Taylor",
    "Scott",
    "Reid",
    "Murray",
    "Clark",
    "Morrison",
    "Young",
    "Mitchell",
  ],
  ZA: [
    "Nkosi",
    "Dlamini",
    "Ndlovu",
    "Khumalo",
    "Zulu",
    "Mthembu",
    "Cele",
    "Mbeki",
    "Mokoena",
    "Molefe",
    "Van der Merwe",
    "Botha",
    "Van Wyk",
    "Pretorius",
    "Jacobs",
    "Malan",
  ],
};

const DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "proton.me",
  "mail.com",
];

export default function AdditionalServices({ onDataProcessed }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();

  // Formatter states
  const [inputData, setInputData] = useState("");
  const [outputData, setOutputData] = useState("");
  const [processing, setProcessing] = useState(false);

  // Fake generator states
  const [fakeCountry, setFakeCountry] = useState("BR");
  const [fakeQuantity, setFakeQuantity] = useState(10);
  const [fakeGeneratedData, setFakeGeneratedData] = useState<any[]>([]);
  const [generatingFake, setGeneratingFake] = useState(false);

  // Translator states
  const [translateFrom, setTranslateFrom] = useState("auto");
  const [translateTo, setTranslateTo] = useState("en");
  const [translateInput, setTranslateInput] = useState("");
  const [translateOutput, setTranslateOutput] = useState("");
  const [translating, setTranslating] = useState(false);

  // AI text enhancement states
  const [aiInput, setAiInput] = useState("");
  const [aiOutput, setAiOutput] = useState("");
  const [aiProcessing, setAiProcessing] = useState(false);
  const [aiAction, setAiAction] = useState("enhance");

  // Email validation states
  const [emailInput, setEmailInput] = useState("");
  const [validatingEmails, setValidatingEmails] = useState(false);
  const [emailValidationResults, setEmailValidationResults] = useState<any[]>([]);
  const [emailValidationSummary, setEmailValidationSummary] = useState<any>(null);
  const [validationProgress, setValidationProgress] = useState(0);

  // Phone validation states
  const [phoneInput, setPhoneInput] = useState("");
  const [validatingPhones, setValidatingPhones] = useState(false);
  const [phoneValidationResults, setPhoneValidationResults] = useState<any[]>([]);
  const [phoneValidationSummary, setPhoneValidationSummary] = useState<any>(null);
  const [phoneValidationProgress, setPhoneValidationProgress] = useState(0);

  // Temp email states
  const [tempEmail, setTempEmail] = useState("");
  const [tempEmailSidToken, setTempEmailSidToken] = useState("");
  const [tempEmailMessages, setTempEmailMessages] = useState<any[]>([]);
  const [loadingTempEmail, setLoadingTempEmail] = useState(false);
  const [checkingMessages, setCheckingMessages] = useState(false);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [emailContent, setEmailContent] = useState<any>(null);
  const [loadingEmailContent, setLoadingEmailContent] = useState(false);

  // Guerrilla Mail API integration
  const generateTempEmail = async () => {
    setLoadingTempEmail(true);
    try {
      const { data, error } = await supabase.functions.invoke('temp-email', {
        body: { action: 'get_email_address' }
      });
      
      if (error) throw error;
      
      if (data?.success && data?.data?.email_addr) {
        setTempEmail(data.data.email_addr);
        setTempEmailSidToken(data.data.sid_token || '');
        setTempEmailMessages([]);
        setSelectedEmailId(null);
        setEmailContent(null);
        toast({ 
          title: "Email temporário criado!", 
          description: `${data.data.email_addr}` 
        });
      } else {
        throw new Error('Falha ao gerar email');
      }
    } catch (error: any) {
      console.error('Temp email error:', error);
      toast({ 
        title: "Erro ao gerar email", 
        description: error.message,
        variant: "destructive" 
      });
    } finally {
      setLoadingTempEmail(false);
    }
  };

  const checkTempEmailMessages = async () => {
    if (!tempEmailSidToken) {
      toast({ title: "Gere um email primeiro", variant: "destructive" });
      return;
    }
    
    setCheckingMessages(true);
    try {
      const { data, error } = await supabase.functions.invoke('temp-email', {
        body: { 
          action: 'get_email_list',
          sid_token: tempEmailSidToken
        }
      });
      
      if (error) throw error;
      
      if (data?.success && data?.data?.list) {
        const messages = data.data.list.map((msg: any) => ({
          id: msg.mail_id,
          from: msg.mail_from,
          subject: msg.mail_subject || '(Sem assunto)',
          date: new Date(msg.mail_timestamp * 1000).toISOString(),
          excerpt: msg.mail_excerpt || ''
        }));
        setTempEmailMessages(messages);
        toast({ 
          title: "Caixa de entrada atualizada",
          description: `${messages.length} mensagem(s) encontrada(s)`
        });
      } else {
        setTempEmailMessages([]);
        toast({ title: "Nenhuma mensagem nova" });
      }
    } catch (error: any) {
      console.error('Check email error:', error);
      toast({ 
        title: "Erro ao verificar mensagens", 
        description: error.message,
        variant: "destructive" 
      });
    } finally {
      setCheckingMessages(false);
    }
  };

  const fetchEmailContent = async (emailId: string) => {
    if (!tempEmailSidToken) return;
    
    setLoadingEmailContent(true);
    setSelectedEmailId(emailId);
    try {
      const { data, error } = await supabase.functions.invoke('temp-email', {
        body: { 
          action: 'fetch_email',
          sid_token: tempEmailSidToken,
          email_id: emailId
        }
      });
      
      if (error) throw error;
      
      if (data?.success && data?.data) {
        setEmailContent({
          from: data.data.mail_from,
          subject: data.data.mail_subject,
          body: data.data.mail_body,
          date: new Date(data.data.mail_timestamp * 1000).toISOString()
        });
      }
    } catch (error: any) {
      console.error('Fetch email error:', error);
      toast({ 
        title: "Erro ao carregar email", 
        description: error.message,
        variant: "destructive" 
      });
    } finally {
      setLoadingEmailContent(false);
    }
  };

  const deleteTempEmailSession = async () => {
    if (!tempEmailSidToken) return;
    
    try {
      await supabase.functions.invoke('temp-email', {
        body: { 
          action: 'forget_me',
          sid_token: tempEmailSidToken
        }
      });
      
      setTempEmail('');
      setTempEmailSidToken('');
      setTempEmailMessages([]);
      setSelectedEmailId(null);
      setEmailContent(null);
      toast({ title: "Sessão encerrada" });
    } catch (error: any) {
      console.error('Delete session error:', error);
    }
  };

  // ========== FORMATTERS ==========

  const formatPhones = () => {
    const lines = inputData.split("\n").filter((l) => l.trim());
    const formatted = lines.map((line) => {
      // Remove all non-numeric characters except +
      let phone = line.replace(/[^\d+]/g, "");
      // Add + if missing and starts with country code
      if (!phone.startsWith("+") && phone.length > 10) {
        phone = "+" + phone;
      }
      return phone;
    });
    setOutputData(formatted.join("\n"));
    toast({ title: "Telefones formatados!", description: `${formatted.length} números processados` });
  };

  const formatEmails = () => {
    const lines = inputData.split("\n").filter((l) => l.trim());
    const formatted = lines.map((line) => line.trim().toLowerCase());
    // Filter valid emails
    const valid = formatted.filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    setOutputData(valid.join("\n"));
    toast({ title: "Emails formatados!", description: `${valid.length} emails válidos` });
  };

  const removeDuplicates = () => {
    const lines = inputData.split("\n").filter((l) => l.trim());
    const unique = [...new Set(lines.map((l) => l.trim()))];
    setOutputData(unique.join("\n"));
    toast({
      title: "Duplicatas removidas!",
      description: `${lines.length - unique.length} duplicatas removidas de ${lines.length}`,
    });
  };

  const sortAlphabetically = () => {
    const lines = inputData.split("\n").filter((l) => l.trim());
    const sorted = lines.map((l) => l.trim()).sort((a, b) => a.localeCompare(b, "pt-BR"));
    setOutputData(sorted.join("\n"));
    toast({ title: "Ordenado alfabeticamente!" });
  };

  const shuffleData = () => {
    const lines = inputData.split("\n").filter((l) => l.trim());
    const shuffled = [...lines].sort(() => Math.random() - 0.5);
    setOutputData(shuffled.join("\n"));
    toast({ title: "Dados embaralhados!" });
  };

  const extractPhones = () => {
    const phoneRegex = /(\+?\d{1,4}[\s.-]?)?(\(?\d{2,3}\)?[\s.-]?)(\d{4,5}[\s.-]?\d{4})/g;
    const matches = inputData.match(phoneRegex) || [];
    setOutputData(matches.join("\n"));
    toast({ title: "Telefones extraídos!", description: `${matches.length} números encontrados` });
  };

  const extractEmails = () => {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const matches = inputData.match(emailRegex) || [];
    setOutputData([...new Set(matches)].join("\n"));
    toast({ title: "Emails extraídos!", description: `${matches.length} emails encontrados` });
  };

  const cleanData = () => {
    const lines = inputData
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && l.length > 2);
    // Remove special characters but keep essential ones
    const cleaned = lines.map((l) => l.replace(/[^\w\s@.+\-_]/g, "").trim());
    setOutputData(cleaned.filter(Boolean).join("\n"));
    toast({ title: "Dados limpos!" });
  };

  const toUpperCase = () => {
    setOutputData(inputData.toUpperCase());
  };

  const toLowerCase = () => {
    setOutputData(inputData.toLowerCase());
  };

  const toTitleCase = () => {
    const result = inputData
      .toLowerCase()
      .split("\n")
      .map((line) =>
        line
          .split(" ")
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(" ")
      )
      .join("\n");
    setOutputData(result);
  };

  // ========== FAKE DATA GENERATOR ==========

  const generateFakeData = () => {
    setGeneratingFake(true);

    setTimeout(() => {
      const country = COUNTRIES.find((c) => c.code === fakeCountry)!;
      const firstNames = FIRST_NAMES[fakeCountry] || FIRST_NAMES.US;
      const lastNames = LAST_NAMES[fakeCountry] || LAST_NAMES.US;

      const data = Array.from({ length: fakeQuantity }, (_, i) => {
        const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
        const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
        const domain = DOMAINS[Math.floor(Math.random() * DOMAINS.length)];

        // Generate phone based on country
        let phone = country.phonePrefix;
        const phoneLength = fakeCountry === "BR" ? 11 : 10;
        for (let j = 0; j < phoneLength; j++) {
          phone += Math.floor(Math.random() * 10);
        }

        // Generate email
        const emailVariants = [
          `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${domain}`,
          `${firstName.toLowerCase()}${lastName.toLowerCase()}${Math.floor(Math.random() * 99)}@${domain}`,
          `${firstName.toLowerCase()}_${lastName.toLowerCase()}@${domain}`,
        ];
        const email = emailVariants[Math.floor(Math.random() * emailVariants.length)]
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, ""); // Remove accents

        // Generate username
        const username = `@${firstName.toLowerCase()}${lastName.toLowerCase()}${Math.floor(Math.random() * 999)}`
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");

        // Generate birthdate
        const year = 1960 + Math.floor(Math.random() * 45);
        const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, "0");
        const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, "0");
        const birthdate = `${year}-${month}-${day}`;

        // Generate address
        const streetNumber = Math.floor(Math.random() * 9999) + 1;
        const cityIndex = Math.floor(Math.random() * 10);

        return {
          id: i + 1,
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`,
          email,
          phone,
          username,
          birthdate,
          country: country.name,
          streetNumber,
        };
      });

      setFakeGeneratedData(data);
      setGeneratingFake(false);
      toast({ title: "Dados gerados!", description: `${fakeQuantity} registros criados` });
    }, 500);
  };

  const exportFakeData = (format: "csv" | "json") => {
    if (fakeGeneratedData.length === 0) return;

    let content = "";
    let filename = "";

    if (format === "csv") {
      const headers = ["Nome", "Email", "Telefone", "Username", "Data Nascimento", "País"];
      const rows = fakeGeneratedData.map((d) =>
        [d.fullName, d.email, d.phone, d.username, d.birthdate, d.country].join(",")
      );
      content = [headers.join(","), ...rows].join("\n");
      filename = `fake_data_${fakeCountry}_${Date.now()}.csv`;
    } else {
      content = JSON.stringify(fakeGeneratedData, null, 2);
      filename = `fake_data_${fakeCountry}_${Date.now()}.json`;
    }

    const blob = new Blob([content], { type: format === "csv" ? "text/csv" : "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ========== AI TRANSLATOR ==========

  const handleTranslate = async () => {
    if (!translateInput.trim()) return;

    setTranslating(true);
    try {
      const response = await supabase.functions.invoke("badaro-chat", {
        body: {
          messages: [
            {
              role: "user",
              content: `Traduza o seguinte texto para ${
                translateTo === "en"
                  ? "inglês"
                  : translateTo === "es"
                  ? "espanhol"
                  : translateTo === "pt"
                  ? "português"
                  : translateTo === "fr"
                  ? "francês"
                  : translateTo === "de"
                  ? "alemão"
                  : translateTo === "it"
                  ? "italiano"
                  : translateTo === "zh"
                  ? "chinês"
                  : translateTo === "ja"
                  ? "japonês"
                  : translateTo === "ko"
                  ? "coreano"
                  : translateTo === "ru"
                  ? "russo"
                  : translateTo === "ar"
                  ? "árabe"
                  : "inglês"
              }. Responda APENAS com a tradução, sem explicações:\n\n${translateInput}`,
            },
          ],
        },
      });

      if (response.error) throw response.error;

      // Handle streaming response
      const reader = response.data.getReader?.();
      if (reader) {
        let result = "";
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ") && line !== "data: [DONE]") {
              try {
                const json = JSON.parse(line.slice(6));
                const content = json.choices?.[0]?.delta?.content;
                if (content) {
                  result += content;
                  setTranslateOutput(result);
                }
              } catch {}
            }
          }
        }
      }
    } catch (error) {
      console.error("Translation error:", error);
      toast({ title: "Erro na tradução", variant: "destructive" });
    } finally {
      setTranslating(false);
    }
  };

  // ========== AI TEXT ENHANCEMENT ==========

  const handleAIAction = async () => {
    if (!aiInput.trim()) return;

    setAiProcessing(true);
    setAiOutput("");

    const prompts: Record<string, string> = {
      enhance: "Melhore e profissionalize o seguinte texto, mantendo o significado original. Responda APENAS com o texto melhorado:",
      summarize: "Resuma o seguinte texto de forma concisa. Responda APENAS com o resumo:",
      expand: "Expanda o seguinte texto com mais detalhes e informações relevantes. Responda APENAS com o texto expandido:",
      rewrite: "Reescreva o seguinte texto de forma diferente, mantendo o significado. Responda APENAS com o texto reescrito:",
      formal: "Transforme o seguinte texto em linguagem formal e profissional. Responda APENAS com o texto formal:",
      casual: "Transforme o seguinte texto em linguagem casual e amigável. Responda APENAS com o texto casual:",
      hashtags: "Gere 10-15 hashtags relevantes para o seguinte texto/tema. Responda APENAS com as hashtags:",
      emojis: "Adicione emojis apropriados ao seguinte texto. Responda APENAS com o texto com emojis:",
    };

    try {
      const response = await supabase.functions.invoke("badaro-chat", {
        body: {
          messages: [
            {
              role: "user",
              content: `${prompts[aiAction]}\n\n${aiInput}`,
            },
          ],
        },
      });

      if (response.error) throw response.error;

      const reader = response.data.getReader?.();
      if (reader) {
        let result = "";
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ") && line !== "data: [DONE]") {
              try {
                const json = JSON.parse(line.slice(6));
                const content = json.choices?.[0]?.delta?.content;
                if (content) {
                  result += content;
                  setAiOutput(result);
                }
              } catch {}
            }
          }
        }
      }
    } catch (error) {
      console.error("AI action error:", error);
      toast({ title: "Erro no processamento", variant: "destructive" });
    } finally {
      setAiProcessing(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  // ========== EMAIL VALIDATION ==========

  const handleEmailValidation = async () => {
    const emails = emailInput.split("\n").filter((e) => e.trim());
    if (emails.length === 0) {
      toast({ title: "Insira emails para validar", variant: "destructive" });
      return;
    }

    setValidatingEmails(true);
    setEmailValidationResults([]);
    setEmailValidationSummary(null);
    setValidationProgress(10);

    try {
      setValidationProgress(30);
      
      const response = await supabase.functions.invoke("validate-emails", {
        body: { emails },
      });

      setValidationProgress(80);

      if (response.error) throw response.error;

      const { results, summary } = response.data;
      setEmailValidationResults(results);
      setEmailValidationSummary(summary);
      setValidationProgress(100);

      toast({
        title: "Validação concluída!",
        description: `${summary.valid} válidos, ${summary.invalid} inválidos`,
      });
    } catch (error) {
      console.error("Email validation error:", error);
      toast({ title: "Erro na validação", variant: "destructive" });
    } finally {
      setValidatingEmails(false);
    }
  };

  const exportValidEmails = () => {
    const validEmails = emailValidationResults
      .filter((r) => r.isValid)
      .map((r) => r.email)
      .join("\n");
    
    const blob = new Blob([validEmails], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `valid_emails_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportInvalidEmails = () => {
    const invalidEmails = emailValidationResults
      .filter((r) => !r.isValid)
      .map((r) => `${r.email} - ${r.reason}`)
      .join("\n");
    
    const blob = new Blob([invalidEmails], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invalid_emails_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ========== PHONE VALIDATION ==========

  const handlePhoneValidation = async () => {
    const phones = phoneInput.split("\n").filter((p) => p.trim());
    if (phones.length === 0) {
      toast({ title: "Insira telefones para validar", variant: "destructive" });
      return;
    }

    setValidatingPhones(true);
    setPhoneValidationResults([]);
    setPhoneValidationSummary(null);
    setPhoneValidationProgress(10);

    try {
      setPhoneValidationProgress(30);
      
      const response = await supabase.functions.invoke("validate-phones", {
        body: { phones },
      });

      setPhoneValidationProgress(80);

      if (response.error) throw response.error;

      const { results, summary } = response.data;
      setPhoneValidationResults(results);
      setPhoneValidationSummary(summary);
      setPhoneValidationProgress(100);

      toast({
        title: "Validação concluída!",
        description: `${summary.valid} válidos, ${summary.invalid} inválidos`,
      });
    } catch (error) {
      console.error("Phone validation error:", error);
      toast({ title: "Erro na validação", variant: "destructive" });
    } finally {
      setValidatingPhones(false);
    }
  };

  const exportValidPhones = () => {
    const validPhones = phoneValidationResults
      .filter((r) => r.isValid)
      .map((r) => r.formatted)
      .join("\n");
    
    const blob = new Blob([validPhones], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `valid_phones_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportInvalidPhones = () => {
    const invalidPhones = phoneValidationResults
      .filter((r) => !r.isValid)
      .map((r) => `${r.phone} - ${r.reason}`)
      .join("\n");
    
    const blob = new Blob([invalidPhones], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invalid_phones_${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="formatter" className="w-full">
        <TabsList className="grid grid-cols-4 md:grid-cols-7 w-full">
          <TabsTrigger value="formatter" className="gap-1 text-xs md:text-sm">
            <Hash className="w-3 h-3 md:w-4 md:h-4" /> Formatação
          </TabsTrigger>
          <TabsTrigger value="validator" className="gap-1 text-xs md:text-sm">
            <Mail className="w-3 h-3 md:w-4 md:h-4" /> Emails
          </TabsTrigger>
          <TabsTrigger value="tempmail" className="gap-1 text-xs md:text-sm">
            <Mail className="w-3 h-3 md:w-4 md:h-4" /> TempMail
          </TabsTrigger>
          <TabsTrigger value="phones" className="gap-1 text-xs md:text-sm">
            <Phone className="w-3 h-3 md:w-4 md:h-4" /> Telefones
          </TabsTrigger>
          <TabsTrigger value="generator" className="gap-1 text-xs md:text-sm">
            <Sparkles className="w-3 h-3 md:w-4 md:h-4" /> Gerador
          </TabsTrigger>
          <TabsTrigger value="translator" className="gap-1 text-xs md:text-sm">
            <Languages className="w-3 h-3 md:w-4 md:h-4" /> Tradutor
          </TabsTrigger>
          <TabsTrigger value="ai" className="gap-1 text-xs md:text-sm">
            <Wand2 className="w-3 h-3 md:w-4 md:h-4" /> BADARO IA
          </TabsTrigger>
        </TabsList>

        {/* FORMATTER TAB */}
        <TabsContent value="formatter" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Hash className="w-5 h-5 text-primary" />
                Ferramentas de Formatação
              </CardTitle>
              <CardDescription>
                Formate, limpe e organize dados de contatos em massa
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Dados de Entrada</Label>
                  <Textarea
                    placeholder="Cole seus dados aqui (um por linha)..."
                    value={inputData}
                    onChange={(e) => setInputData(e.target.value)}
                    className="min-h-[200px] font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {inputData.split("\n").filter((l) => l.trim()).length} linhas
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Resultado</Label>
                    <Button variant="ghost" size="sm" onClick={() => copyToClipboard(outputData)}>
                      <Copy className="w-4 h-4 mr-1" /> Copiar
                    </Button>
                  </div>
                  <Textarea
                    value={outputData}
                    readOnly
                    className="min-h-[200px] font-mono text-sm bg-muted/50"
                  />
                  <p className="text-xs text-muted-foreground">
                    {outputData.split("\n").filter((l) => l.trim()).length} linhas
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
                <Button variant="outline" size="sm" onClick={formatPhones}>
                  <Phone className="w-4 h-4 mr-1" /> Formatar Tel.
                </Button>
                <Button variant="outline" size="sm" onClick={formatEmails}>
                  <Mail className="w-4 h-4 mr-1" /> Formatar Email
                </Button>
                <Button variant="outline" size="sm" onClick={removeDuplicates}>
                  <Trash2 className="w-4 h-4 mr-1" /> Rem. Duplicatas
                </Button>
                <Button variant="outline" size="sm" onClick={sortAlphabetically}>
                  <SortAsc className="w-4 h-4 mr-1" /> Ordenar A-Z
                </Button>
                <Button variant="outline" size="sm" onClick={shuffleData}>
                  <Shuffle className="w-4 h-4 mr-1" /> Embaralhar
                </Button>
                <Button variant="outline" size="sm" onClick={extractPhones}>
                  <Phone className="w-4 h-4 mr-1" /> Extrair Tel.
                </Button>
                <Button variant="outline" size="sm" onClick={extractEmails}>
                  <Mail className="w-4 h-4 mr-1" /> Extrair Email
                </Button>
                <Button variant="outline" size="sm" onClick={cleanData}>
                  <RefreshCw className="w-4 h-4 mr-1" /> Limpar
                </Button>
                <Button variant="outline" size="sm" onClick={toUpperCase}>
                  MAIÚSCULAS
                </Button>
                <Button variant="outline" size="sm" onClick={toLowerCase}>
                  minúsculas
                </Button>
                <Button variant="outline" size="sm" onClick={toTitleCase}>
                  Primeira Maiúscula
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* EMAIL VALIDATOR TAB */}
        <TabsContent value="validator" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-green-500" />
                Validador de Emails em Massa
              </CardTitle>
              <CardDescription>
                Valide emails verificando formato, domínio e registros MX
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Emails para Validar (um por linha)</Label>
                  <Textarea
                    placeholder="email1@exemplo.com&#10;email2@exemplo.com&#10;email3@exemplo.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="min-h-[200px] font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {emailInput.split("\n").filter((l) => l.trim()).length} emails
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Resultado da Validação</Label>
                  <ScrollArea className="h-[200px] border rounded-md p-2 bg-muted/50">
                    {emailValidationResults.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        Os resultados aparecerão aqui
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {emailValidationResults.slice(0, 100).map((result, i) => (
                          <div
                            key={i}
                            className={`flex items-center gap-2 text-xs p-1 rounded ${
                            result.isValid
                                ? "bg-green-500/10 text-green-600"
                                : "bg-red-500/10 text-red-600"
                            }`}
                          >
                            {result.isValid ? (
                              <CheckCircle className="w-3 h-3 flex-shrink-0" />
                            ) : (
                              <XCircle className="w-3 h-3 flex-shrink-0" />
                            )}
                            <span className="font-mono truncate flex-1">{result.email}</span>
                            {result.score !== undefined && (
                              <Badge variant={result.score >= 70 ? "default" : result.score >= 40 ? "secondary" : "destructive"} className="text-[10px] px-1">
                                {result.score}%
                              </Badge>
                            )}
                            <span className="text-muted-foreground text-[10px]">{result.reason}</span>
                          </div>
                        ))}
                        {emailValidationResults.length > 100 && (
                          <p className="text-xs text-muted-foreground text-center py-2">
                            Mostrando 100 de {emailValidationResults.length} resultados
                          </p>
                        )}
                      </div>
                    )}
                  </ScrollArea>
                </div>
              </div>

              {validatingEmails && (
                <div className="space-y-2">
                  <Progress value={validationProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground text-center">
                    Validando emails... {validationProgress}%
                  </p>
                </div>
              )}

              {emailValidationSummary && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <Card className="bg-muted/50">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold">{emailValidationSummary.total}</p>
                        <p className="text-xs text-muted-foreground">Total</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-green-500/10 border-green-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-green-600">{emailValidationSummary.valid}</p>
                        <p className="text-xs text-muted-foreground">Válidos</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-red-500/10 border-red-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-red-600">{emailValidationSummary.invalid}</p>
                        <p className="text-xs text-muted-foreground">Inválidos</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-yellow-500/10 border-yellow-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-yellow-600">{emailValidationSummary.disposable}</p>
                        <p className="text-xs text-muted-foreground">Descartáveis</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-blue-500/10 border-blue-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-blue-600">{emailValidationSummary.averageScore || 0}%</p>
                        <p className="text-xs text-muted-foreground">Score Médio</p>
                      </CardContent>
                    </Card>
                  </div>
                  
                  <div className="grid grid-cols-3 md:grid-cols-6 gap-2 text-center">
                    <div className="p-2 bg-muted/30 rounded">
                      <p className="text-sm font-medium">{emailValidationSummary.formatErrors}</p>
                      <p className="text-[10px] text-muted-foreground">Formato</p>
                    </div>
                    <div className="p-2 bg-muted/30 rounded">
                      <p className="text-sm font-medium">{emailValidationSummary.domainErrors}</p>
                      <p className="text-[10px] text-muted-foreground">Domínio</p>
                    </div>
                    <div className="p-2 bg-muted/30 rounded">
                      <p className="text-sm font-medium">{emailValidationSummary.mxErrors}</p>
                      <p className="text-[10px] text-muted-foreground">MX</p>
                    </div>
                    <div className="p-2 bg-muted/30 rounded">
                      <p className="text-sm font-medium">{emailValidationSummary.smtpErrors || 0}</p>
                      <p className="text-[10px] text-muted-foreground">SMTP</p>
                    </div>
                    <div className="p-2 bg-muted/30 rounded">
                      <p className="text-sm font-medium">{emailValidationSummary.catchAll || 0}</p>
                      <p className="text-[10px] text-muted-foreground">Catch-All</p>
                    </div>
                    <div className="p-2 bg-muted/30 rounded">
                      <p className="text-sm font-medium">{emailValidationSummary.disposable}</p>
                      <p className="text-[10px] text-muted-foreground">Temporário</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={handleEmailValidation}
                  disabled={validatingEmails || !emailInput.trim()}
                  className="bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600"
                >
                  {validatingEmails ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 mr-2" />
                  )}
                  Validar Emails
                </Button>

                {emailValidationResults.length > 0 && (
                  <>
                    <Button variant="outline" onClick={exportValidEmails}>
                      <Download className="w-4 h-4 mr-1" />
                      Exportar Válidos ({emailValidationSummary?.valid || 0})
                    </Button>
                    <Button variant="outline" onClick={exportInvalidEmails}>
                      <Download className="w-4 h-4 mr-1" />
                      Exportar Inválidos ({emailValidationSummary?.invalid || 0})
                    </Button>
                  </>
                )}
              </div>

              <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-yellow-500" />
                  Verificações Realizadas
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>✓ Formato do email (sintaxe válida)</li>
                  <li>✓ Domínio válido (estrutura correta)</li>
                  <li>✓ Registros MX (servidor de email configurado)</li>
                  <li>✓ <strong>Verificação SMTP</strong> (servidor acessível)</li>
                  <li>✓ Detecção de emails descartáveis/temporários</li>
                  <li>✓ Detecção de domínios catch-all</li>
                  <li>✓ Score de qualidade (0-100%)</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TEMP EMAIL TAB */}
        <TabsContent value="tempmail" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-orange-500" />
                Email Temporário - Guerrilla Mail
              </CardTitle>
              <CardDescription>
                Crie emails descartáveis para cadastros e testes (API real do Guerrilla Mail)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div className="p-4 bg-muted/50 rounded-lg">
                    <Label className="text-sm mb-2 block">Seu Email Temporário</Label>
                    {tempEmail ? (
                      <div className="flex items-center gap-2">
                        <Input value={tempEmail} readOnly className="font-mono text-sm" />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            navigator.clipboard.writeText(tempEmail);
                            toast({ title: "Copiado!" });
                          }}
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-sm">Nenhum email gerado</p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={generateTempEmail}
                      disabled={loadingTempEmail}
                      className="flex-1"
                    >
                      {loadingTempEmail ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4 mr-2" />
                      )}
                      {tempEmail ? "Novo Email" : "Gerar Email"}
                    </Button>
                    {tempEmail && (
                      <Button
                        variant="destructive"
                        size="icon"
                        onClick={deleteTempEmailSession}
                        title="Encerrar sessão"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>

                  <div className="p-4 bg-muted/30 rounded-lg space-y-2">
                    <h4 className="font-medium text-sm flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-yellow-500" />
                      Domínios Disponíveis
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      {["sharklasers.com", "guerrillamail.com", "guerrillamail.net", "grr.la", "guerrillamail.org"].map((d) => (
                        <Badge key={d} variant="outline" className="text-xs">
                          {d}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      O domínio é atribuído automaticamente pelo Guerrilla Mail.
                    </p>
                  </div>

                  {tempEmailSidToken && (
                    <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span className="text-sm font-medium text-green-600">Sessão Ativa</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Emails recebidos aparecerão em tempo real
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label>Mensagens Recebidas ({tempEmailMessages.length})</Label>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={checkTempEmailMessages}
                      disabled={checkingMessages || !tempEmail}
                    >
                      {checkingMessages ? (
                        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3 mr-1" />
                      )}
                      Atualizar
                    </Button>
                  </div>

                  <ScrollArea className="h-[200px] rounded-lg border">
                    <div className="p-4 space-y-2">
                      {tempEmailMessages.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Mail className="w-12 h-12 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">Nenhuma mensagem ainda</p>
                          <p className="text-xs">Use o email acima para receber mensagens</p>
                        </div>
                      ) : (
                        tempEmailMessages.map((msg) => (
                          <div 
                            key={msg.id} 
                            className={`p-3 rounded-lg space-y-1 cursor-pointer transition-colors ${
                              selectedEmailId === msg.id 
                                ? 'bg-primary/20 border border-primary/30' 
                                : 'bg-muted/50 hover:bg-muted/70'
                            }`}
                            onClick={() => fetchEmailContent(msg.id)}
                          >
                            <div className="flex items-center justify-between">
                              <p className="font-medium text-sm truncate flex-1">{msg.subject}</p>
                              <span className="text-xs text-muted-foreground ml-2">
                                {new Date(msg.date).toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">De: {msg.from}</p>
                            {msg.excerpt && (
                              <p className="text-xs mt-1 line-clamp-1 text-muted-foreground">{msg.excerpt}</p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>

                  {/* Email content viewer */}
                  {selectedEmailId && (
                    <div className="p-4 border rounded-lg bg-background/50">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium text-sm">Conteúdo do Email</h4>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedEmailId(null);
                            setEmailContent(null);
                          }}
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      </div>
                      {loadingEmailContent ? (
                        <div className="flex items-center justify-center py-8">
                          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                        </div>
                      ) : emailContent ? (
                        <div className="space-y-2">
                          <div className="text-xs text-muted-foreground">
                            <strong>De:</strong> {emailContent.from}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <strong>Assunto:</strong> {emailContent.subject}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <strong>Data:</strong> {new Date(emailContent.date).toLocaleString("pt-BR")}
                          </div>
                          <ScrollArea className="h-[150px] mt-3 p-3 bg-muted/30 rounded">
                            <div 
                              className="text-sm prose prose-sm dark:prose-invert max-w-none"
                              dangerouslySetInnerHTML={{ __html: emailContent.body || '' }}
                            />
                          </ScrollArea>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full mt-2"
                            onClick={() => {
                              navigator.clipboard.writeText(emailContent.body?.replace(/<[^>]*>/g, '') || '');
                              toast({ title: "Conteúdo copiado!" });
                            }}
                          >
                            <Copy className="w-3 h-3 mr-1" />
                            Copiar Texto
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                <h4 className="font-medium flex items-center gap-2 text-yellow-600">
                  <AlertTriangle className="w-4 h-4" />
                  Importante
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1 mt-2">
                  <li>• Emails temporários são públicos - não use para informações sensíveis</li>
                  <li>• As mensagens expiram após aproximadamente 1 hora</li>
                  <li>• Use apenas para testes e cadastros temporários</li>
                  <li>• Integração real com API do Guerrilla Mail</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PHONE VALIDATOR TAB */}
        <TabsContent value="phones" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Phone className="w-5 h-5 text-blue-500" />
                Validador de Telefones Internacional
              </CardTitle>
              <CardDescription>
                Valide números de telefone de qualquer país com detecção de operadora e tipo de linha
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Telefones para Validar (um por linha)</Label>
                  <Textarea
                    placeholder="+5511999999999&#10;+1 202 555 0123&#10;+44 7911 123456&#10;+49 151 12345678"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="min-h-[200px] font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">
                    {phoneInput.split("\n").filter((l) => l.trim()).length} números • Suporta 100+ países
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Resultado da Validação</Label>
                  <ScrollArea className="h-[200px] border rounded-md p-2 bg-muted/50">
                    {phoneValidationResults.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        Os resultados aparecerão aqui
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {phoneValidationResults.slice(0, 100).map((result, i) => (
                          <div
                            key={i}
                            className={`flex items-center gap-2 text-xs p-1 rounded ${
                              result.isValid
                                ? "bg-green-500/10 text-green-600"
                                : "bg-red-500/10 text-red-600"
                            }`}
                          >
                            {result.isValid ? (
                              <CheckCircle className="w-3 h-3 flex-shrink-0" />
                            ) : (
                              <XCircle className="w-3 h-3 flex-shrink-0" />
                            )}
                            <span className="font-mono truncate">{result.formatted || result.phone}</span>
                            <Badge variant="outline" className="text-[9px] px-1">
                              {result.countryName || 'N/A'}
                            </Badge>
                            <Badge variant={result.lineType === 'mobile' ? 'default' : 'secondary'} className="text-[9px] px-1">
                              {result.lineType === 'mobile' ? 'Móvel' : result.lineType === 'landline' ? 'Fixo' : result.lineType}
                            </Badge>
                            {result.carrier !== 'Desconhecida' && (
                              <span className="text-muted-foreground">{result.carrier}</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </div>
              </div>

              {validatingPhones && (
                <div className="space-y-2">
                  <Progress value={phoneValidationProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground text-center">
                    Validando telefones... {phoneValidationProgress}%
                  </p>
                </div>
              )}

              {phoneValidationSummary && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <Card className="bg-muted/50">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold">{phoneValidationSummary.total}</p>
                        <p className="text-xs text-muted-foreground">Total</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-green-500/10 border-green-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-green-600">{phoneValidationSummary.valid}</p>
                        <p className="text-xs text-muted-foreground">Válidos</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-red-500/10 border-red-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-red-600">{phoneValidationSummary.invalid}</p>
                        <p className="text-xs text-muted-foreground">Inválidos</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-blue-500/10 border-blue-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-blue-600">{phoneValidationSummary.mobile}</p>
                        <p className="text-xs text-muted-foreground">Móvel</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-purple-500/10 border-purple-500/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-2xl font-bold text-purple-600">{phoneValidationSummary.averageScore}%</p>
                        <p className="text-xs text-muted-foreground">Score</p>
                      </CardContent>
                    </Card>
                  </div>
                  
                  {phoneValidationSummary.byCountry && Object.keys(phoneValidationSummary.byCountry).length > 0 && (
                    <div className="p-3 bg-muted/30 rounded-lg">
                      <p className="text-xs font-medium mb-2">Distribuição por País:</p>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(phoneValidationSummary.byCountry).slice(0, 10).map(([country, count]) => (
                          <Badge key={country} variant="outline" className="text-xs">
                            {country}: {String(count)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={handlePhoneValidation}
                  disabled={validatingPhones || !phoneInput.trim()}
                  className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600"
                >
                  {validatingPhones ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Phone className="w-4 h-4 mr-2" />
                  )}
                  Validar Telefones
                </Button>

                {phoneValidationResults.length > 0 && (
                  <>
                    <Button variant="outline" onClick={exportValidPhones}>
                      <Download className="w-4 h-4 mr-1" />
                      Exportar Válidos ({phoneValidationSummary?.valid || 0})
                    </Button>
                    <Button variant="outline" onClick={exportInvalidPhones}>
                      <Download className="w-4 h-4 mr-1" />
                      Exportar Inválidos ({phoneValidationSummary?.invalid || 0})
                    </Button>
                  </>
                )}
              </div>

              <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                <h4 className="font-medium flex items-center gap-2">
                  <Globe className="w-4 h-4 text-blue-500" />
                  Verificações Realizadas
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>✓ Formato internacional (E.164)</li>
                  <li>✓ Código de país (100+ países suportados)</li>
                  <li>✓ Tipo de linha (móvel, fixo, VoIP, premium)</li>
                  <li>✓ Detecção de operadora/carrier</li>
                  <li>✓ Validação de tamanho por país</li>
                  <li>✓ Score de qualidade (0-100%)</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* FAKE GENERATOR TAB */}
        <TabsContent value="generator" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-yellow-500" />
                Gerador de Dados Fake
              </CardTitle>
              <CardDescription>
                Gere dados fictícios realistas de qualquer país do mundo
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>País</Label>
                  <Select value={fakeCountry} onValueChange={setFakeCountry}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Quantidade</Label>
                  <Input
                    type="number"
                    value={fakeQuantity}
                    onChange={(e) => setFakeQuantity(Math.min(10000, Math.max(1, parseInt(e.target.value) || 1)))}
                    min={1}
                    max={10000}
                  />
                </div>

                <div className="flex items-end">
                  <Button
                    className="w-full"
                    onClick={generateFakeData}
                    disabled={generatingFake}
                  >
                    {generatingFake ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4 mr-2" />
                    )}
                    Gerar Dados
                  </Button>
                </div>
              </div>

              {fakeGeneratedData.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary">
                      {fakeGeneratedData.length} registros gerados
                    </Badge>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => exportFakeData("csv")}>
                        <Download className="w-4 h-4 mr-1" /> CSV
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => exportFakeData("json")}>
                        <Download className="w-4 h-4 mr-1" /> JSON
                      </Button>
                    </div>
                  </div>

                  <ScrollArea className="h-[300px] rounded-lg border">
                    <div className="p-4 space-y-2">
                      {fakeGeneratedData.slice(0, 50).map((item, i) => (
                        <div
                          key={i}
                          className="glass p-3 rounded-lg text-sm grid grid-cols-2 md:grid-cols-4 gap-2"
                        >
                          <div className="flex items-center gap-2">
                            <User className="w-3 h-3 text-muted-foreground" />
                            <span className="truncate">{item.fullName}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Mail className="w-3 h-3 text-muted-foreground" />
                            <span className="truncate font-mono text-xs">{item.email}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone className="w-3 h-3 text-muted-foreground" />
                            <span className="font-mono text-xs">{item.phone}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Globe className="w-3 h-3 text-muted-foreground" />
                            <span>{item.username}</span>
                          </div>
                        </div>
                      ))}
                      {fakeGeneratedData.length > 50 && (
                        <p className="text-center text-muted-foreground text-sm py-2">
                          ... e mais {fakeGeneratedData.length - 50} registros (exporte para ver todos)
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TRANSLATOR TAB */}
        <TabsContent value="translator" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Languages className="w-5 h-5 text-blue-500" />
                Tradutor com IA
              </CardTitle>
              <CardDescription>
                Traduza textos para qualquer idioma com inteligência artificial
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4 items-center">
                <Select value={translateTo} onValueChange={setTranslateTo}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Traduzir para" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pt">Português</SelectItem>
                    <SelectItem value="en">Inglês</SelectItem>
                    <SelectItem value="es">Espanhol</SelectItem>
                    <SelectItem value="fr">Francês</SelectItem>
                    <SelectItem value="de">Alemão</SelectItem>
                    <SelectItem value="it">Italiano</SelectItem>
                    <SelectItem value="zh">Chinês</SelectItem>
                    <SelectItem value="ja">Japonês</SelectItem>
                    <SelectItem value="ko">Coreano</SelectItem>
                    <SelectItem value="ru">Russo</SelectItem>
                    <SelectItem value="ar">Árabe</SelectItem>
                  </SelectContent>
                </Select>

                <Button onClick={handleTranslate} disabled={translating || !translateInput.trim()}>
                  {translating ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Languages className="w-4 h-4 mr-2" />
                  )}
                  Traduzir
                </Button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Texto Original</Label>
                  <Textarea
                    placeholder="Digite ou cole o texto para traduzir..."
                    value={translateInput}
                    onChange={(e) => setTranslateInput(e.target.value)}
                    className="min-h-[200px]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Tradução</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(translateOutput)}
                      disabled={!translateOutput}
                    >
                      <Copy className="w-4 h-4 mr-1" /> Copiar
                    </Button>
                  </div>
                  <Textarea
                    value={translateOutput}
                    readOnly
                    placeholder="A tradução aparecerá aqui..."
                    className="min-h-[200px] bg-muted/50"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* AI TAB */}
        <TabsContent value="ai" className="space-y-4 mt-4">
          <Card className="glass">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-purple-500" />
                BADARO IA - Assistente de Texto
              </CardTitle>
              <CardDescription>
                Use inteligência artificial para melhorar, resumir, expandir e transformar textos
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Select value={aiAction} onValueChange={setAiAction}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="enhance">✨ Melhorar Texto</SelectItem>
                    <SelectItem value="summarize">📝 Resumir</SelectItem>
                    <SelectItem value="expand">📖 Expandir</SelectItem>
                    <SelectItem value="rewrite">🔄 Reescrever</SelectItem>
                    <SelectItem value="formal">👔 Formalizar</SelectItem>
                    <SelectItem value="casual">😊 Casualizar</SelectItem>
                    <SelectItem value="hashtags"># Gerar Hashtags</SelectItem>
                    <SelectItem value="emojis">😀 Adicionar Emojis</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  onClick={handleAIAction}
                  disabled={aiProcessing || !aiInput.trim()}
                  className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
                >
                  {aiProcessing ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4 mr-2" />
                  )}
                  Processar
                </Button>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Texto Original</Label>
                  <Textarea
                    placeholder="Digite ou cole seu texto aqui..."
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    className="min-h-[200px]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Resultado</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(aiOutput)}
                      disabled={!aiOutput}
                    >
                      <Copy className="w-4 h-4 mr-1" /> Copiar
                    </Button>
                  </div>
                  <Textarea
                    value={aiOutput}
                    readOnly
                    placeholder="O resultado aparecerá aqui..."
                    className="min-h-[200px] bg-muted/50"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
