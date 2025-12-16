import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import ContactsPage from "./pages/ContactsPage";
import CampaignsPage from "./pages/CampaignsPage";
import ListsPage from "./pages/ListsPage";
import AdminPage from "./pages/AdminPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import SettingsPage from "./pages/SettingsPage";
import ScrapingPage from "./pages/ScrapingPage";
import WebScrapingPage from "./pages/WebScrapingPage";
import KeywordMonitorPage from "./pages/KeywordMonitorPage";
import NotificationsPage from "./pages/NotificationsPage";
import NotificationSettingsPage from "./pages/NotificationSettingsPage";
import ScrapingAnalyticsPage from "./pages/ScrapingAnalyticsPage";
import LeadsPage from "./pages/LeadsPage";
import OptInFormPage from "./pages/OptInFormPage";
import RetriesPage from "./pages/RetriesPage";
import PlansPage from "./pages/PlansPage";
import AdminPlansPage from "./pages/AdminPlansPage";
import AdminFinancePage from "./pages/AdminFinancePage";
import SocialAccountsPage from "./pages/SocialAccountsPage";
import UnifiedAccountsPage from "./pages/UnifiedAccountsPage";
import WhatsAppSettingsPage from "./pages/WhatsAppSettingsPage";
import NumberValidationPage from "./pages/NumberValidationPage";
import UserCreditsPage from "./pages/UserCreditsPage";
import AdminPricingPage from "./pages/AdminPricingPage";
import AdminPaymentMethodsPage from "./pages/AdminPaymentMethodsPage";
import RechargeCreditsPage from "./pages/RechargeCreditsPage";
import FacebookAccountsPage from "./pages/FacebookAccountsPage";
import InstagramAccountsPage from "./pages/InstagramAccountsPage";
import TelegramAccountsPage from "./pages/TelegramAccountsPage";
import TwitterAccountsPage from "./pages/TwitterAccountsPage";
import YouTubeAccountsPage from "./pages/YouTubeAccountsPage";
import TikTokAccountsPage from "./pages/TikTokAccountsPage";
import DiscordAccountsPage from "./pages/DiscordAccountsPage";
import MessengerAccountsPage from "./pages/MessengerAccountsPage";
import ThreadsAccountsPage from "./pages/ThreadsAccountsPage";
import ViberAccountsPage from "./pages/ViberAccountsPage";
import CapCutAccountsPage from "./pages/CapCutAccountsPage";
import PinterestAccountsPage from "./pages/PinterestAccountsPage";
import SnapchatAccountsPage from "./pages/SnapchatAccountsPage";
import WeChatAccountsPage from "./pages/WeChatAccountsPage";
import RedditAccountsPage from "./pages/RedditAccountsPage";
import TwitchAccountsPage from "./pages/TwitchAccountsPage";
import SpotifyAccountsPage from "./pages/SpotifyAccountsPage";
import LinkedInAccountsPage from "./pages/LinkedInAccountsPage";
import TumblrAccountsPage from "./pages/TumblrAccountsPage";
import QuoraAccountsPage from "./pages/QuoraAccountsPage";
import ProxyManagerPage from "./pages/ProxyManagerPage";
import AutomationMonitorPage from "./pages/AutomationMonitorPage";
import UnifiedScrapingPage from "./pages/UnifiedScrapingPage";
import SocialAccountsConfigPage from "./pages/SocialAccountsConfigPage";
import CloudAccountsScrapingPage from "./pages/CloudAccountsScrapingPage";
import FormattingPage from "./pages/FormattingPage";
import AdminDataRetentionPage from "./pages/AdminDataRetentionPage";
import AdminUserApprovalsPage from "./pages/AdminUserApprovalsPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import MyReferralsPage from "./pages/MyReferralsPage";
import PendingApprovalPage from "./pages/PendingApprovalPage";
import BadaroAISettingsPage from "./pages/BadaroAISettingsPage";
import VirtualNumbersPage from "./pages/VirtualNumbersPage";
import UserPreferencesPage from "./pages/UserPreferencesPage";
import InstallPage from "./pages/InstallPage";
import SocialNetworksPage from "./pages/SocialNetworksPage";
import ScrapingToolsPage from "./pages/ScrapingToolsPage";
import MarketingToolsPage from "./pages/MarketingToolsPage";
import ServicesPage from "./pages/ServicesPage";
import BulkSenderPage from "./pages/BulkSenderPage";

