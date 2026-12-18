import { useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { deveAnimarTrocaDeRota } from '@/lib/reducedMotion';

/**
 * Hook para melhorar acessibilidade global da aplicação.
 * Usa React Router location em vez de manipulação direta do DOM.
 */
export function useAccessibility() {
  const location = useLocation();

  useEffect(() => {
    // Add navigation aria-label to sidebar if missing
    const sidebar = document.querySelector('aside');
    if (sidebar && !sidebar.hasAttribute('aria-label')) {
      sidebar.setAttribute('aria-label', 'Menu lateral de navegação');
    }

    // Add aria-label to main landmark if missing
    const main = document.getElementById('main-content');
    if (main && !main.hasAttribute('aria-label')) {
      main.setAttribute('aria-label', 'Conteúdo principal');
    }

    // Ensure all images have alt text
    document.querySelectorAll('img:not([alt])').forEach(img => {
      img.setAttribute('alt', '');
      img.setAttribute('role', 'presentation');
    });
  }, [location.pathname]);

  // UX-055: quem marca a rota atual e o dono de cada item de navegacao
  // (`aria-current` no Sidebar, MobileSidebar e MobileBottomNav). Este efeito
  // varria `nav a` no DOM, entao nunca alcancava os botoes da barra inferior.
}

/**
 * Hook para anúncios de screen reader
 */
export function useAnnounce() {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    const announcer = document.getElementById('sr-announcer') || createAnnouncer();
    announcer.setAttribute('aria-live', priority);
    announcer.textContent = message;
    
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    
    timeoutRef.current = setTimeout(() => {
      announcer.textContent = '';
    }, 1000);
  }, []);

  return { announce };
}

function createAnnouncer() {
  const announcer = document.createElement('div');
  announcer.id = 'sr-announcer';
  announcer.setAttribute('role', 'status');
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  announcer.className = 'sr-only';
  document.body.appendChild(announcer);
  return announcer;
}

/**
 * Componente Skip Link para navegação por teclado
 */
export function SkipLink() {
  const pularPara = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const alvo = document.getElementById(id);
    if (!alvo) return;
    // Item 493: o alvo da busca e um wrapper; quem recebe foco precisa ser o
    // botao que abre a busca, senao o teclado cai num container invisivel.
    const foco =
      alvo.querySelector<HTMLElement>('button, a, input, [tabindex]:not([tabindex="-1"])') ?? alvo;
    if (foco === alvo) alvo.setAttribute('tabindex', '-1');
    foco.focus();
    // Item 642: rolagem suave so quando o usuario (ou o sistema) nao pediu menos movimento.
    alvo.scrollIntoView({ behavior: deveAnimarTrocaDeRota() ? 'smooth' : 'auto' });
  };

  return (
    <div className="skip-links">
      <a href="#main-content" className="skip-link" onClick={pularPara('main-content')}>
        Pular para o conteúdo principal
      </a>
      {/* Item 493: no mobile a sidebar (md+) e a busca (lg+) nao existem; o link
          ficaria sem alvo, por isso ele so aparece onde o alvo esta renderizado. */}
      <a
        href="#primary-nav"
        className="skip-link hidden md:inline-flex"
        onClick={pularPara('primary-nav')}
      >
        Pular para a navegação
      </a>
      <a
        href="#global-search"
        className="skip-link hidden lg:inline-flex"
        onClick={pularPara('global-search')}
      >
        Pular para a busca
      </a>
    </div>
  );
}

/**
 * Hook for detecting keyboard vs mouse user
 */
export function useInputMethod() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        document.body.classList.add('keyboard-user');
        document.body.classList.remove('mouse-user');
      }
    };

    const handleMouseDown = () => {
      document.body.classList.add('mouse-user');
      document.body.classList.remove('keyboard-user');
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);
}
