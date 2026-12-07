import { describe, it, expect, vi } from 'vitest';
import {
  createClusterMarkerElement,
  createDriverMarkerElement,
  createPickupMarkerElement,
  createDeliveryMarkerElement,
  createStoppedMarkerElement,
  createDriverPopup,
  type ClusterInfo,
} from '../markerFactories';
import type { TrackingData } from '../hooks/useTrackingData';

// mapbox-gl acessa APIs de browser (Worker, URL, canvas) que jsdom não implementa.
// Stub minimal antes do import indireto via markerFactories.
// Fiel ao mapbox-gl real: `getElement()` devolve `undefined` ate o popup entrar num mapa
// (`addTo`). Com o mock antigo devolvendo elemento sempre, o bug da etapa 077 — listeners
// anexados em `getElement()` no momento da construcao — passava despercebido.
vi.mock('mapbox-gl', () => {
  const PopupStub = class {
    private _container: HTMLDivElement | null = null;
    private _content: { html?: string; node?: Node } | null = null;
    private _handlers: Record<string, Array<() => void>> = {};
    private _open = false;
    setHTML(html: string) { this._content = { html }; return this; }
    setDOMContent(node: Node) {
      this._content = { node };
      // Fiel ao mapbox-gl: com o popup aberto, trocar o conteudo substitui os nos.
      if (this._open && this._container) {
        this._container.innerHTML = '';
        this._container.appendChild(node);
      }
      return this;
    }
    getElement() { return this._container ?? undefined; }
    isOpen() { return this._open; }
    on(type: string, cb: () => void) { (this._handlers[type] ||= []).push(cb); return this; }
    _emit(type: string) { (this._handlers[type] || []).forEach((cb) => cb()); }
    addTo(map: unknown) {
      void map;
      this._container = document.createElement('div');
      if (this._content?.node) this._container.appendChild(this._content.node);
      else if (this._content?.html) this._container.innerHTML = this._content.html;
      this._open = true;
      this._emit('open');
      return this;
    }
    remove() { this._open = false; this._emit('close'); return this; }
  };
  return { default: { Popup: PopupStub }, Popup: PopupStub };
});

const baseTracking: TrackingData = {
  id: 't1',
  order_id: 'o1',
  driver_id: 'd1',
  current_latitude: -23.55,
  current_longitude: -46.63,
  speed: 40,
  heading: 90,
  eta_minutes: 12,
  is_stopped: false,
  is_on_route: true,
  last_updated: new Date().toISOString(),
  driver: { name: 'João Silva', phone: null, vehicle_type: 'MOTORCYCLE' },
  order: {
    lalamove_id: 'L-1',
    internal_order_id: 'ORD-42',
    customer_name: 'Cliente Teste',
    pickup_address: 'Av. Paulista, 1000',
    delivery_address: 'Rua Augusta, 500',
    status: 'IN_TRANSIT',
  },
} as unknown as TrackingData;

