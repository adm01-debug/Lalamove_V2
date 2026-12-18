import { logger } from '@/utils/logger';
import { useState, useEffect, createContext, useContext, ReactNode, useMemo, useCallback, useRef } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient, QueryClient } from '@tanstack/react-query';
import { limparRascunhosDePedido } from '@/lib/rascunhoPedido';
import { limparPreferenciasDoUsuario } from '@/lib/limpezaDeLogout';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Encerra tudo que pertence ao usuário que está saindo: cache de queries,
 * canais de Realtime e as preferências locais da sessão.
 * Etapa 200: extraído do signOut para o listener de auth também usar — sessão
 * que expira, é revogada ou é encerrada em outra aba não passa pelo botão
 * "Sair", e sem isso o próximo login herda o cache do anterior.
 */
function encerrarEstadoDaSessao(queryClient: QueryClient, userId: string | null) {
  queryClient.clear();
  supabase.removeAllChannels();
  // UX-121: o rascunho de pedido tem nome, telefone e endereco de terceiros; nao
  // pode ficar no navegador para o proximo login.
  limparRascunhosDePedido();
  // QA-201: tema, som, mapa, notificacoes, buscas, favoritos, presets e
  // historico de navegacao tambem sao do usuario que saiu.
  limparPreferenciasDoUsuario();
  // `userId` fica na assinatura porque o chamador ainda passa o dono da sessao;
  // as conquistas sao limpas por prefixo em limparPreferenciasDoUsuario.
  void userId;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  // Último usuário visto pelo listener. `ref` e não `state` para o listener
  // ler o valor atual sem ser recriado a cada login.
  const usuarioAnterior = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!mounted) return;
        const nextId = nextSession?.user?.id ?? null;
        // Só reage a TROCA de usuário (inclusive para null). TOKEN_REFRESHED
        // dispara de hora em hora com o mesmo id e não pode zerar o cache.
        if (usuarioAnterior.current !== null && usuarioAnterior.current !== nextId) {
          encerrarEstadoDaSessao(queryClient, usuarioAnterior.current);
        }
        usuarioAnterior.current = nextId;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
      }
    );

    // THEN check for existing session and only then mark auth as ready
    supabase.auth
      .getSession()
      .then(({ data: { session: currentSession } }) => {
        if (!mounted) return;
        // Não sobrescreve `usuarioAnterior` aqui: esta promise resolve depois do
        // listener e, com um usuário já logado, reescreveria a referência e o
        // próximo evento de auth perderia a base de comparação.
        setSession(currentSession);
        setUser(currentSession?.user ?? null);
      })
      .catch((err) => {
        logger.error('Failed to load session:', err);
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      logger.error('Sign out failed:', err);
      // Force clear local state even if API fails
    } finally {
      setSession(null);
      setUser(null);
      encerrarEstadoDaSessao(queryClient, usuarioAnterior.current);
      usuarioAnterior.current = null;
    }
  }, [queryClient]);

  const value = useMemo<AuthContextType>(
    () => ({ user, session, loading, signIn, signOut }),
    [user, session, loading, signIn, signOut]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
