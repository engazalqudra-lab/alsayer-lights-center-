import { Activity, Heart } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";

interface HeaderProps {
  isOnline: boolean;
}

export function Header({ isOnline }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10">
              <Heart className="w-6 h-6 text-primary" />
            </div>
            <span className="text-sm font-medium text-muted-foreground hidden sm:block">المساند الطبية</span>
          </div>
          
          <div className="flex flex-col items-center flex-1">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-foreground text-center leading-tight">
              مركز اضواء الساير للعلاج الطبيعي والمساند الطبية
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge 
                variant={isOnline ? "default" : "secondary"}
                className="text-xs"
                data-testid="badge-connection-status"
              >
                {isOnline ? "متصل" : "غير متصل"}
              </Badge>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-muted-foreground hidden sm:block">العلاج الطبيعي</span>
            <div className="flex items-center justify-center w-12 h-12 rounded-md bg-primary/10">
              <Activity className="w-6 h-6 text-primary" />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
