// Profile storage — persists to localStorage

export type ProfileType = "individual" | "family";

export interface SavedProfile {
  id:           string;
  name:         string;           // user-given label, e.g. "Himanshu & Priya — 2028 Plan"
  profileType:  ProfileType;
  primaryName:  string;
  spouseName:   string;           // "" for individual
  createdAt:    string;           // ISO date
  updatedAt:    string;
  formData:     Record<string, any>;  // full FormData snapshot
}

const KEY         = "tax-advisor-profiles-v1";
const ACTIVE_KEY  = "tax-advisor-active-id";

function read(): SavedProfile[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}
function write(profiles: SavedProfile[]) {
  localStorage.setItem(KEY, JSON.stringify(profiles));
}

export function listProfiles(): SavedProfile[] {
  return read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getProfile(id: string): SavedProfile | undefined {
  return read().find(p => p.id === id);
}

export function upsertProfile(p: SavedProfile): SavedProfile {
  const now  = new Date().toISOString();
  const next = { ...p, updatedAt: now, createdAt: p.createdAt || now };
  write([...read().filter(x => x.id !== p.id), next]);
  return next;
}

export function deleteProfile(id: string) {
  write(read().filter(p => p.id !== id));
  if (getActiveId() === id) setActiveId(null);
}

export function getActiveId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACTIVE_KEY);
}

export function setActiveId(id: string | null) {
  if (id) localStorage.setItem(ACTIVE_KEY, id);
  else localStorage.removeItem(ACTIVE_KEY);
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
