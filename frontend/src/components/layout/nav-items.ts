import type { LucideIcon } from "lucide-react";
import {
  Boxes,
  ClipboardCheck,
  LayoutDashboard,
  Layers,
  Package,
  Ship,
  PackagePlus,
  ShieldAlert,
  BarChart3,
  Truck,
  Users,
  Wallet,
  Settings,
  FileText,
} from "lucide-react";
import type { Role } from "@/types/auth";

export interface NavItem {
  label: string;
  path?: string;
  icon?: LucideIcon;
  // Sin `roles`: visible para cualquier usuario autenticado (ADMIN u
  // OPERATOR) — es el caso normal. Con `roles`, la sección entera se oculta
  // si el rol actual no está en la lista (mismo criterio que un router
  // ADMIN-only completo en el backend, ej. /insurance-claims, /reports).
  roles?: Role[];
  children?: NavItem[];
  // Palabras relacionadas con las que también se encuentra la opción en el
  // buscador del menú, además de su nombre. No se muestran en pantalla.
  keywords?: string[];
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", path: "/", keywords: ["inicio", "resumen", "panel"], icon: LayoutDashboard },
  { label: "Productos", path: "/products", keywords: ["artículos", "variantes", "SKU", "precios"], icon: Package },
  { label: "Inventario", path: "/inventory", keywords: ["stock", "existencias", "stock bajo", "ubicaciones"], icon: Boxes },
  { label: "Importaciones", path: "/import-batches", keywords: ["lotes", "compras", "contenedor", "recibir mercadería"], icon: PackagePlus },
  { label: "Despachos", path: "/dispatch-orders", keywords: ["órdenes", "pedidos", "ventas", "envíos", "entregas", "consignación"], icon: Truck },
  { label: "Cuentas por cobrar", path: "/accounts-receivable", keywords: ["cobros", "pagos", "deudas", "cartera", "crédito"], icon: Wallet, roles: ["ADMIN"] },
  // Sin `roles`: Cuarentena es trabajo de OPERATOR (y superiores) — todos los roles la ven.
  { label: "Cuarentena", path: "/quarantine", keywords: ["validación", "revisión"], icon: ClipboardCheck },
  {
    label: "Catálogo",
    icon: Layers,
    children: [
      { label: "Categorías", path: "/catalog/categories" },
      { label: "Marcas", path: "/catalog/brands", keywords: ["fabricantes"] },
      { label: "Proveedores", path: "/catalog/suppliers", keywords: ["fábricas"] },
      { label: "Couriers", path: "/catalog/couriers", keywords: ["transporte", "transportistas", "envíos"] },
      { label: "Bodegas", path: "/catalog/warehouses", keywords: ["almacenes", "ubicaciones", "racks"] },
      { label: "Mayoristas", path: "/catalog/wholesalers", keywords: ["distribuidores", "clientes"] },
      { label: "Clientes", path: "/catalog/final-customers", keywords: ["consumidores", "compradores"] },
    ],
  },
  { label: "Reclamos de Seguro", path: "/insurance-claims", keywords: ["siniestros", "daños", "pérdidas"], icon: ShieldAlert, roles: ["ADMIN"] },
  { label: "Reportes", path: "/reports", keywords: ["rentabilidad", "ganancias", "utilidad", "estadísticas"], icon: BarChart3, roles: ["ADMIN"] },
  { label: "Usuarios", path: "/admin/users", keywords: ["empleados", "personal", "roles", "permisos"], icon: Users, roles: ["ADMIN"] },
  { label: "Comprobantes", path: "/billing", keywords: ["facturas", "SRI"], icon: FileText, roles: ["ADMIN"] },
  { label: "Configuración", icon: Settings, roles: ["ADMIN"], children: [
    { label: "Correo", path: "/settings/mail", keywords: ["email", "SMTP"], roles: ["ADMIN"] },
    { label: "Facturación electrónica", path: "/settings/billing", keywords: ["SRI", "firma", "certificado"], roles: ["ADMIN"] },
  ] },
  // Exclusivo de CEO: `roles: ["CEO"]` no incluye a ADMIN (la jerarquía solo
  // hace que CEO herede lo de ADMIN, no al revés).
  { label: "Solicitud a Proveedor", path: "/purchasing/china-request", keywords: ["China", "pedido", "compras"], icon: Ship, roles: ["CEO"] },
];
