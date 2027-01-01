import { logger } from '@/utils/logger';
import { useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from 'sonner';
import { qk } from '@/lib/queryKeys';
import { exigirLinhasGravadas } from '@/lib/writeGuard';

// WebAuthn utilities
function bufferToBase64URL(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  for (const byte of bytes) {
    str += String.fromCharCode(byte);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function base64URLToBuffer(base64URL: string): ArrayBuffer {
  const base64 = base64URL.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (base64.length % 4)) % 4;
  const padded = base64 + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface Passkey {
  id: string;
  credential_id: string;
  device_type: string | null;
  friendly_name: string | null;
  created_at: string;
  last_used_at: string | null;
  backed_up: boolean;
}

export function useWebAuthn() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isSupported = typeof window !== 'undefined' && 
    !!window.PublicKeyCredential &&
    typeof window.PublicKeyCredential === 'function';

  // Fetch user's passkeys
  const { data: passkeys, isLoading: loadingPasskeys } = useQuery({
    queryKey: ['passkeys', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_passkeys')
        .select('id, credential_id, device_type, friendly_name, created_at, last_used_at, backed_up')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Passkey[];
    },
    enabled: !!user?.id,
  });

  // Check if platform authenticator is available (biometric)
  const checkPlatformAuthenticator = useCallback(async () => {
    if (!isSupported) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }, [isSupported]);

  // Register a new passkey
  const registerMutation = useMutation({
    mutationFn: async (friendlyName?: string) => {
      if (!user?.id || !user?.email) {
        throw new Error('Usuário não autenticado');
      }

      if (!isSupported) {
        throw new Error('WebAuthn não é suportado neste navegador');
      }

      // A-FE-26: o desafio e o registro da chave sao do servidor. Antes o
      // navegador gravava em `webauthn_challenges` e inseria em `user_passkeys`
      // sozinho, sem conferir nada — qualquer POST direto registrava uma chave.
      const { data: opcoes, error: opcoesError } = await supabase.functions.invoke(
        'passkey-register',
        { body: { action: 'challenge' } },
      );
      if (opcoesError) throw opcoesError;
      if (!opcoes?.challenge) throw new Error('Falha ao obter o desafio');

      // Get existing credentials to exclude
      const existingCredentials = passkeys?.map(p => ({
        id: base64URLToBuffer(p.credential_id),
        type: 'public-key' as const,
      })) || [];

      // Create credential options
      const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
        challenge: base64URLToBuffer(opcoes.challenge),
        rp: {
          name: 'Lalamove Guardian',
          id: opcoes.rpId ?? window.location.hostname,
        },
        user: {
          id: new TextEncoder().encode(user.id),
          name: user.email,
          displayName: user.email.split('@')[0],
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },   // ES256
          { alg: -257, type: 'public-key' }, // RS256
        ],
        timeout: opcoes.timeout ?? 60000,
        attestation: 'none',
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        excludeCredentials: existingCredentials,
      };

      // Create credential
      const credential = await navigator.credentials.create({
        publicKey: publicKeyCredentialCreationOptions,
      }) as PublicKeyCredential;

      if (!credential) {
        throw new Error('Falha ao criar credencial');
      }

      const response = credential.response as AuthenticatorAttestationResponse;

      // Detect device type
      let deviceType = 'unknown';
      const ua = navigator.userAgent.toLowerCase();
      if (ua.includes('iphone') || ua.includes('ipad')) {
        deviceType = 'Apple Touch ID / Face ID';
      } else if (ua.includes('android')) {
        deviceType = 'Android Biometric';
      } else if (ua.includes('windows')) {
        deviceType = 'Windows Hello';
      } else if (ua.includes('mac')) {
        deviceType = 'macOS Touch ID';
      }

      // Get transports if available
      const transports = response.getTransports?.() || [];

      // Servidor confere desafio/origin/rpIdHash e grava a chave publica.
      const { data: registrada, error: registraError } = await supabase.functions.invoke(
        'passkey-register',
        {
          body: {
            action: 'register',
            credentialId: bufferToBase64URL(credential.rawId),
            clientDataJSON: bufferToBase64URL(response.clientDataJSON),
            attestationObject: bufferToBase64URL(response.attestationObject),
            deviceType,
            transports,
            friendlyName: friendlyName || deviceType,
          },
        },
      );
      if (registraError) throw registraError;
      if (!registrada?.credentialId) throw new Error('Falha ao registrar a passkey');

      return { credentialId: registrada.credentialId as string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.passkeys.all() });
      toast.success('Passkey registrada com sucesso!');
    },
    onError: (error: Error) => {
      logger.error('Registration error:', error);
      if (error.name === 'NotAllowedError') {
        toast.error('Registro cancelado pelo usuário');
      } else if (error.name === 'InvalidStateError') {
        toast.error('Este dispositivo já está registrado');
      } else {
        toast.error(`Erro ao registrar passkey: ${error.message}`);
      }
    },
  });

  // Authenticate with passkey
  //
  // O desafio e a verificacao da assinatura ficam SERVER-SIDE (edge
  // `passkey-login`): o navegador anonimo nao tem permissao para gravar em
  // `webauthn_challenges` nem para ler `user_passkeys`, e aceitar {success:true}
  // do cliente sem conferir a assinatura permitia entrar como qualquer usuario.
  const authenticateMutation = useMutation({
    // O e-mail nao e enviado: o desafio e descoberto pelo credentialId do
    // navegador (allowCredentials vazio), o que evita enumeracao de contas.
    mutationFn: async (_email?: string) => {
      if (!isSupported) {
        throw new Error('WebAuthn nao e suportado neste navegador');
      }

      const { data: options, error: optionsError } = await supabase.functions.invoke(
        'passkey-login',
        { body: { action: 'challenge' } },
      );
      if (optionsError) throw optionsError;
      if (!options?.challenge) throw new Error(options?.error ?? 'Falha ao gerar o desafio');

      const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
        challenge: base64URLToBuffer(options.challenge),
        timeout: options.timeout ?? 60000,
        userVerification: 'required',
        rpId: options.rpId ?? window.location.hostname,
      };

      const assertion = await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions,
      }) as PublicKeyCredential | null;

      if (!assertion) {
        throw new Error('Falha na autenticacao');
      }

      const response = assertion.response as AuthenticatorAssertionResponse;

      const { data, error } = await supabase.functions.invoke('passkey-login', {
        body: {
          action: 'login',
          credentialId: bufferToBase64URL(assertion.rawId),
          clientDataJSON: bufferToBase64URL(response.clientDataJSON),
          authenticatorData: bufferToBase64URL(response.authenticatorData),
          signature: bufferToBase64URL(response.signature),
        },
      });

      if (error) throw error;
      if (!data?.token) {
        // O envelope unico do contrato traz `error` como objeto
        // ({ code, message, fields }); as edges antigas mandam string.
        const detalhe = typeof data?.error === 'string'
          ? data.error
          : (data?.error as { message?: string } | undefined)?.message;
        throw new Error(detalhe ?? 'Falha na autenticacao');
      }

      // Troca o token de uso unico por sessao real.
      const { data: sessionData, error: sessionError } = await supabase.auth.verifyOtp({
        type: 'magiclink',
        token_hash: data.token,
      });

      if (sessionError) throw sessionError;

      return {
        userId: (sessionData.user?.id ?? data.userId) as string,
        credentialId: bufferToBase64URL(assertion.rawId),
        success: true,
      };
    },
    onSuccess: () => {
      toast.success('Autenticacao biometrica bem-sucedida!');
    },
    onError: (error: Error) => {
      logger.error('Authentication error:', error);
      if (error.name === 'NotAllowedError') {
        toast.error('Autenticacao cancelada pelo usuario');
      } else {
        toast.error(`Erro na autenticacao: ${error.message}`);
      }
    },
  });

  // Remove a passkey
  const removeMutation = useMutation({
    mutationFn: async (passkeyId: string) => {
      const { data, error } = await supabase
        .from('user_passkeys')
        .delete()
        .eq('id', passkeyId)
        .eq('user_id', user!.id)
        .select('id');

      if (error) throw error;
      exigirLinhasGravadas(data, 'remover esta passkey');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.passkeys.all() });
      toast.success('Passkey removida');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao remover passkey: ${error.message}`);
    },
  });

  // Rename a passkey
  const renameMutation = useMutation({
    mutationFn: async ({ passkeyId, name }: { passkeyId: string; name: string }) => {
      const { data, error } = await supabase
        .from('user_passkeys')
        .update({ friendly_name: name })
        .eq('id', passkeyId)
        .eq('user_id', user!.id)
        .select('id');

      if (error) throw error;
      exigirLinhasGravadas(data, 'renomear esta passkey');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: qk.passkeys.all() });
      toast.success('Passkey renomeada');
    },
    onError: (error: Error) => {
      toast.error(`Erro ao renomear: ${error.message}`);
    },
  });

  return {
    isSupported,
    passkeys: passkeys || [],
    loadingPasskeys,
    hasPasskeys: (passkeys?.length || 0) > 0,
    
    checkPlatformAuthenticator,
    
    registerPasskey: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    
    authenticate: authenticateMutation.mutateAsync,
    isAuthenticating: authenticateMutation.isPending,
    
    removePasskey: removeMutation.mutate,
    isRemoving: removeMutation.isPending,
    
    renamePasskey: renameMutation.mutate,
    isRenaming: renameMutation.isPending,
  };
}
