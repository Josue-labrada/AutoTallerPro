// Pruebas de US20 (validaciones de calidad): reglas de correo, nombre y contraseña.

import { describe, expect, it } from 'vitest';
import { checkEmail, checkName, checkNewPassword } from '../../src/modules/auth/auth.validation.js';

describe('checkEmail', () => {
  it('acepta un correo válido y lo normaliza (sin espacios y en minúsculas)', () => {
    expect(checkEmail('  Juan.Perez@Taller.MX ')).toEqual({ ok: true, value: 'juan.perez@taller.mx' });
  });

  it.each(['', 'sin-arroba.com', 'a@b', 'a b@c.com', '@dominio.com', 'usuario@'])(
    'rechaza el correo inválido "%s"',
    (email) => {
      expect(checkEmail(email).ok).toBe(false);
    },
  );

  it.each([undefined, null, 123, {}, ['a@b.com']])('rechaza valores que no son texto (%s)', (value) => {
    expect(checkEmail(value).ok).toBe(false);
  });

  it('acepta un correo de 254 caracteres y rechaza uno de 255 (límite)', () => {
    const domain = '@taller.mx';
    const at254 = 'a'.repeat(254 - domain.length) + domain;
    expect(at254).toHaveLength(254);
    expect(checkEmail(at254).ok).toBe(true);
    expect(checkEmail('a' + at254).ok).toBe(false);
  });

  it('devuelve un mensaje para mostrar al usuario', () => {
    expect(checkEmail('malo')).toEqual({ ok: false, message: 'Escribe un correo electrónico válido.' });
  });
});

describe('checkName', () => {
  it('acepta un nombre válido y quita espacios sobrantes', () => {
    expect(checkName('  Ana López ')).toEqual({ ok: true, value: 'Ana López' });
  });

  it('rechaza nombres vacíos o solo con espacios', () => {
    expect(checkName('').ok).toBe(false);
    expect(checkName('    ').ok).toBe(false);
  });

  it('rechaza valores que no son texto', () => {
    expect(checkName(undefined).ok).toBe(false);
    expect(checkName(42).ok).toBe(false);
  });

  it('acepta 100 caracteres y rechaza 101 (límite)', () => {
    expect(checkName('a'.repeat(100)).ok).toBe(true);
    expect(checkName('a'.repeat(101)).ok).toBe(false);
  });
});

describe('checkNewPassword', () => {
  it('acepta 8 y 128 caracteres (límites válidos)', () => {
    expect(checkNewPassword('a'.repeat(8))).toEqual({ ok: true, value: 'a'.repeat(8) });
    expect(checkNewPassword('a'.repeat(128)).ok).toBe(true);
  });

  it('rechaza 7 y 129 caracteres (límites inválidos)', () => {
    expect(checkNewPassword('a'.repeat(7)).ok).toBe(false);
    expect(checkNewPassword('a'.repeat(129)).ok).toBe(false);
  });

  it('no recorta la contraseña: los espacios cuentan', () => {
    expect(checkNewPassword(' clave12 ')).toEqual({ ok: true, value: ' clave12 ' });
  });

  it('rechaza valores que no son texto', () => {
    expect(checkNewPassword(12345678).ok).toBe(false);
    expect(checkNewPassword(null).ok).toBe(false);
  });
});
