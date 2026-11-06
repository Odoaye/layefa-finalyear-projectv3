import type { Role } from "@/context/AuthContext";

export function dashboardForRole(role?: Role | null) {
  switch (role) {
    case "vendor": return "/vendor";
    case "admin": return "/admin";
    case "warehouse": return "/warehouse";
    case "pickup": return "/pickup";
    default: return "/dashboard";
  }
}
