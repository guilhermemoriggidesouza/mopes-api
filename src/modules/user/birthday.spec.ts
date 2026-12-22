import { BadRequestException } from '@nestjs/common';
import { normalizeBirthday } from './birthday';

describe('normalizeBirthday', () => {
  it('converte DD/MM/AAAA para AAAA-MM-DD', () => {
    expect(normalizeBirthday('13/01/1999')).toBe('1999-01-13');
    expect(normalizeBirthday('1/2/2000')).toBe('2000-02-01');
  });

  it('mantém AAAA-MM-DD', () => {
    expect(normalizeBirthday('1999-01-13')).toBe('1999-01-13');
  });

  it('vazio vira null', () => {
    expect(normalizeBirthday(undefined)).toBeNull();
    expect(normalizeBirthday(null)).toBeNull();
    expect(normalizeBirthday('')).toBeNull();
  });

  it.each([
    '31/02/2000',
    '01/13/1999',
    '1999-13-01',
    'ontem',
    '13-01-1999',
    '01/01/1850',
    '01/01/2999',
  ])('recusa %s', (value) => {
    expect(() => normalizeBirthday(value)).toThrow(BadRequestException);
  });
});
