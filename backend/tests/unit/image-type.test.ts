// Pruebas de CP-06 (US06): detección del tipo REAL de imagen por su firma de bytes.

import { describe, expect, it } from 'vitest';
import { detectImage } from '../../src/modules/damages/image-type.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x24, 0x00, 0x00, 0x00]),
  Buffer.from('WEBPVP8 ', 'ascii'),
]);

describe('detectImage: imágenes válidas', () => {
  it('reconoce un JPEG', () => {
    expect(detectImage(JPEG)).toEqual({ contentType: 'image/jpeg', extension: 'jpg' });
  });

  it('reconoce un PNG', () => {
    expect(detectImage(PNG)).toEqual({ contentType: 'image/png', extension: 'png' });
  });

  it('reconoce un WebP', () => {
    expect(detectImage(WEBP)).toEqual({ contentType: 'image/webp', extension: 'webp' });
  });

  it('acepta la firma mínima exacta de cada formato (límite)', () => {
    expect(detectImage(JPEG.subarray(0, 3))?.extension).toBe('jpg');
    expect(detectImage(PNG.subarray(0, 8))?.extension).toBe('png');
    expect(detectImage(WEBP.subarray(0, 12))?.extension).toBe('webp');
  });
});

describe('detectImage: archivos inválidos', () => {
  it('rechaza un archivo de texto aunque se llame .png', () => {
    expect(detectImage(Buffer.from('esto no es una imagen', 'utf8'))).toBeNull();
  });

  it('rechaza un archivo vacío', () => {
    expect(detectImage(Buffer.alloc(0))).toBeNull();
  });

  it('rechaza firmas incompletas (un byte menos que el mínimo)', () => {
    expect(detectImage(JPEG.subarray(0, 2))).toBeNull();
    expect(detectImage(PNG.subarray(0, 7))).toBeNull();
    expect(detectImage(WEBP.subarray(0, 11))).toBeNull();
  });

  it('rechaza un PNG con un byte de la firma alterado', () => {
    const broken = Buffer.from(PNG);
    broken[7] = 0x00;
    expect(detectImage(broken)).toBeNull();
  });

  it('rechaza un RIFF que no es WebP (por ejemplo, un WAV)', () => {
    const wav = Buffer.concat([Buffer.from('RIFF', 'ascii'), Buffer.alloc(4), Buffer.from('WAVE', 'ascii')]);
    expect(detectImage(wav)).toBeNull();
  });

  it('rechaza formatos no permitidos como GIF y PDF', () => {
    expect(detectImage(Buffer.from('GIF89a', 'ascii'))).toBeNull();
    expect(detectImage(Buffer.from('%PDF-1.7', 'ascii'))).toBeNull();
  });
});
