import { AccountStatus } from "@/hooks/useAccountStatus";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, AlertTriangle, XCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface AccountStatusCardProps {
  account: AccountStatus;
  compact?: boolean;
}

const statusConfig = {
  online: {
    icon: CheckCircle,
    color: "text-green-500",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/30",
    label: "Online",
  },
  warning: {
    icon: AlertTriangle,
    color: "text-yellow-500",
    bgColor: "bg-yellow-500/10",
    borderColor: "border-yellow-500/30",
    label: "Atenção",
  },
  offline: {
    icon: XCircle,
    color: "text-red-500",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/30",
    label: "Offline",
  },
  pending: {
    icon: Clock,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/30",
    label: "Pendente",
  },
};

export function AccountStatusCard({ account, compact = false }: AccountStatusCardProps) {
  const config = statusConfig[account.status];
  const Icon = config.icon;

  if (compact) {
    return (
      <div className={cn("flex items-center gap-2 px-3 py-2 rounded-lg border", config.bgColor, config.borderColor)}>
        <Icon className={cn("w-4 h-4", config.color)} />
        <span className="text-sm font-medium truncate">{account.account_name}</span>
        <Badge variant="outline" className={cn("ml-auto text-[10px]", config.color, config.borderColor)}>
          {config.label}
        </Badge>
      </div>
    );
  }

  return (
    <div className={cn("p-4 rounded-xl border", config.bgColor, config.borderColor)}>
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-3">
          <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", config.bgColor)}>
            <Icon className={cn("w-5 h-5", config.color)} />
          </div>
          <div>
            <p className="font-semibold">{account.account_name}</p>
            <p className="text-xs text-muted-foreground capitalize">{account.platform}</p>
          </div>
        </div>
        <Badge variant="outline" className={cn(config.color, config.borderColor)}>
          {config.label}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">{account.statusMessage}</p>
    </div>
  );
}

export function AccountStatusIndicator({ status }: { status: AccountStatus["status"] }) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <div className={cn("w-6 h-6 rounded-full flex items-center justify-center", config.bgColor)}>
      <Icon className={cn("w-3.5 h-3.5", config.color)} />
    </div>
  );
}
