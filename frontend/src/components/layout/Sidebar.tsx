import { SearchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { roleSatisfies } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { Role } from "@/types/auth";
import type { NavItem } from "./nav-items";
import { NAV_ITEMS } from "./nav-items";
import { searchNav } from "./navSearch";

function isVisible(item: NavItem, role: string | null): boolean {
  if (!item.roles) return true;
  // Jerarquía: roles: ["ADMIN"] = ADMIN o superior (CEO); ["CEO"] = solo CEO.
  return roleSatisfies(role as Role | null, item.roles);
}

function NavLinkItem({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  if (!item.path) return null;
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium transition-colors lg:py-2",
          isActive ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        )
      }
    >
      {Icon ? <Icon className="size-4 shrink-0" /> : null}
      {item.label}
    </NavLink>
  );
}

// Lista de navegación compartida por la barra lateral fija (escritorio) y el
// menú deslizable (teléfono/tablet). onNavigate cierra el menú al elegir.
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  // El filtro por rol va ANTES de buscar: el buscador nunca revela opciones
  // que el usuario no tiene en su menú.
  const visibleItems = NAV_ITEMS.filter((item) => isVisible(item, role)).map((item) =>
    item.children ? { ...item, children: item.children.filter((child) => isVisible(child, role)) } : item
  );
  const searching = query.trim() !== "";
  const results = searching ? searchNav(visibleItems, query) : [];

  function handleNavigate() {
    setQuery("");
    onNavigate?.();
  }

  return (
    <>
      <form
        role="search"
        className="shrink-0 px-3 pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          const path = results[0]?.item.path;
          if (!path) return;
          navigate(path);
          handleNavigate();
        }}
      >
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-2 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setQuery("");
            }}
            placeholder="Buscar opción..."
            aria-label="Buscar opción del menú"
            autoComplete="off"
            className="px-8"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpiar búsqueda"
              className="absolute right-0 top-0 flex size-9 items-center justify-center text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          ) : null}
        </div>
      </form>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {searching ? (
          results.map(({ item, group }) => (
            <div key={item.path}>
              {group ? <div className="px-3 pt-1 text-xs text-muted-foreground">{group}</div> : null}
              <NavLinkItem item={item} onNavigate={handleNavigate} />
            </div>
          ))
        ) : (
          visibleItems.map((item) =>
            item.children ? (
              <div key={item.label} className="flex flex-col gap-1 pt-2">
                <div className="flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase text-muted-foreground">
                  {item.icon ? <item.icon className="size-3.5" /> : null}
                  {item.label}
                </div>
                {item.children.map((child) => (
                  <div key={child.label} className="pl-4">
                    <NavLinkItem item={child} onNavigate={handleNavigate} />
                  </div>
                ))}
              </div>
            ) : (
              <NavLinkItem key={item.label} item={item} onNavigate={handleNavigate} />
            )
          )
        )}
        <p role="status" className={searching && results.length === 0 ? "px-3 py-2 text-sm text-muted-foreground" : "sr-only"}>
          {searching && results.length === 0 ? "No hay opciones con ese nombre." : ""}
        </p>
      </nav>
    </>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden h-dvh w-60 shrink-0 flex-col border-r bg-background lg:flex">
      <div className="flex h-14 items-center border-b px-4">
        <span className="text-sm font-semibold">WM / Kestore</span>
      </div>
      <SidebarNav />
    </aside>
  );
}
