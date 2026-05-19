import React, { createContext, useContext, useEffect, useState } from "react";
import { useGetMe } from "@workspace/api-client-react";
import { setAuthTokenGetter } from "@workspace/api-client-react/custom-fetch";

type AuthContextType = {
  token: string | null;
  setToken: (token: string | null) => void;
  isAuthenticated: boolean;
  isLoading: boolean;
  user: any | null;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("webforge_token"));
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (token) {
      localStorage.setItem("webforge_token", token);
    } else {
      localStorage.removeItem("webforge_token");
    }
    setAuthTokenGetter(() => token);
    setIsReady(true);
  }, [token]);

  const { data: user, isLoading: isLoadingUser } = useGetMe({
    query: {
      enabled: !!token,
      retry: false,
    }
  });

  return (
    <AuthContext.Provider value={{
      token,
      setToken,
      isAuthenticated: !!user,
      isLoading: !isReady || (!!token && isLoadingUser),
      user: user || null
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
