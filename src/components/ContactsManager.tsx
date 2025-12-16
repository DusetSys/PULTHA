import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Upload,
  Search,
  Trash2,
  Edit,
  MessageCircle,
  Send,
  Instagram,
  Facebook,
  Twitter,
  Youtube,
  Music2,
  Users,
  FileSpreadsheet,
  Download,
  AlertCircle,
  FileText,
  FileType,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Filter,
  X,
  Tag,
  FolderPlus,
  Calendar,
  ListFilter,
  Globe,
  Zap,
  Copy,
  Phone,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { validatePhoneNumber, validateTelegramContact } from "@/lib/phoneValidation";
import ContactsCleaner from "./ContactsCleaner";

interface Contact {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  username: string | null;
  platform: string;
  source: string | null;
  tags: string[];
  status: string;
  created_at: string;
}

interface ContactList {
  id: string;
  name: string;
  platform: string;
}

const PLATFORMS = [
  { id: "whatsapp", name: "WhatsApp", icon: MessageCircle, color: "text-whatsapp" },
  { id: "telegram", name: "Telegram", icon: Send, color: "text-telegram" },
  { id: "instagram", name: "Instagram", icon: Instagram, color: "text-instagram-pink" },
  { id: "facebook", name: "Facebook", icon: Facebook, color: "text-facebook" },
  { id: "twitter", name: "X (Twitter)", icon: Twitter, color: "text-foreground" },
  { id: "youtube", name: "YouTube", icon: Youtube, color: "text-youtube" },
  { id: "tiktok", name: "TikTok", icon: Music2, color: "text-tiktok" },
];

const STATUSES = [
  { id: "all", name: "Todos" },
  { id: "active", name: "Ativo" },
  { id: "blocked", name: "Bloqueado" },
  { id: "cancelled", name: "Cancelado" },
];

const SOURCES = [
  { id: "all", name: "Todas", icon: null },
  { id: "manual", name: "Manual", icon: null },
  { id: "csv_import", name: "Importação CSV", icon: null },
  { id: "scraping", name: "Scraping", icon: Globe },
  { id: "auto-extracted", name: "Auto-extraído", icon: Zap },
  { id: "opt_in", name: "Opt-in", icon: null },
  { id: "sync", name: "Sincronização", icon: null },
];

const PAGE_SIZES = [25, 50, 100, 250, 500];

