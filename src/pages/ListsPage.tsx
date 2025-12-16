import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Plus,
  Trash2,
  Users,
  MessageCircle,
  Send,
  FolderOpen,
  UserPlus,
  UserMinus,
} from "lucide-react";

interface ContactList {
  id: string;
  name: string;
  description: string | null;
  platform: string;
  contact_count: number;
  created_at: string;
}

interface Contact {
  id: string;
  name: string | null;
  username: string | null;
  phone: string | null;
  platform: string;
}

interface ListMember {
  contact_id: string;
}

export default function ListsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [lists, setLists] = useState<ContactList[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedList, setSelectedList] = useState<ContactList | null>(null);
  const [listMembers, setListMembers] = useState<string[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);

  // Form states
  const [listName, setListName] = useState("");
  const [listDescription, setListDescription] = useState("");
  const [listPlatform, setListPlatform] = useState<string>("whatsapp");

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [listsRes, contactsRes] = await Promise.all([
        supabase.from("contact_lists").select("*").order("created_at", { ascending: false }),
        supabase.from("contacts").select("id, name, username, phone, platform"),
      ]);

      if (listsRes.data) setLists(listsRes.data);
      if (contactsRes.data) setContacts(contactsRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

  const createList = async () => {
    if (!listName) {
      toast({ title: "Erro", description: "Digite um nome para a lista", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("contact_lists").insert({
      user_id: user?.id,
      name: listName,
      description: listDescription || null,
      platform: listPlatform,
    });

    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Lista criada!" });
      setIsDialogOpen(false);
      setListName("");
      setListDescription("");
      fetchData();
    }
  };

  const deleteList = async (id: string) => {
    const { error } = await supabase.from("contact_lists").delete().eq("id", id);
    if (error) {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Sucesso", description: "Lista excluída" });
      setSelectedList(null);
      fetchData();
    }
  };

  const openListDetails = async (list: ContactList) => {
    setSelectedList(list);
    setMembersLoading(true);

    const { data } = await supabase
      .from("contact_list_members")
      .select("contact_id")
      .eq("list_id", list.id);

    if (data) {
      setListMembers(data.map((m: ListMember) => m.contact_id));
    }
    setMembersLoading(false);
  };

  const MAX_CONTACTS_PER_LIST = 200;

  const toggleContactInList = async (contactId: string) => {
    if (!selectedList) return;

    const isInList = listMembers.includes(contactId);

    if (isInList) {
      const { error } = await supabase
        .from("contact_list_members")
        .delete()
        .eq("list_id", selectedList.id)
        .eq("contact_id", contactId);

      if (!error) {
        setListMembers((prev) => prev.filter((id) => id !== contactId));
        toast({ title: "Removido", description: "Contato removido da lista" });
        fetchData();
      }
    } else {
      // Check limit before adding
      if (listMembers.length >= MAX_CONTACTS_PER_LIST) {
        toast({ 
          title: "Limite atingido", 
          description: `Máximo de ${MAX_CONTACTS_PER_LIST} contatos por lista`,
          variant: "destructive"
        });
        return;
      }

      const { error } = await supabase.from("contact_list_members").insert({
        list_id: selectedList.id,
        contact_id: contactId,
      });

      if (!error) {
        setListMembers((prev) => [...prev, contactId]);
        toast({ title: "Adicionado", description: "Contato adicionado à lista" });
        fetchData();
      }
    }
  };

  const filteredContacts = selectedList
    ? contacts.filter((c) => c.platform === selectedList.platform)
    : [];

  return (
    <DashboardLayout title="Listas de Contatos" description="Organize seus contatos em listas para campanhas">
      <div className="space-y-6">
        {/* Actions */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="whatsapp">
              <Plus className="w-4 h-4 mr-2" /> Nova Lista
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Criar Lista</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Nome da Lista *</label>
                <Input
                  placeholder="Ex: Leads Quentes"
                  value={listName}
                  onChange={(e) => setListName(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Plataforma *</label>
                <Select value={listPlatform} onValueChange={setListPlatform}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="whatsapp">
                      <span className="flex items-center gap-2">
                        <MessageCircle className="w-4 h-4 text-whatsapp" /> WhatsApp
                      </span>
                    </SelectItem>
                    <SelectItem value="telegram">
                      <span className="flex items-center gap-2">
                        <Send className="w-4 h-4 text-telegram" /> Telegram
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Descrição</label>
                <Textarea
                  placeholder="Descrição opcional..."
                  value={listDescription}
                  onChange={(e) => setListDescription(e.target.value)}
                />
              </div>
              <Button onClick={createList} className="w-full" variant="whatsapp">
                Criar Lista
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Lists grid */}
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Carregando...</div>
        ) : lists.length === 0 ? (
          <div className="glass p-8 rounded-xl text-center">
            <FolderOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhuma lista criada</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {lists.map((list) => (
              <div
                key={list.id}
                className={`glass p-4 rounded-xl cursor-pointer transition-all hover:scale-[1.02] ${
                  selectedList?.id === list.id ? "border-primary shadow-neon" : ""
                }`}
                onClick={() => openListDetails(list)}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {list.platform === "whatsapp" ? (
                      <MessageCircle className="w-5 h-5 text-whatsapp" />
                    ) : (
                      <Send className="w-5 h-5 text-telegram" />
                    )}
                    <h3 className="font-display font-bold">{list.name}</h3>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteList(list.id);
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                {list.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{list.description}</p>
                )}
                <div className="flex items-center gap-2 text-sm">
                  <Users className="w-4 h-4 text-muted-foreground" />
                  <span>{list.contact_count} contatos</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* List members */}
        {selectedList && (
          <div className="glass p-6 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                {selectedList.platform === "whatsapp" ? (
                  <MessageCircle className="w-5 h-5 text-whatsapp" />
                ) : (
                  <Send className="w-5 h-5 text-telegram" />
                )}
                {selectedList.name}
              </h2>
              <div className="flex items-center gap-2">
                <span className={`text-sm ${listMembers.length >= MAX_CONTACTS_PER_LIST ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                  {listMembers.length}/{MAX_CONTACTS_PER_LIST} contatos
                </span>
                {listMembers.length >= MAX_CONTACTS_PER_LIST && (
                  <span className="text-xs text-destructive">(limite atingido)</span>
                )}
              </div>
            </div>

            {membersLoading ? (
              <div className="text-center py-4">Carregando contatos...</div>
            ) : filteredContacts.length === 0 ? (
              <div className="text-center py-4 text-muted-foreground">
                <Users className="w-8 h-8 mx-auto mb-2" />
                <p>Nenhum contato de {selectedList.platform} disponível</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filteredContacts.map((contact) => {
                  const isInList = listMembers.includes(contact.id);
                  return (
                    <div
                      key={contact.id}
                      className={`flex items-center gap-3 p-3 rounded-lg transition-colors cursor-pointer ${
                        isInList ? "bg-primary/10" : "hover:bg-muted"
                      }`}
                      onClick={() => toggleContactInList(contact.id)}
                    >
                      <Checkbox checked={isInList} />
                      <div className="flex-1">
                        <p className="font-medium">{contact.name || contact.username || "Sem nome"}</p>
                        <p className="text-sm text-muted-foreground">{contact.phone || contact.username}</p>
                      </div>
                      {isInList ? (
                        <UserMinus className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <UserPlus className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
