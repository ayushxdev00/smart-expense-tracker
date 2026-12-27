import { createContext, useContext } from "react";

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthState {
  /** False until the stored session has been read in the browser. */
  ready: boolean;
  user: AuthUser | null;
}

export const AuthContext = createContext<AuthState>({ ready: false, user: null });

export function useAuth(): AuthState {
  return useContext(AuthContext);
}