export default function ContactsManager() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactLists, setContactLists] = useState<ContactList[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  
  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isTagDialogOpen, setIsTagDialogOpen] = useState(false);
  const [isListDialogOpen, setIsListDialogOpen] = useState(false);
  const [bulkTag, setBulkTag] = useState("");
  const [selectedListId, setSelectedListId] = useState<string>("");
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    username: "",
    platform: "whatsapp",
    tags: "",
  });
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchContacts();
      fetchLists();
    }
  }, [user]);

  const fetchContacts = async () => {
    try {
      let allContacts: Contact[] = [];
      let from = 0;
      const batchSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from("contacts")
          .select("*")
          .order("created_at", { ascending: false })
          .range(from, from + batchSize - 1);

        if (error) throw error;
        
        if (data && data.length > 0) {
          allContacts = [...allContacts, ...data];
          from += batchSize;
          hasMore = data.length === batchSize;
        } else {
          hasMore = false;
        }
      }

      setContacts(allContacts);
    } catch (error) {
      console.error("Error fetching contacts:", error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar os contatos",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchLists = async () => {
    try {
      const { data, error } = await supabase
        .from("contact_lists")
        .select("id, name, platform")
        .order("name");
      
      if (error) throw error;
      setContactLists(data || []);
    } catch (error) {
      console.error("Error fetching lists:", error);
    }
  };

  // Advanced filtering
  const filteredContacts = useMemo(() => {
    return contacts.filter((contact) => {
      // Search filter
      const matchesSearch =
        searchQuery === "" ||
        contact.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        contact.phone?.includes(searchQuery) ||
        contact.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        contact.username?.toLowerCase().includes(searchQuery.toLowerCase());

      // Platform filter
      const matchesPlatform = platformFilter === "all" || contact.platform === platformFilter;

      // Status filter
      const matchesStatus = statusFilter === "all" || contact.status === statusFilter;

      // Source filter
      const matchesSource = sourceFilter === "all" || contact.source === sourceFilter;

      // Tag filter
      const matchesTag = tagFilter === "" || contact.tags?.some(t => 
        t.toLowerCase().includes(tagFilter.toLowerCase())
      );

      // Date filter
      let matchesDate = true;
      if (dateFilter !== "all") {
        const contactDate = new Date(contact.created_at);
        const now = new Date();
        switch (dateFilter) {
          case "today":
            matchesDate = contactDate.toDateString() === now.toDateString();
            break;
          case "week":
            const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
            matchesDate = contactDate >= weekAgo;
            break;
          case "month":
            const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
            matchesDate = contactDate >= monthAgo;
            break;
          case "year":
            const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
            matchesDate = contactDate >= yearAgo;
            break;
        }
      }

      return matchesSearch && matchesPlatform && matchesStatus && matchesSource && matchesTag && matchesDate;
    });
  }, [contacts, searchQuery, platformFilter, statusFilter, sourceFilter, tagFilter, dateFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredContacts.length / pageSize);
  const paginatedContacts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredContacts.slice(start, start + pageSize);
  }, [filteredContacts, currentPage, pageSize]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, platformFilter, statusFilter, sourceFilter, tagFilter, dateFilter, pageSize]);

  // Selection handlers
  const isAllSelected = paginatedContacts.length > 0 && paginatedContacts.every(c => selectedIds.has(c.id));
  const isSomeSelected = paginatedContacts.some(c => selectedIds.has(c.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      const newSelected = new Set(selectedIds);
      paginatedContacts.forEach(c => newSelected.delete(c.id));
      setSelectedIds(newSelected);
    } else {
      const newSelected = new Set(selectedIds);
      paginatedContacts.forEach(c => newSelected.add(c.id));
      setSelectedIds(newSelected);
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  // Bulk actions
  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    
    try {
      const ids = Array.from(selectedIds);
      const batchSize = 50;
      
      for (let i = 0; i < ids.length; i += batchSize) {
        const batch = ids.slice(i, i + batchSize);
        const { error } = await supabase
          .from("contacts")
          .delete()
          .in("id", batch);
        if (error) throw error;
      }
      
      toast({ title: "Sucesso", description: `${ids.length} contatos removidos!` });
      clearSelection();
      fetchContacts();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível remover os contatos",
        variant: "destructive",
      });
    }
  };

  const handleBulkAddTags = async () => {
    if (selectedIds.size === 0 || !bulkTag.trim()) return;
    
    try {
      const ids = Array.from(selectedIds);
      const newTags = bulkTag.split(",").map(t => t.trim()).filter(Boolean);
      
      for (const id of ids) {
        const contact = contacts.find(c => c.id === id);
        if (contact) {
          const updatedTags = [...new Set([...(contact.tags || []), ...newTags])];
          await supabase
            .from("contacts")
            .update({ tags: updatedTags })
            .eq("id", id);
        }
      }
      
      toast({ title: "Sucesso", description: `Tags adicionadas a ${ids.length} contatos!` });
      setIsTagDialogOpen(false);
      setBulkTag("");
      clearSelection();
      fetchContacts();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível adicionar as tags",
        variant: "destructive",
      });
    }
  };

  const handleBulkAddToList = async () => {
    if (selectedIds.size === 0 || !selectedListId) return;
    
    try {
      const ids = Array.from(selectedIds);
      const members = ids.map(id => ({
        list_id: selectedListId,
        contact_id: id,
      }));
      
      const { error } = await supabase
        .from("contact_list_members")
        .upsert(members, { onConflict: "list_id,contact_id", ignoreDuplicates: true });
      
      if (error) throw error;
      
      toast({ title: "Sucesso", description: `${ids.length} contatos adicionados à lista!` });
      setIsListDialogOpen(false);
      setSelectedListId("");
      clearSelection();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível adicionar à lista",
        variant: "destructive",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    let validatedPhone = formData.phone;
    if (formData.platform === "whatsapp" && formData.phone) {
      const phoneResult = validatePhoneNumber(formData.phone);
      if (!phoneResult.valid) {
        setPhoneError(phoneResult.error || "Telefone inválido");
        return;
      }
      validatedPhone = phoneResult.cleaned;
    }

    let validatedUsername = formData.username;
    if (formData.platform === "telegram" && formData.username) {
      const usernameResult = validateTelegramContact(formData.username);
      if (!usernameResult.valid) {
        setUsernameError(usernameResult.error || "Username inválido");
        return;
      }
      validatedUsername = usernameResult.cleaned;
    }

    try {
      const contactData = {
        user_id: user.id,
        name: formData.name || null,
        phone: validatedPhone || null,
        email: formData.email || null,
        username: validatedUsername || null,
        platform: formData.platform,
        source: editingContact ? "edited" : "manual",
        tags: formData.tags ? formData.tags.split(",").map((t) => t.trim()) : [],
      };

      if (editingContact) {
        const { error } = await supabase
          .from("contacts")
          .update(contactData)
          .eq("id", editingContact.id);

        if (error) throw error;
        toast({ title: "Sucesso", description: "Contato atualizado!" });
      } else {
        const { error } = await supabase.from("contacts").insert(contactData);

        if (error) throw error;
        toast({ title: "Sucesso", description: "Contato adicionado!" });
      }

      setFormData({ name: "", phone: "", email: "", username: "", platform: "whatsapp", tags: "" });
      setPhoneError(null);
      setUsernameError(null);
      setEditingContact(null);
      setIsAddDialogOpen(false);
      fetchContacts();
    } catch (error) {
      console.error("Error saving contact:", error);
      toast({
        title: "Erro",
        description: "Não foi possível salvar o contato",
        variant: "destructive",
      });
    }
  };

  const handleEdit = (contact: Contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name || "",
      phone: contact.phone || "",
      email: contact.email || "",
      username: contact.username || "",
      platform: contact.platform,
      tags: contact.tags?.join(", ") || "",
    });
    setIsAddDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("contacts").delete().eq("id", id);
      if (error) throw error;
      toast({ title: "Sucesso", description: "Contato removido!" });
      fetchContacts();
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível remover o contato",
        variant: "destructive",
      });
    }
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    try {
      const text = await file.text();
      const lines = text.split("\n");
      const headers = lines[0].toLowerCase().split(",").map((h) => h.trim());

      const nameIndex = headers.findIndex((h) => h.includes("nome") || h.includes("name"));
      const phoneIndex = headers.findIndex((h) => h.includes("telefone") || h.includes("phone") || h.includes("whatsapp"));
      const emailIndex = headers.findIndex((h) => h.includes("email"));
      const usernameIndex = headers.findIndex((h) => h.includes("usuario") || h.includes("username") || h.includes("@"));

      const contactsToInsert = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map((v) => v.trim().replace(/"/g, ""));
        if (values.length < 2) continue;

        contactsToInsert.push({
          user_id: user.id,
          name: nameIndex >= 0 ? values[nameIndex] || null : null,
          phone: phoneIndex >= 0 ? values[phoneIndex] || null : null,
          email: emailIndex >= 0 ? values[emailIndex] || null : null,
          username: usernameIndex >= 0 ? values[usernameIndex] || null : null,
          platform: "whatsapp",
          source: "csv_import",
          tags: [],
        });
      }

      if (contactsToInsert.length > 0) {
        const { error } = await supabase.from("contacts").insert(contactsToInsert);
        if (error) throw error;

        toast({
          title: "Importação concluída!",
          description: `${contactsToInsert.length} contatos importados`,
        });
        fetchContacts();
      }

      setIsImportDialogOpen(false);
    } catch (error) {
      console.error("Error importing CSV:", error);
      toast({
        title: "Erro na importação",
        description: "Verifique o formato do arquivo CSV",
        variant: "destructive",
      });
    }
  };

  // Export functions
  const exportToCSV = () => {
    const headers = ["Nome", "Telefone", "Email", "Username", "Plataforma", "Tags", "Status"];
    const rows = filteredContacts.map((c) => [
      c.name || "",
      c.phone || "",
      c.email || "",
      c.username || "",
      c.platform,
      c.tags?.join(";") || "",
      c.status,
    ]);

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contatos_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    toast({ title: "Exportado!", description: `${filteredContacts.length} contatos exportados em CSV` });
  };

  const exportToTXT = () => {
    const lines = filteredContacts.map((c, i) => 
      `${i + 1}. ${c.name || "Sem nome"} | ${c.phone || ""} | ${c.email || ""} | ${c.username || ""} | ${c.platform}`
    );
    const txt = lines.join("\n");
    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contatos_${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    toast({ title: "Exportado!", description: `${filteredContacts.length} contatos exportados em TXT` });
  };

  // Export only phone numbers - simple format (one per line)
  const exportPhonesOnly = () => {
    const phones = filteredContacts
      .filter(c => c.phone)
      .map(c => c.phone);
    const txt = phones.join("\n");
    const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `telefones_${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    toast({ title: "Exportado!", description: `${phones.length} telefones exportados (um por linha)` });
  };

  const copyPhonesToClipboard = () => {
    const phones = filteredContacts
      .filter(c => c.phone)
      .map(c => c.phone)
      .join("\n");
    navigator.clipboard.writeText(phones);
    toast({ title: "Copiado!", description: `${filteredContacts.filter(c => c.phone).length} telefones copiados` });
  };

  const exportToVCard = () => {
    const vcards = filteredContacts.map((c) => {
      const vcard = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${c.name || "Sem nome"}`,
        `N:${c.name || "Sem nome"};;;;`,
        c.phone ? `TEL;TYPE=CELL:${c.phone}` : "",
        c.email ? `EMAIL:${c.email}` : "",
        c.username ? `NOTE:Username: ${c.username}` : "",
        "END:VCARD"
      ].filter(Boolean).join("\r\n");
      return vcard;
    });
    
    const blob = new Blob([vcards.join("\r\n\r\n")], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `contatos_${new Date().toISOString().split("T")[0]}.vcf`;
    a.click();
    toast({ title: "Exportado!", description: `${filteredContacts.length} contatos exportados em vCard` });
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Lista de Contatos", 14, 22);
    doc.setFontSize(10);
    doc.text(`Total: ${filteredContacts.length} contatos`, 14, 30);
    doc.text(`Exportado em: ${new Date().toLocaleString("pt-BR")}`, 14, 36);

    autoTable(doc, {
      startY: 42,
      head: [["#", "Nome", "Telefone", "Email", "Username", "Plataforma"]],
      body: filteredContacts.map((c, i) => [
        i + 1,
        c.name || "-",
        c.phone || "-",
        c.email || "-",
        c.username || "-",
        c.platform
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [16, 185, 129] }
    });

    doc.save(`contatos_${new Date().toISOString().split("T")[0]}.pdf`);
    toast({ title: "Exportado!", description: `${filteredContacts.length} contatos exportados em PDF` });
  };

  const exportToExcel = () => {
    const data = filteredContacts.map((c, i) => ({
      "#": i + 1,
      "Nome": c.name || "",
      "Telefone": c.phone || "",
      "Email": c.email || "",
      "Username": c.username || "",
      "Plataforma": c.platform,
      "Tags": c.tags?.join(", ") || "",
      "Status": c.status
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Contatos");
    XLSX.writeFile(wb, `contatos_${new Date().toISOString().split("T")[0]}.xlsx`);
    toast({ title: "Exportado!", description: `${filteredContacts.length} contatos exportados em Excel` });
  };

  const getPlatformIcon = (platformId: string) => {
    const platform = PLATFORMS.find((p) => p.id === platformId);
    if (!platform) return null;
    const Icon = platform.icon;
    return <Icon className={`w-4 h-4 ${platform.color}`} />;
  };

  const clearFilters = () => {
    setSearchQuery("");
    setPlatformFilter("all");
    setStatusFilter("all");
    setSourceFilter("all");
    setDateFilter("all");
    setTagFilter("");
  };

  const hasActiveFilters = platformFilter !== "all" || statusFilter !== "all" || 
    sourceFilter !== "all" || dateFilter !== "all" || tagFilter !== "";

  const stats = {
    total: contacts.length,
    whatsapp: contacts.filter((c) => c.platform === "whatsapp").length,
    telegram: contacts.filter((c) => c.platform === "telegram").length,
    instagram: contacts.filter((c) => c.platform === "instagram").length,
  };

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="glass p-4 rounded-xl text-center">
          <Users className="w-6 h-6 mx-auto mb-2 text-primary" />
          <p className="text-2xl font-display font-bold text-foreground">{stats.total.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">Total</p>
        </div>
        <div className="glass p-4 rounded-xl text-center">
          <MessageCircle className="w-6 h-6 mx-auto mb-2 text-whatsapp" />
          <p className="text-2xl font-display font-bold text-whatsapp">{stats.whatsapp.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">WhatsApp</p>
        </div>
        <div className="glass p-4 rounded-xl text-center">
          <Send className="w-6 h-6 mx-auto mb-2 text-telegram" />
          <p className="text-2xl font-display font-bold text-telegram">{stats.telegram.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">Telegram</p>
        </div>
        <div className="glass p-4 rounded-xl text-center">
          <Instagram className="w-6 h-6 mx-auto mb-2 text-instagram-pink" />
          <p className="text-2xl font-display font-bold text-instagram-pink">{stats.instagram.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">Instagram</p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="flex gap-2 flex-1 flex-wrap">
            <div className="relative flex-1 max-w-md min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar contatos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            {/* Quick Filter Buttons */}
            <Button
              variant={sourceFilter === "scraping" ? "default" : "outline"}
              size="sm"
              onClick={() => setSourceFilter(sourceFilter === "scraping" ? "all" : "scraping")}
              className="gap-1.5"
            >
              <Globe className="w-4 h-4" />
              Scraping
              {contacts.filter(c => c.source === "scraping").length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5">
                  {contacts.filter(c => c.source === "scraping").length}
                </Badge>
              )}
            </Button>
            
            {/* Advanced Filters Popover */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <ListFilter className="w-4 h-4" />
                  Filtros
                  {hasActiveFilters && (
                    <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center">
                      !
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80" align="start">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium">Filtros Avançados</h4>
                    {hasActiveFilters && (
                      <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2">
                        <X className="w-4 h-4 mr-1" />
                        Limpar
                      </Button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="text-sm font-medium mb-1 block">Plataforma</label>
                      <Select value={platformFilter} onValueChange={setPlatformFilter}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Todas</SelectItem>
                          {PLATFORMS.map((p) => (
                            <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">Status</label>
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">Origem</label>
                      <Select value={sourceFilter} onValueChange={setSourceFilter}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SOURCES.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">Data de Criação</label>
                      <Select value={dateFilter} onValueChange={setDateFilter}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">Qualquer data</SelectItem>
                          <SelectItem value="today">Hoje</SelectItem>
                          <SelectItem value="week">Última semana</SelectItem>
                          <SelectItem value="month">Último mês</SelectItem>
                          <SelectItem value="year">Último ano</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium mb-1 block">Tag</label>
                      <Input
                        placeholder="Filtrar por tag..."
                        value={tagFilter}
                        onChange={(e) => setTagFilter(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex gap-2 flex-wrap">
            <ContactsCleaner contacts={contacts} onCleaningComplete={fetchContacts} />
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Download className="w-4 h-4" />
                  Exportar ({filteredContacts.length.toLocaleString()})
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={exportPhonesOnly} className="gap-2">
                  <Phone className="w-4 h-4 text-whatsapp" />
                  Só Telefones (.txt) - Um por linha
                </DropdownMenuItem>
                <DropdownMenuItem onClick={copyPhonesToClipboard} className="gap-2">
                  <Copy className="w-4 h-4 text-primary" />
                  Copiar Telefones
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={exportToCSV} className="gap-2">
                  <FileSpreadsheet className="w-4 h-4" />
                  CSV (.csv)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={exportToExcel} className="gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-green-500" />
                  Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={exportToVCard} className="gap-2">
                  <Users className="w-4 h-4 text-blue-500" />
                  vCard (.vcf)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={exportToTXT} className="gap-2">
                  <FileText className="w-4 h-4" />
                  Texto Completo (.txt)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={exportToPDF} className="gap-2">
                  <FileType className="w-4 h-4 text-red-500" />
                  PDF (.pdf)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="secondary">
                  <Upload className="w-4 h-4 mr-2" />
                  Importar
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Importar Contatos</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Faça upload de um arquivo CSV com colunas: Nome, Telefone, Email, Username
                  </p>
                  <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
                    <FileSpreadsheet className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                    <label className="cursor-pointer">
                      <span className="text-primary hover:underline">Selecionar arquivo CSV</span>
                      <input
                        type="file"
                        accept=".csv"
                        onChange={handleCSVImport}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog
              open={isAddDialogOpen}
              onOpenChange={(open) => {
                setIsAddDialogOpen(open);
                if (!open) {
                  setEditingContact(null);
                  setFormData({ name: "", phone: "", email: "", username: "", platform: "whatsapp", tags: "" });
                  setPhoneError(null);
                  setUsernameError(null);
                }
              }}
            >
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Novo
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingContact ? "Editar Contato" : "Novo Contato"}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Plataforma</label>
                    <Select value={formData.platform} onValueChange={(v) => setFormData({ ...formData, platform: v })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PLATFORMS.map((p) => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Nome</label>
                    <Input
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Nome do contato"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Telefone</label>
                    <Input
                      value={formData.phone}
                      onChange={(e) => {
                        setFormData({ ...formData, phone: e.target.value });
                        setPhoneError(null);
                      }}
                      placeholder="+55 11 99999-9999"
                      className={phoneError ? "border-destructive" : ""}
                    />
                    {phoneError && (
                      <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {phoneError}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Email</label>
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="email@exemplo.com"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Username</label>
                    <Input
                      value={formData.username}
                      onChange={(e) => {
                        setFormData({ ...formData, username: e.target.value });
                        setUsernameError(null);
                      }}
                      placeholder="@usuario"
                      className={usernameError ? "border-destructive" : ""}
                    />
                    {usernameError && (
                      <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {usernameError}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Tags (separadas por vírgula)</label>
                    <Input
                      value={formData.tags}
                      onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                      placeholder="cliente, vip, prospecção"
                    />
                  </div>
                  <Button type="submit" className="w-full">
                    {editingContact ? "Salvar Alterações" : "Adicionar Contato"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-4 p-3 bg-primary/10 border border-primary/20 rounded-lg">
            <span className="text-sm font-medium">
              {selectedIds.size.toLocaleString()} contatos selecionados
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setIsTagDialogOpen(true)}>
                <Tag className="w-4 h-4 mr-2" />
                Adicionar Tags
              </Button>
              <Button size="sm" variant="outline" onClick={() => setIsListDialogOpen(true)}>
                <FolderPlus className="w-4 h-4 mr-2" />
                Adicionar à Lista
              </Button>
              <Button size="sm" variant="destructive" onClick={handleBulkDelete}>
                <Trash2 className="w-4 h-4 mr-2" />
                Excluir
              </Button>
              <Button size="sm" variant="ghost" onClick={clearSelection}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Contacts table */}
      <div className="glass rounded-xl overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-border">
              <TableHead className="w-12">
                <Checkbox
                  checked={isAllSelected}
                  onCheckedChange={toggleSelectAll}
                  aria-label="Selecionar todos"
                />
              </TableHead>
              <TableHead>Plataforma</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Contato</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : paginatedContacts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  Nenhum contato encontrado
                </TableCell>
              </TableRow>
            ) : (
              paginatedContacts.map((contact) => (
                <TableRow key={contact.id} className={`border-border ${selectedIds.has(contact.id) ? "bg-primary/5" : ""}`}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(contact.id)}
                      onCheckedChange={() => toggleSelect(contact.id)}
                      aria-label="Selecionar contato"
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {getPlatformIcon(contact.platform)}
                      <span className="text-sm capitalize">{contact.platform}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{contact.name || "-"}</TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {contact.phone && <div>{contact.phone}</div>}
                      {contact.email && <div className="text-muted-foreground">{contact.email}</div>}
                      {contact.username && <div className="text-primary">{contact.username}</div>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {contact.tags?.slice(0, 3).map((tag, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 text-xs bg-muted rounded-full text-muted-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        contact.status === "active"
                          ? "bg-primary/20 text-primary"
                          : contact.status === "blocked"
                          ? "bg-destructive/20 text-destructive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {contact.status === "active" ? "Ativo" : contact.status === "blocked" ? "Bloqueado" : "Cancelado"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(contact)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(contact.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination */}
        {filteredContacts.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>
                Mostrando {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, filteredContacts.length)} de {filteredContacts.length.toLocaleString()}
              </span>
              <Select value={pageSize.toString()} onValueChange={(v) => setPageSize(parseInt(v))}>
                <SelectTrigger className="w-20 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((size) => (
                    <SelectItem key={size} value={size.toString()}>{size}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span>por página</span>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setCurrentPage(1)}
                disabled={currentPage === 1}
              >
                <ChevronsLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="px-3 text-sm">
                Página {currentPage} de {totalPages || 1}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8"
                onClick={() => setCurrentPage(totalPages)}
                disabled={currentPage === totalPages}
              >
                <ChevronsRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Tag Dialog */}
      <Dialog open={isTagDialogOpen} onOpenChange={setIsTagDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Tags</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Adicionar tags a {selectedIds.size} contatos selecionados
            </p>
            <Input
              placeholder="Tags separadas por vírgula (ex: vip, cliente)"
              value={bulkTag}
              onChange={(e) => setBulkTag(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTagDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleBulkAddTags}>
              Adicionar Tags
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk List Dialog */}
      <Dialog open={isListDialogOpen} onOpenChange={setIsListDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar à Lista</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Adicionar {selectedIds.size} contatos a uma lista
            </p>
            <Select value={selectedListId} onValueChange={setSelectedListId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione uma lista" />
              </SelectTrigger>
              <SelectContent>
                {contactLists.map((list) => (
                  <SelectItem key={list.id} value={list.id}>
                    {list.name} ({list.platform})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsListDialogOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleBulkAddToList} disabled={!selectedListId}>
              Adicionar à Lista
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}