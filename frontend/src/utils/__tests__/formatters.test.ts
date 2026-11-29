import { describe, expect, it } from 'vitest';
import { formatDateTime, formatLongDate, formatNumber, formatRelativeTime } from '../formatters';

const NOW = new Date(2026, 10, 28, 12, 0, 0); // sábado 28 de noviembre de 2026, 12:00 (hora local)
const secondsAgo = (s: number) => new Date(NOW.getTime() - s * 1000);

describe('formatNumber', () => {
  it('usa separador de miles de es-MX', () => {
    expect(formatNumber(1234567)).toBe('1,234,567');
    expect(formatNumber(0)).toBe('0');
  });
});

describe('formatLongDate', () => {
  it('muestra día de la semana, día, mes y año, con la primera letra en mayúscula', () => {
    expect(formatLongDate(NOW)).toBe('Sábado, 28 de noviembre de 2026');
  });
});

describe('formatDateTime', () => {
  it('incluye la fecha y la hora', () => {
    const text = formatDateTime(NOW);
    expect(text).toContain('28 nov 2026');
    expect(text).toMatch(/12:00/);
  });
});

describe('formatRelativeTime', () => {
  it('usa segundos por debajo de un minuto', () => {
    expect(formatRelativeTime(NOW, NOW)).toBe('ahora');
    expect(formatRelativeTime(secondsAgo(30), NOW)).toBe('hace 30 segundos');
  });

  it('usa minutos entre 1 minuto y 1 hora (límites)', () => {
    expect(formatRelativeTime(secondsAgo(60), NOW)).toBe('hace 1 minuto');
    expect(formatRelativeTime(secondsAgo(5 * 60), NOW)).toBe('hace 5 minutos');
  });

  it('usa horas entre 1 hora y 1 día', () => {
    expect(formatRelativeTime(secondsAgo(3600), NOW)).toBe('hace 1 hora');
    expect(formatRelativeTime(secondsAgo(3 * 3600), NOW)).toBe('hace 3 horas');
  });

  it('usa días a partir de 24 horas', () => {
    expect(formatRelativeTime(secondsAgo(86_400), NOW)).toBe('ayer');
    expect(formatRelativeTime(secondsAgo(3 * 86_400), NOW)).toBe('hace 3 días');
  });

  it('también describe fechas futuras', () => {
    expect(formatRelativeTime(new Date(NOW.getTime() + 86_400 * 1000), NOW)).toBe('mañana');
  });
});
