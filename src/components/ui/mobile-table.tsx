import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (item: T) => React.ReactNode;
  className?: string;
  hideOnMobile?: boolean;
  isPrimary?: boolean;
}

interface MobileTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  className?: string;
  emptyMessage?: string;
  onRowClick?: (item: T) => void;
  actions?: (item: T) => React.ReactNode;
}

export function MobileTable<T extends Record<string, any>>({
  data,
  columns,
  keyExtractor,
  className,
  emptyMessage = "Nenhum item encontrado",
  onRowClick,
  actions,
}: MobileTableProps<T>) {
  const [expandedRows, setExpandedRows] = React.useState<Set<string>>(new Set());

  const toggleRow = (key: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const primaryColumns = columns.filter((col) => col.isPrimary || !col.hideOnMobile);
  const hiddenColumns = columns.filter((col) => col.hideOnMobile && !col.isPrimary);

  const getValue = (item: T, key: keyof T | string) => {
    if (typeof key === "string" && key.includes(".")) {
      return key.split(".").reduce((obj, k) => obj?.[k], item as any);
    }
    return item[key as keyof T];
  };

  if (data.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn("w-full", className)}>
      {/* Desktop Table - Hidden on mobile */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full responsive-table">
          <thead>
            <tr className="border-b border-border">
              {columns.map((col) => (
                <th
                  key={String(col.key)}
                  className={cn(
                    "text-left font-medium text-muted-foreground p-3",
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
              {actions && <th className="text-right p-3">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr
                key={keyExtractor(item)}
                className={cn(
                  "border-b border-border hover:bg-muted/50 transition-colors",
                  onRowClick && "cursor-pointer"
                )}
                onClick={() => onRowClick?.(item)}
              >
                {columns.map((col) => (
                  <td key={String(col.key)} className={cn("p-3", col.className)}>
                    {col.render
                      ? col.render(item)
                      : String(getValue(item, col.key) ?? "-")}
                  </td>
                ))}
                {actions && (
                  <td className="p-3 text-right" onClick={(e) => e.stopPropagation()}>
                    {actions(item)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards - Hidden on desktop */}
      <div className="md:hidden space-y-3">
        {data.map((item) => {
          const key = keyExtractor(item);
          const isExpanded = expandedRows.has(key);

          return (
            <Collapsible
              key={key}
              open={isExpanded}
              onOpenChange={() => toggleRow(key)}
            >
              <div
                className={cn(
                  "border border-border rounded-lg bg-card overflow-hidden",
                  onRowClick && "cursor-pointer"
                )}
              >
                {/* Main content - always visible */}
                <div
                  className="p-3"
                  onClick={() => onRowClick?.(item)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0 space-y-1">
                      {primaryColumns.slice(0, 3).map((col) => (
                        <div key={String(col.key)}>
                          {col.isPrimary ? (
                            <div className="font-medium truncate">
                              {col.render
                                ? col.render(item)
                                : String(getValue(item, col.key) ?? "-")}
                            </div>
                          ) : (
                            <div className="text-sm text-muted-foreground truncate">
                              <span className="font-medium">{col.header}:</span>{" "}
                              {col.render
                                ? col.render(item)
                                : String(getValue(item, col.key) ?? "-")}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {actions && (
                        <div onClick={(e) => e.stopPropagation()}>
                          {actions(item)}
                        </div>
                      )}
                      {hiddenColumns.length > 0 && (
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expandable content */}
                {hiddenColumns.length > 0 && (
                  <CollapsibleContent>
                    <div className="px-3 pb-3 pt-0 border-t border-border mt-0">
                      <div className="pt-3 space-y-2">
                        {hiddenColumns.map((col) => (
                          <div
                            key={String(col.key)}
                            className="flex justify-between text-sm"
                          >
                            <span className="text-muted-foreground">
                              {col.header}
                            </span>
                            <span className="font-medium text-right">
                              {col.render
                                ? col.render(item)
                                : String(getValue(item, col.key) ?? "-")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CollapsibleContent>
                )}
              </div>
            </Collapsible>
          );
        })}
      </div>
    </div>
  );
}
