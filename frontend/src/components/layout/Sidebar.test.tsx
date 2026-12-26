import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Role } from "@/types/auth";
import { SidebarNav } from "./Sidebar";

const auth = vi.hoisted(() => ({ role: "ADMIN" as Role }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ role: auth.role }) }));

function Location() {
  return <span data-testid="path">{useLocation().pathname}</span>;
}

function renderNav(onNavigate?: () => void) {
  render(
    <MemoryRouter>
      <SidebarNav onNavigate={onNavigate} />
      <Location />
    </MemoryRouter>
  );
}

const input = () => screen.getByLabelText("Buscar opción del menú");
const search = (value: string) => fireEvent.change(input(), { target: { value } });
const options = () => screen.queryAllByRole("link").map((link) => link.textContent);

beforeEach(() => {
  auth.role = "ADMIN";
});

describe("Buscador del menú", () => {
  it("encuentra por nombre sin importar tildes ni mayúsculas, también dentro de grupos", () => {
    renderNav();
    search("BOD");
    expect(options()).toEqual(["Bodegas"]);
    search("categorias");
    expect(options()).toEqual(["Categorías"]);
    search("electronica fact");
    expect(options()).toEqual(["Facturación electrónica"]);
  });

  it("con el nombre de un grupo muestra todas sus opciones", () => {
    renderNav();
    search("configuracion");
    expect(options()).toEqual(["Correo", "Facturación electrónica"]);
  });

  it("encuentra por palabras relacionadas y pone primero las coincidencias por nombre", () => {
    renderNav();
    search("factura");
    expect(options()).toEqual(["Facturación electrónica", "Comprobantes"]);
    search("transporte");
    expect(options()).toEqual(["Couriers"]);
  });

  it("no revela opciones que el rol no puede ver", () => {
    auth.role = "OPERATOR";
    renderNav();
    for (const hidden of ["usuarios", "factura", "correo", "solicitud"]) {
      search(hidden);
      expect(options()).toEqual([]);
      expect(screen.getByRole("status")).toHaveTextContent("No hay opciones con ese nombre.");
    }
  });

  it("Enter abre el primer resultado, cierra el menú y limpia la búsqueda", () => {
    const onNavigate = vi.fn();
    renderNav(onNavigate);
    search("bodegas");
    fireEvent.submit(screen.getByRole("search"));
    expect(screen.getByTestId("path")).toHaveTextContent("/catalog/warehouses");
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(input()).toHaveValue("");
  });

  it("Enter sin resultados no navega, y limpiar o Escape restaura el menú completo", () => {
    const onNavigate = vi.fn();
    renderNav(onNavigate);
    const full = options();
    search("zzz");
    fireEvent.submit(screen.getByRole("search"));
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Limpiar búsqueda"));
    expect(options()).toEqual(full);
    search("bod");
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(options()).toEqual(full);
  });
});
