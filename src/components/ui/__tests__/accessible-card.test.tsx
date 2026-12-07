import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  AccessibleCard,
  AccessibleCardList,
  AccessibleCardListItem,
  LiveRegion,
} from '../accessible-card';

describe('AccessibleCard', () => {
  it('renderiza como article quando nao ha onClick', () => {
    render(<AccessibleCard>conteudo</AccessibleCard>);
    expect(screen.getByRole('article')).toBeTruthy();
  });

  it('renderiza como button focavel quando ha onClick', () => {
    render(<AccessibleCard onClick={() => {}}>conteudo</AccessibleCard>);
    const card = screen.getByRole('button');
    expect(card.getAttribute('tabindex')).toBe('0');
  });

  it('dispara onClick ao clicar', () => {
    const onClick = vi.fn();
    render(<AccessibleCard onClick={onClick}>conteudo</AccessibleCard>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('dispara onClick com Enter e com Espaco', () => {
    const onClick = vi.fn();
    render(<AccessibleCard onClick={onClick}>conteudo</AccessibleCard>);
    const card = screen.getByRole('button');
    fireEvent.keyDown(card, { key: 'Enter' });
    fireEvent.keyDown(card, { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('ignora teclas que nao ativam o card', () => {
    const onClick = vi.fn();
    render(<AccessibleCard onClick={onClick}>conteudo</AccessibleCard>);
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Tab' });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('encaminha onKeyDown customizado', () => {
    const onKeyDown = vi.fn();
    render(
      <AccessibleCard onClick={() => {}} onKeyDown={onKeyDown}>
        conteudo
      </AccessibleCard>
    );
    fireEvent.keyDown(screen.getByRole('button'), { key: 'a' });
    expect(onKeyDown).toHaveBeenCalled();
  });

  it('bloqueia interacao quando isDisabled', () => {
    const onClick = vi.fn();
    render(
      <AccessibleCard onClick={onClick} isDisabled>
        conteudo
      </AccessibleCard>
    );
    const card = screen.getByRole('button');
    expect(card.getAttribute('aria-disabled')).toBe('true');
    expect(card.getAttribute('tabindex')).toBe('-1');
    fireEvent.click(card);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renderiza titulo e descricao com aria-labelledby/describedby', () => {
    render(
      <AccessibleCard title="Pedido" description="Detalhes do pedido">
        corpo
      </AccessibleCard>
    );
    const card = screen.getByRole('article');
    expect(screen.getByText('Pedido')).toBeTruthy();
    expect(screen.getByText('Detalhes do pedido')).toBeTruthy();
    expect(card.getAttribute('aria-labelledby')).toBeTruthy();
    expect(card.getAttribute('aria-describedby')).toBeTruthy();
  });

  it('respeita ariaDescribedBy explicito', () => {
    render(
      <AccessibleCard ariaDescribedBy="externo" description="d">
        corpo
      </AccessibleCard>
    );
    expect(screen.getByRole('article').getAttribute('aria-describedby')).toBe('externo');
  });

  it('expoe aria-selected apenas para role option', () => {
    const { container: option } = render(
      <AccessibleCard role="option" isSelected>
        a
      </AccessibleCard>
    );
    expect(option.querySelector('[aria-selected]')?.getAttribute('aria-selected')).toBe('true');

    const { container: outro } = render(
      <AccessibleCard role="article" isSelected>
        b
      </AccessibleCard>
    );
    expect(outro.querySelector('[aria-selected]')).toBeNull();
  });

  it('aplica tamanho grande e classe extra', () => {
    const { container } = render(
      <AccessibleCard size="lg" className="minha-classe" title="t">
        corpo
      </AccessibleCard>
    );
    const card = container.querySelector('[role="article"]');
    expect(card?.className).toContain('text-lg');
    expect(card?.className).toContain('minha-classe');
  });

  it('aplica tamanho pequeno', () => {
    const { container } = render(
      <AccessibleCard size="sm" title="t">
        corpo
      </AccessibleCard>
    );
    expect(container.querySelector('[role="article"]')?.className).toContain('text-sm');
  });

  it('encaminha ref', () => {
    let no: HTMLDivElement | null = null;
    render(
      <AccessibleCard
        ref={(el) => {
          no = el;
        }}
      >
        corpo
      </AccessibleCard>
    );
    expect(no).not.toBeNull();
  });
});

describe('AccessibleCardList e AccessibleCardListItem', () => {
  it('renderiza lista vertical com label', () => {
    render(
      <AccessibleCardList ariaLabel="Resultados">
        <AccessibleCardListItem>item</AccessibleCardListItem>
      </AccessibleCardList>
    );
    const lista = screen.getByRole('list');
    expect(lista.getAttribute('aria-label')).toBe('Resultados');
    // Etapa 111: `role="list"` nao suporta `aria-orientation` (jsx-a11y/role-supports-aria-props).
    expect(lista.getAttribute('aria-orientation')).toBeNull();
    expect(screen.getByRole('listitem')).toBeTruthy();
  });

  it('renderiza lista horizontal com overflow', () => {
    render(
      <AccessibleCardList ariaLabel="Cards" orientation="horizontal">
        <AccessibleCardListItem>item</AccessibleCardListItem>
      </AccessibleCardList>
    );
    const lista = screen.getByRole('list');
    expect(lista.getAttribute('aria-orientation')).toBeNull();
    expect(lista.className).toContain('flex-row');
  });
});

describe('LiveRegion', () => {
  it('usa polite por padrao e esconde visualmente', () => {
    render(<LiveRegion>Atualizado</LiveRegion>);
    const regiao = screen.getByRole('status');
    expect(regiao.getAttribute('aria-live')).toBe('polite');
    expect(regiao.getAttribute('aria-atomic')).toBe('true');
    expect(regiao.className).toContain('sr-only');
  });

  it('aceita politeness assertive e relevant all', () => {
    render(
      <LiveRegion politeness="assertive" relevant="all" atomic={false}>
        Erro
      </LiveRegion>
    );
    const regiao = screen.getByRole('status');
    expect(regiao.getAttribute('aria-live')).toBe('assertive');
    expect(regiao.getAttribute('aria-relevant')).toBe('all');
    expect(regiao.getAttribute('aria-atomic')).toBe('false');
  });
});
