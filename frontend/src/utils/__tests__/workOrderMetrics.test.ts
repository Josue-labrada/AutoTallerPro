import { describe, expect, it } from 'vitest';
import { countActiveOrders, sharePercent } from '../workOrderMetrics';

describe('countActiveOrders', () => {
  it('suma las órdenes de los cuatro estados', () => {
    expect(
      countActiveOrders({ EN_RECEPCION: 3, EN_DIAGNOSTICO: 2, EN_REPARACION: 4, LISTO_PARA_ENTREGA: 1 }),
    ).toBe(10);
  });

  it('devuelve 0 cuando no hay órdenes', () => {
    expect(
      countActiveOrders({ EN_RECEPCION: 0, EN_DIAGNOSTICO: 0, EN_REPARACION: 0, LISTO_PARA_ENTREGA: 0 }),
    ).toBe(0);
  });
});

describe('sharePercent', () => {
  it('calcula el porcentaje redondeado', () => {
    expect(sharePercent(1, 4)).toBe(25);
    expect(sharePercent(1, 3)).toBe(33);
    expect(sharePercent(2, 3)).toBe(67);
    expect(sharePercent(5, 5)).toBe(100);
  });

  it('devuelve 0 si el total o la parte son 0 o negativos', () => {
    expect(sharePercent(3, 0)).toBe(0);
    expect(sharePercent(0, 10)).toBe(0);
    expect(sharePercent(-2, 10)).toBe(0);
    expect(sharePercent(2, -10)).toBe(0);
  });
});
