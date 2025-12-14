import { useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export function usePushNotifications() {
  const { user } = useAuth();
  const { toast } = useToast();

  const requestPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      console.log("Browser does not support notifications");
      return false;
    }

    if (Notification.permission === "granted") {
      return true;
    }

    if (Notification.permission !== "denied") {
      const permission = await Notification.requestPermission();
      return permission === "granted";
    }

    return false;
  }, []);

  const showNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (Notification.permission === "granted") {
      const notification = new Notification(title, {
        icon: "/pwa-192x192.png",
        badge: "/pwa-192x192.png",
        ...options,
      });

      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    requestPermission();

    // Listen for new notifications
    const notificationChannel = supabase
      .channel("push-notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const notification = payload.new as {
            title: string;
            message: string;
            type: string;
          };
          
          showNotification(notification.title, {
            body: notification.message || "",
            tag: `notification-${Date.now()}`,
          });

          toast({
            title: notification.title,
            description: notification.message,
          });
        }
      )
      .subscribe();

    // Listen for new keyword mentions
    const mentionChannel = supabase
      .channel("push-mentions")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "keyword_mentions",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const mention = payload.new as {
            title: string;
            snippet: string;
            platform: string;
          };
          
          showNotification(`Nova menção em ${mention.platform}`, {
            body: mention.title || mention.snippet || "",
            tag: `mention-${Date.now()}`,
          });

          toast({
            title: `Nova menção em ${mention.platform}`,
            description: mention.title || mention.snippet,
          });
        }
      )
      .subscribe();

    // Listen for campaign status changes
    const campaignChannel = supabase
      .channel("push-campaigns")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "campaigns",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const campaign = payload.new as {
            name: string;
            status: string;
            sent_count: number;
            failed_count: number;
          };
          const oldCampaign = payload.old as { status: string };
          
          // Only notify on status changes
          if (campaign.status !== oldCampaign.status) {
            let message = "";
            if (campaign.status === "completed") {
              message = `Enviados: ${campaign.sent_count || 0}, Falhas: ${campaign.failed_count || 0}`;
            } else if (campaign.status === "failed") {
              message = "A campanha falhou. Verifique os logs.";
            } else if (campaign.status === "running") {
              message = "Campanha iniciada!";
            }

            showNotification(`Campanha: ${campaign.name}`, {
              body: message,
              tag: `campaign-${Date.now()}`,
            });

            toast({
              title: `Campanha: ${campaign.name}`,
              description: message,
            });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notificationChannel);
      supabase.removeChannel(mentionChannel);
      supabase.removeChannel(campaignChannel);
    };
  }, [user, requestPermission, showNotification, toast]);

  return { requestPermission, showNotification };
}
