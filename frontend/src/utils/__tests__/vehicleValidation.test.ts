import { describe, expect, it } from 'vitest';
import type { VehicleFormValues } from '../../types/vehicle';
import {
  EMPTY_VEHICLE_FORM,
  normalizePlate,
  todayIsoDate,
  validateVehicleForm,
} from '../vehicleValidation';

const NOW = new Date(2026, 10, 28); // 28 de noviembre de 2026 (hora local)

function form(overrides: Partial<VehicleFormValues> = {}): VehicleFormValues {
  return {
    plate: 'JAL-1234',
    brand: 'Nissan',
    model: 'Versa',
    year: '2020',
    mileage: '62000',
    receptionDate: '2026-11-28',
    notes: '',
    ...overrides,
  };
}

describe('todayIsoDate y normalizePlate', () => {
  it('devuelve la fecha local en formato AAAA-MM-DD con ceros a la izquierda', () => {
    expect(todayIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(todayIsoDate(NOW)).toBe('2026-11-28');
  });

  it('normaliza la placa quitando espacios extremos y en mayúsculas', () => {
    expect(normalizePlate('  jal-1234 ')).toBe('JAL-1234');
  });
});

describe('validateVehicleForm', () => {
  it('un formulario válido no tiene errores', () => {
    expect(validateVehicleForm(form(), NOW)).toEqual({});
  });

  it('el formulario vacío marca todos los campos obligatorios', () => {
    const errors = validateVehicleForm(EMPTY_VEHICLE_FORM, NOW);
    expect(Object.keys(errors).sort()).toEqual(
      ['brand', 'mileage', 'model', 'plate', 'receptionDate', 'year'].sort(),
    );
  });

  describe('placa', () => {
    it.each(['ABC1', 'jal-1234', 'A1B2C3D4E5', 'ABC 123'])('acepta "%s"', (plate) => {
      expect(validateVehicleForm(form({ plate }), NOW).plate).toBeUndefined();
    });

    it.each(['ABC', 'A1B2C3D4E5F', '-ABC123', 'ABC_123', ''])('rechaza "%s"', (plate) => {
      expect(validateVehicleForm(form({ plate }), NOW).plate).toBeDefined();
    });
  });

  describe('marca y modelo', () => {
    it('rechazan valores vacíos o solo con espacios', () => {
      const errors = validateVehicleForm(form({ brand: '  ', model: '' }), NOW);
      expect(errors.brand).toBe('La marca es obligatoria.');
      expect(errors.model).toBe('El modelo es obligatorio.');
    });

    it('aceptan 50 caracteres y rechazan 51 (límite)', () => {
      expect(validateVehicleForm(form({ brand: 'a'.repeat(50), model: 'b'.repeat(50) }), NOW)).toEqual({});
      const errors = validateVehicleForm(form({ brand: 'a'.repeat(51), model: 'b'.repeat(51) }), NOW);
      expect(errors.brand).toBe('Máximo 50 caracteres.');
      expect(errors.model).toBe('Máximo 50 caracteres.');
    });
  });

  describe('año', () => {
    it('acepta 1950 y el año siguiente al actual (límites)', () => {
      expect(validateVehicleForm(form({ year: '1950' }), NOW).year).toBeUndefined();
      expect(validateVehicleForm(form({ year: '2027' }), NOW).year).toBeUndefined();
    });

    it.each(['1949', '2028', '2020.5', 'abc', ' '])('rechaza "%s"', (year) => {
      expect(validateVehicleForm(form({ year }), NOW).year).toBe('El año debe estar entre 1950 y 2027.');
    });
  });

  describe('kilometraje', () => {
    it('acepta 0 y 2,000,000 (límites)', () => {
      expect(validateVehicleForm(form({ mileage: '0' }), NOW).mileage).toBeUndefined();
      expect(validateVehicleForm(form({ mileage: '2000000' }), NOW).mileage).toBeUndefined();
    });

    it.each(['-1', '2000001', '10.5', 'mucho', ''])('rechaza "%s"', (mileage) => {
      expect(validateVehicleForm(form({ mileage }), NOW).mileage).toBeDefined();
    });
  });

  describe('fecha de recepción', () => {
    it('acepta hoy y fechas pasadas', () => {
      expect(validateVehicleForm(form({ receptionDate: '2026-11-28' }), NOW).receptionDate).toBeUndefined();
      expect(validateVehicleForm(form({ receptionDate: '2025-01-10' }), NOW).receptionDate).toBeUndefined();
    });

    it('rechaza fechas futuras y vacías', () => {
      expect(validateVehicleForm(form({ receptionDate: '2026-11-29' }), NOW).receptionDate).toBe(
        'La fecha no puede ser futura.',
      );
      expect(validateVehicleForm(form({ receptionDate: '' }), NOW).receptionDate).toBe(
        'La fecha de recepción es obligatoria.',
      );
    });
  });

  it('las notas admiten 500 caracteres y rechazan 501 (límite)', () => {
    expect(validateVehicleForm(form({ notes: 'n'.repeat(500) }), NOW).notes).toBeUndefined();
    expect(validateVehicleForm(form({ notes: 'n'.repeat(501) }), NOW).notes).toBe('Máximo 500 caracteres.');
  });
});
