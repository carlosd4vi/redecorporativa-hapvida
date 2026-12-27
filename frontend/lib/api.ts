export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role_line: string;
  unit_line: string;
  avatar_url?: string | null;
  verified: boolean;
  verified_type?: string;
  presence_status: "Disponível" | "Ocupado" | "Ausente" | "Férias";
  initials: string;
}

export async function fetchCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const res = await fetch(`${API_URL}/auth/me`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    if (!res.ok) return null;
    return (await res.json()) as AuthenticatedUser;
  } catch {
    return null;
  }
}