import AdminBrowserPricingPage from "./pages/AdminBrowserPricingPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isApproved, isAdmin } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // Approval check disabled: all authenticated users can acessar o sistema normalmente
  // Mantemos apenas a verificação de autenticação aqui.

  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Index />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/install" element={<InstallPage />} />
      <Route path="/pending" element={<PendingApprovalPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/contacts"
        element={
          <ProtectedRoute>
            <ContactsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/campaigns"
        element={
          <ProtectedRoute>
            <CampaignsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lists"
        element={
          <ProtectedRoute>
            <ListsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <AdminRoute>
            <SettingsPage />
          </AdminRoute>
        }
      />
      <Route
        path="/scraping"
        element={
          <ProtectedRoute>
            <ScrapingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/web-scraping"
        element={
          <ProtectedRoute>
            <WebScrapingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/keyword-monitor"
        element={
          <ProtectedRoute>
            <KeywordMonitorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <NotificationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/notifications/settings"
        element={
          <ProtectedRoute>
            <NotificationSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scraping/analytics"
        element={
          <ProtectedRoute>
            <ScrapingAnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/leads"
        element={
          <ProtectedRoute>
            <LeadsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/retries"
        element={
          <ProtectedRoute>
            <RetriesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/plans"
        element={
          <ProtectedRoute>
            <PlansPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/plans"
        element={
          <AdminRoute>
            <AdminPlansPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/finance"
        element={
          <AdminRoute>
            <AdminFinancePage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/pricing"
        element={
          <AdminRoute>
            <AdminPricingPage />
          </AdminRoute>
        }
      />
      <Route
        path="/admin/payments"
        element={
          <AdminRoute>
            <AdminPaymentMethodsPage />
          </AdminRoute>
        }
      />
      <Route
        path="/accounts"
        element={
          <ProtectedRoute>
            <UnifiedAccountsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/accounts/whatsapp"
        element={
          <ProtectedRoute>
            <SocialAccountsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/accounts/settings"
        element={
          <ProtectedRoute>
            <WhatsAppSettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/validation"
        element={
          <ProtectedRoute>
            <NumberValidationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/credits"
        element={
          <ProtectedRoute>
            <UserCreditsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/recharge"
        element={
          <ProtectedRoute>
            <RechargeCreditsPage />
          </ProtectedRoute>
        }
      />
      <Route path="/optin/:slug" element={<OptInFormPage />} />
      <Route path="/platform/facebook" element={<ProtectedRoute><FacebookAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/instagram" element={<ProtectedRoute><InstagramAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/telegram" element={<ProtectedRoute><TelegramAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/twitter" element={<ProtectedRoute><TwitterAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/youtube" element={<ProtectedRoute><YouTubeAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/tiktok" element={<ProtectedRoute><TikTokAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/discord" element={<ProtectedRoute><DiscordAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/messenger" element={<ProtectedRoute><MessengerAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/threads" element={<ProtectedRoute><ThreadsAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/viber" element={<ProtectedRoute><ViberAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/capcut" element={<ProtectedRoute><CapCutAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/pinterest" element={<ProtectedRoute><PinterestAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/snapchat" element={<ProtectedRoute><SnapchatAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/wechat" element={<ProtectedRoute><WeChatAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/reddit" element={<ProtectedRoute><RedditAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/twitch" element={<ProtectedRoute><TwitchAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/spotify" element={<ProtectedRoute><SpotifyAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/linkedin" element={<ProtectedRoute><LinkedInAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/tumblr" element={<ProtectedRoute><TumblrAccountsPage /></ProtectedRoute>} />
      <Route path="/platform/quora" element={<ProtectedRoute><QuoraAccountsPage /></ProtectedRoute>} />
      <Route path="/proxies" element={<AdminRoute><ProxyManagerPage /></AdminRoute>} />
      <Route path="/monitor" element={<ProtectedRoute><AutomationMonitorPage /></ProtectedRoute>} />
      <Route path="/scraping-central" element={<ProtectedRoute><UnifiedScrapingPage /></ProtectedRoute>} />
      <Route path="/accounts-config" element={<ProtectedRoute><SocialAccountsConfigPage /></ProtectedRoute>} />
      <Route path="/cloud-scraping" element={<ProtectedRoute><CloudAccountsScrapingPage /></ProtectedRoute>} />
      <Route path="/formatting" element={<ProtectedRoute><FormattingPage /></ProtectedRoute>} />
      <Route path="/admin/data-retention" element={<AdminRoute><AdminDataRetentionPage /></AdminRoute>} />
      <Route path="/admin/user-approvals" element={<AdminRoute><AdminUserApprovalsPage /></AdminRoute>} />
      <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
      <Route path="/my-referrals" element={<ProtectedRoute><MyReferralsPage /></ProtectedRoute>} />
      <Route path="/badaro-settings" element={<ProtectedRoute><BadaroAISettingsPage /></ProtectedRoute>} />
      <Route path="/virtual-numbers" element={<ProtectedRoute><VirtualNumbersPage /></ProtectedRoute>} />
      <Route path="/user-preferences" element={<ProtectedRoute><UserPreferencesPage /></ProtectedRoute>} />
      
      {/* New simplified navigation pages */}
      <Route path="/social-networks" element={<ProtectedRoute><SocialNetworksPage /></ProtectedRoute>} />
      <Route path="/scraping-tools" element={<ProtectedRoute><ScrapingToolsPage /></ProtectedRoute>} />
      <Route path="/marketing-tools" element={<ProtectedRoute><MarketingToolsPage /></ProtectedRoute>} />
      <Route path="/services" element={<ProtectedRoute><ServicesPage /></ProtectedRoute>} />
      <Route path="/bulk-sender/:campaignId" element={<ProtectedRoute><BulkSenderPage /></ProtectedRoute>} />
      
      <Route path="/admin/browser-pricing" element={<AdminRoute><AdminBrowserPricingPage /></AdminRoute>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <AppRoutes />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
