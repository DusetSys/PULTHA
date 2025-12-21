import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { usePuppeteerKeepAlive } from "@/hooks/usePuppeteerKeepAlive";
import { AuthProvider } from "@/contexts/AuthContext";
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
import SocialAccountsPage from "./pages/SocialAccountsPage";
import UnifiedAccountsPage from "./pages/UnifiedAccountsPage";
import WhatsAppSettingsPage from "./pages/WhatsAppSettingsPage";
import NumberValidationPage from "./pages/NumberValidationPage";
import WhatsAppPage from "./pages/WhatsAppPage";
import WhatsAppConnectionPage from "./pages/WhatsAppConnectionPage";
import FacebookPage from "./pages/FacebookPage";
import InstagramPage from "./pages/InstagramPage";
import TelegramAccountsPage from "./pages/TelegramAccountsPage";
import TwitterAccountsPage from "./pages/TwitterAccountsPage";
import YouTubeAccountsPage from "./pages/YouTubeAccountsPage";
import TikTokPage from "./pages/TikTokPage";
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
import AdminUsersPage from "./pages/AdminUsersPage";
import BadaroAISettingsPage from "./pages/BadaroAISettingsPage";
import VirtualNumbersPage from "./pages/VirtualNumbersPage";
import UserPreferencesPage from "./pages/UserPreferencesPage";
import InstallPage from "./pages/InstallPage";
import SocialNetworksPage from "./pages/SocialNetworksPage";
import ScrapingToolsPage from "./pages/ScrapingToolsPage";
import MarketingToolsPage from "./pages/MarketingToolsPage";
import ServicesPage from "./pages/ServicesPage";
import BulkSenderPage from "./pages/BulkSenderPage";
import AuthPage from "./pages/AuthPage";
import CreditsPage from "./pages/CreditsPage";
import PlansPage from "./pages/PlansPage";
import MyReferralsPage from "./pages/MyReferralsPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function AppRoutes() {
  // Keep-alive automático para o servidor Puppeteer (ping a cada 5 min)
  usePuppeteerKeepAlive(true);

  return (
    <Routes>
      {/* Auth & Install */}
      <Route path="/" element={<Navigate to="/auth" replace />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/install" element={<InstallPage />} />
      
      {/* Dashboard */}
      <Route path="/dashboard" element={<Dashboard />} />
      
      {/* Módulo: Redes Sociais */}
      <Route path="/social-networks" element={<SocialNetworksPage />} />
      <Route path="/accounts" element={<UnifiedAccountsPage />} />
      {/* compat: rota antiga */}
      <Route path="/unified-accounts" element={<Navigate to="/accounts" replace />} />
      <Route path="/accounts/whatsapp" element={<SocialAccountsPage />} />
      <Route path="/accounts/settings" element={<WhatsAppSettingsPage />} />
      <Route path="/whatsapp" element={<WhatsAppPage />} />
      <Route path="/whatsapp/connect" element={<WhatsAppConnectionPage />} />
      <Route path="/social-accounts-config" element={<SocialAccountsConfigPage />} />
      
      {/* Plataformas individuais */}
      <Route path="/platform/facebook" element={<FacebookPage />} />
      <Route path="/platform/instagram" element={<InstagramPage />} />
      <Route path="/platform/telegram" element={<TelegramAccountsPage />} />
      <Route path="/platform/twitter" element={<TwitterAccountsPage />} />
      <Route path="/platform/youtube" element={<YouTubeAccountsPage />} />
      <Route path="/platform/tiktok" element={<TikTokPage />} />
      <Route path="/platform/discord" element={<DiscordAccountsPage />} />
      <Route path="/platform/messenger" element={<MessengerAccountsPage />} />
      <Route path="/platform/threads" element={<ThreadsAccountsPage />} />
      <Route path="/platform/viber" element={<ViberAccountsPage />} />
      <Route path="/platform/capcut" element={<CapCutAccountsPage />} />
      <Route path="/platform/pinterest" element={<PinterestAccountsPage />} />
      <Route path="/platform/snapchat" element={<SnapchatAccountsPage />} />
      <Route path="/platform/wechat" element={<WeChatAccountsPage />} />
      <Route path="/platform/reddit" element={<RedditAccountsPage />} />
      <Route path="/platform/twitch" element={<TwitchAccountsPage />} />
      <Route path="/platform/spotify" element={<SpotifyAccountsPage />} />
      <Route path="/platform/linkedin" element={<LinkedInAccountsPage />} />
      <Route path="/platform/tumblr" element={<TumblrAccountsPage />} />
      <Route path="/platform/quora" element={<QuoraAccountsPage />} />
      
      {/* Módulo: Raspagens */}
      <Route path="/scraping-tools" element={<ScrapingToolsPage />} />
      <Route path="/scraping" element={<ScrapingPage />} />
      <Route path="/scraping-central" element={<UnifiedScrapingPage />} />
      <Route path="/web-scraping" element={<WebScrapingPage />} />
      <Route path="/cloud-scraping" element={<CloudAccountsScrapingPage />} />
      <Route path="/keyword-monitor" element={<KeywordMonitorPage />} />
      <Route path="/scraping-analytics" element={<ScrapingAnalyticsPage />} />
      <Route path="/contacts" element={<ContactsPage />} />
      <Route path="/lists" element={<ListsPage />} />
      
      {/* Módulo: Marketing */}
      <Route path="/marketing-tools" element={<MarketingToolsPage />} />
      <Route path="/campaigns" element={<CampaignsPage />} />
      <Route path="/bulk-sender/:campaignId" element={<BulkSenderPage />} />
      <Route path="/leads" element={<LeadsPage />} />
      <Route path="/optin/:slug" element={<OptInFormPage />} />
      <Route path="/retries" element={<RetriesPage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/formatting" element={<FormattingPage />} />
      
      {/* Módulo: Serviços */}
      <Route path="/services" element={<ServicesPage />} />
      <Route path="/virtual-numbers" element={<VirtualNumbersPage />} />
      <Route path="/validation" element={<NumberValidationPage />} />
      <Route path="/credits" element={<CreditsPage />} />
      <Route path="/plans" element={<PlansPage />} />
      <Route path="/my-referrals" element={<MyReferralsPage />} />
      <Route path="/proxy-manager" element={<ProxyManagerPage />} />
      <Route path="/badaro-ai-settings" element={<BadaroAISettingsPage />} />
      
      {/* Configurações */}
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/user-preferences" element={<UserPreferencesPage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/notification-settings" element={<NotificationSettingsPage />} />
      
      {/* Admin */}
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/admin/users" element={<AdminUsersPage />} />
      <Route path="/admin/data-retention" element={<AdminDataRetentionPage />} />
      <Route path="/automation-monitor" element={<AutomationMonitorPage />} />
      
      {/* 404 */}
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
