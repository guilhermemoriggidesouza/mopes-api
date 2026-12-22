import { BadRequestException } from '@nestjs/common';

/**
 * Normaliza a data de aniversário para AAAA-MM-DD (formato que o Postgres aceita).
 * Aceita AAAA-MM-DD ou DD/MM/AAAA (como as telas mostram).
 * Vazio vira null. Data inexistente (ex.: 31/02) ou em outro formato gera 400.
 */
export function normalizeBirthday(value: unknown): string | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const text = String(value).trim();
  let day: number, month: number, year: number;

  let match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (match) {
    [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
    if (!match) {
      throw new BadRequestException('INVALIDBIRTHDAY');
    }
    [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  const exists =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  if (!exists || year < 1900 || date.getTime() > Date.now()) {
    throw new BadRequestException('INVALIDBIRTHDAY');
  }

  return date.toISOString().slice(0, 10);
}
