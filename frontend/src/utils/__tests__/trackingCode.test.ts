import { describe, expect, it } from 'vitest';
import { isValidTrackingCode, normalizeTrackingCode } from '../trackingCode';

describe('normalizeTrackingCode', () => {
  it('quita espacios extremos y convierte a mayúsculas', () => {
    expect(normalizeTrackingCode('  atp-abcd-2345 ')).toBe('ATP-ABCD-2345');
  });
});

describe('isValidTrackingCode', () => {
  it.each(['ATP-ABCD-2345', 'atp-wxyz-9876', ' ATP-HJKM-NPQR '])('acepta "%s"', (code) => {
    expect(isValidTrackingCode(code)).toBe(true);
  });

  it.each([
    ['', 'vacío'],
    ['ATP-ABCD-234', 'bloque corto'],
    ['ATP-ABCD-23456', 'bloque largo'],
    ['XYZ-ABCD-2345', 'prefijo distinto'],
    ['ATPABCD2345', 'sin guiones'],
    ['ATP-ABCI-2345', 'letra I (ambigua)'],
    ['ATP-ABCL-2345', 'letra L (ambigua)'],
    ['ATP-ABCO-2345', 'letra O (ambigua)'],
    ['ATP-ABCD-2301', 'dígitos 0 y 1 (ambiguos)'],
    ['JAL-1234', 'una placa'],
  ])('rechaza "%s" (%s)', (code) => {
    expect(isValidTrackingCode(code)).toBe(false);
  });
});
