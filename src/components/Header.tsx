
import { useTheme } from "@/contexts/ThemeContext";
import { useJobs } from "@/contexts/JobContext";
import { Button } from "@/components/ui/button";
import { Moon, Sun, Bell, Download, RotateCcw, User } from "lucide-react";
import { Link } from "react-router-dom";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const {
    hasNewJobs,
    lastUpdated,
    loading,
    clearNotification,
    resetToDefaults,
    downloadJobsAsJson,
  } = useJobs();

  // Simulamos que no hay usuario autenticado
  const isAuthenticated = false;
  const username = "Usuario";

  return (
    <header className="w-full border-b">
      <div className="container flex h-16 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            <span className="text-primary">Nova</span> Job Stream
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {loading
            ? "Loading..."
            : lastUpdated
            ? `Last updated: ${lastUpdated}`
            : ""}
          {hasNewJobs && (
            <Button
              variant="ghost"
              size="icon"
              onClick={clearNotification}
              className="relative"
            >
              <Bell className="h-5 w-5" />
              <div className="notification-dot absolute -top-1 -right-1">
                <span></span>
                <span></span>
              </div>
            </Button>
          )}
          <Button variant="outline" size="icon" onClick={resetToDefaults}>
            <RotateCcw className="h-5 w-5" />
          </Button>
          <Button variant="outline" size="icon" onClick={downloadJobsAsJson}>
            <Download className="h-5 w-5" />
          </Button>
          <Button variant="outline" size="icon" onClick={toggleTheme}>
            {theme === "light" ? (
              <Moon className="h-5 w-5" />
            ) : (
              <Sun className="h-5 w-5" />
            )}
          </Button>
          
          {isAuthenticated ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <User className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <div className="px-2 py-1.5 text-sm font-semibold">
                  {username}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/profile">Editar perfil</Link>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button variant="ghost" size="sm" asChild>
              <Link to="/login">Iniciar sesión</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
