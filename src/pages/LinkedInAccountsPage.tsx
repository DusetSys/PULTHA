import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { Linkedin } from "lucide-react";

export default function LinkedInAccountsPage() {
  return (
    <DashboardLayout title="Contas LinkedIn">
      <MultiAccountManager 
        platform="linkedin" 
        platformName="LinkedIn" 
        platformColor="bg-blue-600" 
        platformIcon={<Linkedin className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