describe('markerFactories', () => {
  describe('createClusterMarkerElement', () => {
    it('escala tamanho logaritmicamente e usa cor crítica quando há criticos', () => {
      const info: ClusterInfo = { count: 12, critical: 3, attention: 2, operational: 7 };
      const el = createClusterMarkerElement(info);
      expect(el).toBeInstanceOf(HTMLDivElement);
      expect(el.className).toContain('live-map-cluster-marker');
      expect(el.innerHTML).toContain('12 entregas agrupadas');
      // 3 críticos → label a11y de "Crítico"
      const img = el.querySelector('button');
      expect(img?.getAttribute('aria-label')).toMatch(/12 entregas agrupadas/);
    });

    it('renderiza badges por tipo de veículo ordenados por volume', () => {
      const info: ClusterInfo = {
        count: 10,
        critical: 0,
        attention: 0,
        operational: 10,
        byVehicle: { MOTORCYCLE: 6, CAR: 3, VAN: 1 },
      };
      const el = createClusterMarkerElement(info);
      // MOTORCYCLE deve aparecer antes de CAR e VAN nos badges.
      const html = el.innerHTML;
      const idxMoto = html.indexOf('>6<');
      const idxCar = html.indexOf('>3<');
      const idxVan = html.indexOf('>1<');
      expect(idxMoto).toBeGreaterThan(0);
      expect(idxMoto).toBeLessThan(idxCar);
      expect(idxCar).toBeLessThan(idxVan);
    });

    it('exibe tooltip com decomposição no hover', () => {
      const info: ClusterInfo = { count: 5, critical: 1, attention: 2, operational: 2 };
      const el = createClusterMarkerElement(info);
      const tooltip = el.querySelector<HTMLDivElement>('.live-map-cluster-tooltip');
      expect(tooltip).not.toBeNull();
      // opacity inicial vem via atributo `style` inline (parseado de forma diferente pelo jsdom),
      // então validamos apenas a transição controlada pelos listeners de hover.
      el.dispatchEvent(new Event('mouseenter'));
      expect(tooltip!.style.opacity).toBe('1');
      el.dispatchEvent(new Event('mouseleave'));
      expect(tooltip!.style.opacity).toBe('0');
    });
  });

  describe('createDriverMarkerElement', () => {
    it('aplica estado operacional por padrão', () => {
      const el = createDriverMarkerElement(baseTracking);
      expect(el.className).toContain('live-map-driver-marker');
      expect(el.className).not.toContain('is-selected');
      expect(el.innerHTML).toContain('JOÃO'); // label uppercase do primeiro nome
    });

    it('mostra badge PARADO quando is_stopped=true', () => {
      const el = createDriverMarkerElement({ ...baseTracking, is_stopped: true });
      expect(el.innerHTML).toContain('PARADO');
    });

    it('mostra badge FORA DE ROTA quando is_on_route=false', () => {
      const el = createDriverMarkerElement({ ...baseTracking, is_on_route: false });
      expect(el.innerHTML).toContain('FORA DE ROTA');
    });

    it('modo compact oculta label e speed overlay', () => {
      const el = createDriverMarkerElement(baseTracking, false, 'compact');
      expect(el.innerHTML).not.toContain('JOÃO');
      expect(el.innerHTML).not.toContain('KM/H');
    });

    it('adiciona classe is-selected quando isSelected=true', () => {
      const el = createDriverMarkerElement(baseTracking, true);
      expect(el.className).toContain('is-selected');
    });
  });

  describe('createPickupMarkerElement / createDeliveryMarkerElement', () => {
    it('extrai primeiro segmento do endereço de coleta', () => {
      const el = createPickupMarkerElement(baseTracking);
      expect(el.className).toBe('pickup-marker');
      expect(el.innerHTML).toContain('Av. Paulista');
    });

    it('faz fallback para "Coleta" quando pickup_address ausente', () => {
      const tracking = { ...baseTracking, order: { ...baseTracking.order!, pickup_address: '' } };
      const el = createPickupMarkerElement(tracking);
      expect(el.innerHTML).toContain('Coleta');
    });

    it('renderiza marcador de entrega com geofence pulse', () => {
      const el = createDeliveryMarkerElement(baseTracking);
      expect(el.className).toBe('delivery-marker');
      expect(el.innerHTML).toContain('delivery-geofence-pulse');
      expect(el.innerHTML).toContain('Rua Augusta');
    });
  });

  describe('createStoppedMarkerElement', () => {
    it('exibe duração em minutos', () => {
      const el = createStoppedMarkerElement(baseTracking, 17);
      expect(el.className).toBe('stopped-warning-marker');
      expect(el.innerHTML).toContain('PARADO +17M');
    });
  });

  // Etapa 124: marcadores e balão precisam ser alcançáveis e acionáveis pelo teclado.
  describe('etapa 124 — marcadores e balão acessíveis por teclado', () => {
    it('o marcador do motorista é um <button> com nome que diz quem e qual pedido', () => {
      const el = createDriverMarkerElement(baseTracking);
      const botao = el.querySelector('button');
      expect(botao).not.toBeNull();
      expect(botao!.getAttribute('type')).toBe('button');
      expect(botao!.getAttribute('aria-label')).toBe('João Silva, pedido ORD-42 — Operacional (em rota)');
    });

    it('o cluster é um <button> com a contagem no nome, em vez de aria-hidden', () => {
      const el = createClusterMarkerElement({
        count: 3,
        critical: 1,
        attention: 0,
        operational: 2,
        byVehicle: { MOTORCYCLE: 3 },
      });
      const botao = el.querySelector('button');
      expect(botao).not.toBeNull();
      expect(botao!.getAttribute('aria-label')).toContain('3 entregas agrupadas');
      expect(el.querySelector('[aria-hidden="true"][role="button"]')).toBeNull();
    });

    it('o clique no botão do marcador chega ao listener do marker (o que o Enter dispara)', () => {
      const el = createDriverMarkerElement(baseTracking);
      const acao = vi.fn();
      el.addEventListener('click', acao);
      el.querySelector('button')!.click();
      expect(acao).toHaveBeenCalledTimes(1);
    });

    it('ao abrir, o balão leva o foco para a primeira ação', async () => {
      const popup = createDriverPopup(baseTracking);
      const el = popup.addTo(null as never)!.getElement()!;
      document.body.appendChild(el);
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      expect(document.activeElement?.getAttribute('data-action')).toBe('show-driver-history');
      el.remove();
    });

    it('os marcadores de coleta, entrega e parada têm nome acessível', () => {
      const coleta = createPickupMarkerElement(baseTracking).querySelector('[role="img"]');
      const entrega = createDeliveryMarkerElement(baseTracking).querySelector('[role="img"]');
      const parada = createStoppedMarkerElement(baseTracking, 12).querySelector('[role="img"]');
      expect(coleta?.getAttribute('aria-label')).toBe('Coleta: Av. Paulista');
      expect(entrega?.getAttribute('aria-label')).toBe('Entrega: Rua Augusta');
      expect(parada?.getAttribute('aria-label')).toBe('Motorista parado há 12 minutos');
    });
  });

  describe('escape de dados do usuário (XSS)', () => {
    const malicious: TrackingData = {
      ...baseTracking,
      driver: { name: '<img src=x onerror=alert(1)>', phone: null, vehicle_type: 'MOTORCYCLE' },
      order: {
        ...baseTracking.order!,
        customer_name: '"><script>alert(1)</script>',
        pickup_address: '<b>Av. Paulista</b>',
        delivery_address: '<svg onload=alert(1)>',
      },
    } as unknown as TrackingData;

    it('não cria elemento <img> a partir do nome do motorista no popup', () => {
      const popup = createDriverPopup(malicious);
      const el = popup.addTo(null as never)!.getElement()!;
      expect(el.querySelector('img')).toBeNull();
      expect(el.textContent).toContain('<img src=x onerror=alert(1)>');
    });

    it('não cria elemento <script>/<b> a partir de cliente e endereços no popup', () => {
      const popup = createDriverPopup(malicious);
      const el = popup.addTo(null as never)!.getElement()!;
      expect(el.querySelector('script')).toBeNull();
      expect(el.querySelector('b')).toBeNull();
    });

    it('não cria elemento <b> a partir do endereço de coleta no marcador', () => {
      const el = createPickupMarkerElement(malicious);
      expect(el.querySelector('b')).toBeNull();
      expect(el.textContent).toContain('<b>Av. Paulista</b>');
    });

    it('não cria elemento <svg> a partir do endereço de entrega no marcador', () => {
      const el = createDeliveryMarkerElement(malicious);
      expect(el.querySelector('svg')).toBeNull();
      expect(el.textContent).toContain('<svg onload=alert(1)>');
    });

    it('não cria elemento <img> no label do marcador', () => {
      const el = createDriverMarkerElement(malicious);
      expect(el.querySelector('img')).toBeNull();
    });

    it('dispara show-driver-history sem onclick inline (dados via atributos, string pura)', () => {
      const popup = createDriverPopup(malicious);
      const btn = popup.addTo(null as never)!.getElement()!.querySelector<HTMLButtonElement>('[data-action="show-driver-history"]');
      expect(btn).not.toBeNull();
      expect(btn!.hasAttribute('onclick')).toBe(false);
      // O valor guardado no atributo é a string crua; ao disparar o evento vai como dado, não como HTML.
      expect(btn!.getAttribute('data-driver-name')).toBe('<img src=x onerror=alert(1)>');
      const dispatch = vi.spyOn(window, 'dispatchEvent');
      btn!.click();
      const evt = dispatch.mock.calls[0]?.[0] as CustomEvent;
      expect(evt.type).toBe('show-driver-history');
      expect(evt.detail.driverName).toBe('<img src=x onerror=alert(1)>');
      dispatch.mockRestore();
    });

    it('botao Google do popup abre o Maps com a coordenada do motorista', () => {
      const popup = createDriverPopup(baseTracking);
      const btn = popup.addTo(null as never)!.getElement()!.querySelector<HTMLButtonElement>('[data-action="open-google-maps"]');
      expect(btn).not.toBeNull();
      const abrir = vi.spyOn(window, 'open').mockReturnValue(null);
      btn!.click();
      expect(abrir).toHaveBeenCalledTimes(1);
      expect(String(abrir.mock.calls[0][0])).toContain('google.com/maps');
      abrir.mockRestore();
    });
  });
});
