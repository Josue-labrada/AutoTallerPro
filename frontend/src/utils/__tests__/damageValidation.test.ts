// Pruebas de CP-05 y CP-06 (US05, US06): validación de observaciones y fotos en el navegador.

import { describe, expect, it } from 'vitest';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_PHOTO_BYTES,
  validateDescription,
  validatePhoto,
} from '../damageValidation';

/** Crea un archivo con el tamaño y tipo indicados sin reservar memoria de más. */
function fakeFile(type: string, size: number, name = 'foto'): File {
  const file = new File([], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validatePhoto', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('acepta el tipo %s', (type) => {
    expect(validatePhoto(fakeFile(type, 1024))).toBeNull();
  });

  it.each(['text/plain', 'image/gif', 'application/pdf', ''])('rechaza el tipo "%s"', (type) => {
    expect(validatePhoto(fakeFile(type, 1024))).toBe('La foto debe ser JPG, PNG o WebP.');
  });

  it('acepta exactamente 5 MB y rechaza 5 MB + 1 byte (límite)', () => {
    expect(MAX_PHOTO_BYTES).toBe(5 * 1024 * 1024);
    expect(validatePhoto(fakeFile('image/png', MAX_PHOTO_BYTES))).toBeNull();
    expect(validatePhoto(fakeFile('image/png', MAX_PHOTO_BYTES + 1))).toBe(
      'La foto no puede pesar más de 5 MB.',
    );
  });

  it('revisa el tipo antes que el tamaño', () => {
    expect(validatePhoto(fakeFile('text/plain', MAX_PHOTO_BYTES + 1))).toBe(
      'La foto debe ser JPG, PNG o WebP.',
    );
  });
});

describe('validateDescription', () => {
  it('acepta una descripción normal', () => {
    expect(validateDescription('Rayón en la puerta')).toBeNull();
  });

  it('rechaza una descripción vacía o solo con espacios', () => {
    expect(validateDescription('')).toBe('Describe el daño.');
    expect(validateDescription('   \n ')).toBe('Describe el daño.');
  });

  it('acepta 300 caracteres y rechaza 301 (límite)', () => {
    expect(MAX_DESCRIPTION_LENGTH).toBe(300);
    expect(validateDescription('a'.repeat(300))).toBeNull();
    expect(validateDescription('a'.repeat(301))).toBe('La descripción admite máximo 300 caracteres.');
  });

  it('no cuenta los espacios de los extremos para el límite', () => {
    expect(validateDescription('  ' + 'a'.repeat(300) + '  ')).toBeNull();
  });
});
