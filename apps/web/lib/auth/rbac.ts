export enum Role {
  SUPER_ADMIN = "SUPER_ADMIN",
  ADMIN = "ADMIN",
  MANAGER = "MANAGER",
  ANALYST = "ANALYST",
  USER = "USER",
}

const ROLE_HIERARCHY: Record<Role, number> = {
  [Role.SUPER_ADMIN]: 100,
  [Role.ADMIN]: 80,
  [Role.MANAGER]: 60,
  [Role.ANALYST]: 40,
  [Role.USER]: 20,
};

export function hasMinimumRole(userRole: Role | string, required: Role): boolean {
  const userLevel = ROLE_HIERARCHY[userRole as Role] ?? 0;
  return userLevel >= ROLE_HIERARCHY[required];
}

export const ROLE_LABELS: Record<Role, string> = {
  [Role.SUPER_ADMIN]: "Super Admin",
  [Role.ADMIN]: "Administrador",
  [Role.MANAGER]: "Gerente",
  [Role.ANALYST]: "Analista",
  [Role.USER]: "Usuário",
};
