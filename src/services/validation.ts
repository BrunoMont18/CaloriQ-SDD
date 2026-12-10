import { ItemRefeicao, OrigemRefeicao, TipoRefeicao } from '../types/domain';

export const TIPOS_REFEICAO: readonly TipoRefeicao[] = [
  'Café da manhã',
  'Almoço',
  'Jantar',
  'Lanche',
];

export const ORIGENS_REFEICAO: readonly OrigemRefeicao[] = ['manual', 'ia', 'demo'];

export class ValidationError extends Error {
  public readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export function assertNonNegativeNumber(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(`O campo "${fieldLabel}" deve ser um número válido.`);
  }
  if (value < 0) {
    throw new ValidationError(`O campo "${fieldLabel}" não pode ser negativo.`);
  }
  return Math.round(value * 100) / 100;
}

export function assertNonEmptyString(value: unknown, fieldLabel: string, maxLength = 120): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`O campo "${fieldLabel}" é obrigatório.`);
  }
  return value.trim().slice(0, maxLength);
}

export function normalizeDateString(value?: unknown): string {
  if (value === undefined || value === null || value === '') {
    return getLocalTodayDate();
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    throw new ValidationError('A data deve estar no formato AAAA-MM-DD.');
  }
  return value.trim();
}

export function getLocalTodayDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalCurrentTime(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function validateTipoRefeicao(value: unknown): TipoRefeicao {
  if (typeof value !== 'string' || !TIPOS_REFEICAO.includes(value as TipoRefeicao)) {
    throw new ValidationError(
      `O tipo da refeição deve ser um de: ${TIPOS_REFEICAO.join(', ')}.`
    );
  }
  return value as TipoRefeicao;
}

export function validateOrigemRefeicao(value: unknown): OrigemRefeicao {
  if (value === undefined || value === null || value === '') {
    return 'manual';
  }
  if (typeof value !== 'string' || !ORIGENS_REFEICAO.includes(value as OrigemRefeicao)) {
    return 'manual';
  }
  return value as OrigemRefeicao;
}

export function sanitizeMealItems(rawItems: unknown): ItemRefeicao[] {
  if (rawItems === undefined || rawItems === null) {
    return [];
  }
  if (!Array.isArray(rawItems)) {
    throw new ValidationError('Os itens da refeição devem estar em uma lista.');
  }
  return rawItems.map((item, idx) => {
    if (typeof item !== 'object' || item === null) {
      throw new ValidationError(`Item ${idx + 1} da refeição é inválido.`);
    }
    const obj = item as Record<string, unknown>;
    return {
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `item-${idx + 1}`,
      nome: assertNonEmptyString(obj.nome, `nome do item ${idx + 1}`, 80),
      porcao:
        typeof obj.porcao === 'string' && obj.porcao.trim()
          ? obj.porcao.trim().slice(0, 60)
          : '1 porção',
      quantidade:
        obj.quantidade === undefined
          ? 1
          : assertNonNegativeNumber(obj.quantidade, `quantidade do item ${idx + 1}`),
      calorias: assertNonNegativeNumber(obj.calorias, `calorias do item ${idx + 1}`),
      proteinasG: assertNonNegativeNumber(obj.proteinasG, `proteínas do item ${idx + 1}`),
      carboidratosG: assertNonNegativeNumber(
        obj.carboidratosG,
        `carboidratos do item ${idx + 1}`
      ),
      gordurasG: assertNonNegativeNumber(obj.gordurasG, `gorduras do item ${idx + 1}`),
    };
  });
}
