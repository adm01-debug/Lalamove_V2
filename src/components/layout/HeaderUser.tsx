import { useCallback } from 'react';
import { User, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { getDisplayName } from '@/lib/user-display';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * Avatar, nome e menu da conta. Consome `useAuth` aqui dentro para que uma
 * mudanca de sessao nao re-renderize o Header inteiro.
 */
export function HeaderUser() {
  const { user, signOut } = useAuth();

  const handleSignOut = useCallback(async () => {
    await signOut();
    toast.success('Logout realizado com sucesso');
  }, [signOut]);

  return (
    <>
      {/* Profile Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="flex items-center gap-2 xl:gap-3 xl:pl-4 xl:ml-2 xl:border-l xl:border-border/30 h-10 xl:h-auto py-2 hover:bg-secondary/30 rounded-xl transition-all duration-200"
          >
            {/* Item 474/a11y: o texto visivel (nome + e-mail) so aparece em `xl`. O nome
                acessivel precisa CONTER o texto visivel (axe label-content-name-mismatch),
                entao nao usamos aria-label: o rotulo vem do proprio conteudo, com um
                sr-only para quando nome/e-mail estao ocultos. */}
            <span className="sr-only">Menu da conta</span>
            <div className="text-right hidden min-[1700px]:block">
              <p className="text-sm font-medium text-foreground">
                {getDisplayName(user) ?? 'Usuário'}
              </p>
              <p className="text-xs text-muted-foreground">
                {user?.email || 'user@email.com'}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/30 via-accent/30 to-info/30 flex items-center justify-center border border-primary/20 shadow-lg shadow-primary/10">
              <User aria-hidden="true" className="w-5 h-5 text-primary" />
            </div>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56 bg-background/95 backdrop-blur-xl border-border/50">
          <div className="px-3 py-2 border-b border-border/30">
            <p title={getDisplayName(user) ?? user?.email ?? 'Usuário'} className="text-sm font-medium truncate">{getDisplayName(user) ?? user?.email ?? 'Usuário'}</p>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              <p className="text-xs text-muted-foreground">Conta ativa</p>
            </div>
          </div>
          <DropdownMenuSeparator className="bg-border/30" />
          <DropdownMenuItem 
            onClick={handleSignOut} 
            className="text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
          >
            <LogOut aria-hidden="true" className="w-4 h-4 mr-2" />
            Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
