import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { PersonaRole } from '../types';

const STORAGE_KEY = 'partrescue_persona_id';
const VALID_ROLES = new Set<PersonaRole>(['engineer', 'holder', 'admin']);

interface PersonaContextValue {
  persona: PersonaRole;
  setPersona: (role: PersonaRole) => void;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

const PersonaContext = createContext<PersonaContextValue | null>(null);

function loadInitialPersona(): PersonaRole {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as PersonaRole | null;
    if (saved && VALID_ROLES.has(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors (private mode, etc.)
  }
  return 'engineer';
}

export function PersonaProvider({ children }: { children: ReactNode }) {
  const [persona, setPersonaState] = useState<PersonaRole>(loadInitialPersona);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, persona);
    } catch {
      // Ignore storage errors
    }
  }, [persona]);

  const value = useMemo<PersonaContextValue>(() => {
    return {
      persona,
      setPersona: (role: PersonaRole) => setPersonaState(role),
      apiFetch: (input: string, init: RequestInit = {}) => {
        const headers = new Headers(init.headers);
        headers.set('X-Persona-Id', persona);
        return fetch(input, { ...init, headers });
      },
    };
  }, [persona]);

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}

export function usePersona(): PersonaContextValue {
  const ctx = useContext(PersonaContext);
  if (!ctx) {
    throw new Error('usePersona must be used inside PersonaProvider');
  }
  return ctx;
}
