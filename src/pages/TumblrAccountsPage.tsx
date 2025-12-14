import DashboardLayout from "@/components/DashboardLayout";
import MultiAccountManager from "@/components/MultiAccountManager";
import { BookOpen } from "lucide-react";

export default function TumblrAccountsPage() {
  return (
    <DashboardLayout title="Contas Tumblr">
      <MultiAccountManager 
        platform="tumblr" 
        platformName="Tumblr" 
        platformColor="bg-blue-900" 
        platformIcon={<BookOpen className="w-6 h-6" />} 
      />
    </DashboardLayout>
  );
}
