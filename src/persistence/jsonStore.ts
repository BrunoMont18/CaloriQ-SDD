import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  CaloriQDatabase,
  ItemRefeicao,
  MetaNutricional,
  OrigemRefeicao,
  Refeicao,
  RegistroAgua,
  ResumoHidratacaoDiario,
  TipoRefeicao,
  Usuario,
} from '../types/domain';
import {
  assertNonEmptyString,
  assertNonNegativeNumber,
  getLocalCurrentTime,
  getLocalTodayDate,
  normalizeDateString,
  sanitizeMealItems,
  ValidationError,
  validateOrigemRefeicao,
  validateTipoRefeicao,
} from '../services/validation';

export interface CreateMealInput {
  nome: string;
  tipo: TipoRefeicao;
  data?: string;
  horario?: string;
  porcoes: number;
  calorias: number;
  proteinasG: number;
  carboidratosG: number;
  gordurasG: number;
  itens?: ItemRefeicao[];
  origem?: OrigemRefeicao;
  observacoes?: string;
}

export type UpdateMealInput = Partial<CreateMealInput>;

export interface UpdateProfileInput {
  nome?: string;
  pesoKg?: number;
  avatar?: string;
}

export interface UpdateGoalsInput {
  calorias?: number;
  proteinasG?: number;
  carboidratosG?: number;
  gordurasG?: number;
  aguaMl?: number;
}

export interface WaterEntryInput {
  quantidadeMl: number;
  data?: string;
  modo?: 'adicionar' | 'definir';
}

function createDefaultDatabase(): CaloriQDatabase {
  const nowIso = new Date().toISOString();
  const today = getLocalTodayDate();

  return {
    usuario: {
      id: 'user-local-1',
      nome: 'Visitante CaloriQ',
      pesoKg: 70,
      avatar: '🥗',
      atualizadoEm: nowIso,
    },
    metaNutricional: {
      id: 'goal-default-1',
      calorias: 2000,
      proteinasG: 140,
      carboidratosG: 220,
      gordurasG: 65,
      aguaMl: 2500,
      atualizadoEm: nowIso,
    },
    refeicoes: [
      {
        id: 'meal-seed-1',
        nome: 'Aveia com banana e iogurte natural',
        tipo: 'Café da manhã',
        data: today,
        horario: '08:00',
        porcoes: 1,
        calorias: 340,
        proteinasG: 16,
        carboidratosG: 54,
        gordurasG: 7,
        itens: [
          {
            id: 'item-seed-1',
            nome: 'Aveia em flocos',
            porcao: '40 g',
            quantidade: 1,
            calorias: 150,
            proteinasG: 5,
            carboidratosG: 27,
            gordurasG: 3,
          },
          {
            id: 'item-seed-2',
            nome: 'Banana prata',
            porcao: '1 unidade média',
            quantidade: 1,
            calorias: 90,
            proteinasG: 1,
            carboidratosG: 23,
            gordurasG: 0,
          },
          {
            id: 'item-seed-3',
            nome: 'Iogurte natural integral',
            porcao: '170 g',
            quantidade: 1,
            calorias: 100,
            proteinasG: 10,
            carboidratosG: 4,
            gordurasG: 4,
          },
        ],
        origem: 'manual',
        observacoes: 'Exemplo inicial registrado no diário.',
        criadoEm: nowIso,
        atualizadoEm: nowIso,
      },
    ],
    registrosAgua: [
      {
        id: 'water-seed-1',
        data: today,
        quantidadeMl: 500,
        horario: '08:30',
        criadoEm: nowIso,
      },
    ],
  };
}

export class JsonCaloriQStore {
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(filePath?: string) {
    this.filePath =
      filePath ??
      process.env.DATA_FILE ??
      path.resolve(process.cwd(), 'data', 'caloriq-db.json');
  }

  private async ensureInitialized(): Promise<CaloriQDatabase> {
    try {
      const content = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(content) as Partial<CaloriQDatabase>;
      const defaults = createDefaultDatabase();

      return {
        usuario: parsed.usuario ?? defaults.usuario,
        metaNutricional: parsed.metaNutricional ?? defaults.metaNutricional,
        refeicoes: Array.isArray(parsed.refeicoes) ? parsed.refeicoes : [],
        registrosAgua: Array.isArray(parsed.registrosAgua) ? parsed.registrosAgua : [],
      };
    } catch (err) {
      const nodeErr = err as NodeJS.ErrnoException;
      if (nodeErr.code === 'ENOENT') {
        const initial = createDefaultDatabase();
        await this.persistAtomic(initial);
        return initial;
      }
      throw err;
    }
  }

  private async persistAtomic(db: CaloriQDatabase): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    await fs.rename(tmpPath, this.filePath);
  }

  private withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(operation);
    this.writeQueue = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }

  async getProfile(): Promise<Usuario> {
    const db = await this.ensureInitialized();
    return db.usuario;
  }

  async updateProfile(input: UpdateProfileInput): Promise<Usuario> {
    return this.withWriteLock(async () => {
      const db = await this.ensureInitialized();
      const updated: Usuario = {
        ...db.usuario,
        nome:
          input.nome !== undefined
            ? assertNonEmptyString(input.nome, 'nome', 80)
            : db.usuario.nome,
        pesoKg:
          input.pesoKg !== undefined
            ? assertNonNegativeNumber(input.pesoKg, 'peso (kg)')
            : db.usuario.pesoKg,
        avatar:
          input.avatar !== undefined
            ? assertNonEmptyString(input.avatar, 'avatar', 200000)
            : db.usuario.avatar,
        atualizadoEm: new Date().toISOString(),
      };
      db.usuario = updated;
      await this.persistAtomic(db);
      return updated;
    });
  }

  async getGoals(): Promise<MetaNutricional> {
    const db = await this.ensureInitialized();
    return db.metaNutricional;
  }

  async updateGoals(input: UpdateGoalsInput): Promise<MetaNutricional> {
    return this.withWriteLock(async () => {
      const db = await this.ensureInitialized();
      const updated: MetaNutricional = {
        ...db.metaNutricional,
        calorias:
          input.calorias !== undefined
            ? assertNonNegativeNumber(input.calorias, 'meta de calorias')
            : db.metaNutricional.calorias,
        proteinasG:
          input.proteinasG !== undefined
            ? assertNonNegativeNumber(input.proteinasG, 'meta de proteínas')
            : db.metaNutricional.proteinasG,
        carboidratosG:
          input.carboidratosG !== undefined
            ? assertNonNegativeNumber(input.carboidratosG, 'meta de carboidratos')
            : db.metaNutricional.carboidratosG,
        gordurasG:
          input.gordurasG !== undefined
            ? assertNonNegativeNumber(input.gordurasG, 'meta de gorduras')
            : db.metaNutricional.gordurasG,
        aguaMl:
          input.aguaMl !== undefined
            ? assertNonNegativeNumber(input.aguaMl, 'meta de água (ml)')
            : db.metaNutricional.aguaMl,
        atualizadoEm: new Date().toISOString(),
      };
      db.metaNutricional = updated;
      await this.persistAtomic(db);
      return updated;
    });
  }

  async listMeals(dateFilter?: string): Promise<Refeicao[]> {
    const db = await this.ensureInitialized();
    const meals = dateFilter
      ? db.refeicoes.filter((m) => m.data === normalizeDateString(dateFilter))
      : db.refeicoes;

    return [...meals].sort((a, b) => {
      if (a.data !== b.data) return b.data.localeCompare(a.data);
      return a.horario.localeCompare(b.horario);
    });
  }

  async getMealById(id: string): Promise<Refeicao | undefined> {
    const db = await this.ensureInitialized();
    return db.refeicoes.find((m) => m.id === id);
  }

  async createMeal(input: CreateMealInput): Promise<Refeicao> {
    return this.withWriteLock(async () => {
      const db = await this.ensureInitialized();
      const nowIso = new Date().toISOString();

      const meal: Refeicao = {
        id: `meal-${crypto.randomUUID()}`,
        nome: assertNonEmptyString(input.nome, 'nome da refeição', 100),
        tipo: validateTipoRefeicao(input.tipo),
        data: normalizeDateString(input.data),
        horario:
          typeof input.horario === 'string' && /^\d{2}:\d{2}$/.test(input.horario.trim())
            ? input.horario.trim()
            : getLocalCurrentTime(),
        porcoes: assertNonNegativeNumber(input.porcoes, 'porções'),
        calorias: assertNonNegativeNumber(input.calorias, 'calorias'),
        proteinasG: assertNonNegativeNumber(input.proteinasG, 'proteínas'),
        carboidratosG: assertNonNegativeNumber(input.carboidratosG, 'carboidratos'),
        gordurasG: assertNonNegativeNumber(input.gordurasG, 'gorduras'),
        itens: sanitizeMealItems(input.itens),
        origem: validateOrigemRefeicao(input.origem),
        observacoes:
          typeof input.observacoes === 'string' && input.observacoes.trim()
            ? input.observacoes.trim().slice(0, 300)
            : undefined,
        criadoEm: nowIso,
        atualizadoEm: nowIso,
      };

      db.refeicoes.push(meal);
      await this.persistAtomic(db);
      return meal;
    });
  }

  async updateMeal(id: string, input: UpdateMealInput): Promise<Refeicao | null> {
    return this.withWriteLock(async () => {
      const db = await this.ensureInitialized();
      const idx = db.refeicoes.findIndex((m) => m.id === id);
      if (idx === -1) return null;

      const current = db.refeicoes[idx];
      const updated: Refeicao = {
        ...current,
        nome:
          input.nome !== undefined
            ? assertNonEmptyString(input.nome, 'nome da refeição', 100)
            : current.nome,
        tipo: input.tipo !== undefined ? validateTipoRefeicao(input.tipo) : current.tipo,
        data: input.data !== undefined ? normalizeDateString(input.data) : current.data,
        horario:
          input.horario !== undefined &&
          typeof input.horario === 'string' &&
          /^\d{2}:\d{2}$/.test(input.horario.trim())
            ? input.horario.trim()
            : current.horario,
        porcoes:
          input.porcoes !== undefined
            ? assertNonNegativeNumber(input.porcoes, 'porções')
            : current.porcoes,
        calorias:
          input.calorias !== undefined
            ? assertNonNegativeNumber(input.calorias, 'calorias')
            : current.calorias,
        proteinasG:
          input.proteinasG !== undefined
            ? assertNonNegativeNumber(input.proteinasG, 'proteínas')
            : current.proteinasG,
        carboidratosG:
          input.carboidratosG !== undefined
            ? assertNonNegativeNumber(input.carboidratosG, 'carboidratos')
            : current.carboidratosG,
        gordurasG:
          input.gordurasG !== undefined
            ? assertNonNegativeNumber(input.gordurasG, 'gorduras')
            : current.gordurasG,
        itens:
          input.itens !== undefined ? sanitizeMealItems(input.itens) : current.itens,
        observacoes:
          input.observacoes !== undefined
            ? typeof input.observacoes === 'string' && input.observacoes.trim()
              ? input.observacoes.trim().slice(0, 300)
              : undefined
            : current.observacoes,
        atualizadoEm: new Date().toISOString(),
      };

      db.refeicoes[idx] = updated;
      await this.persistAtomic(db);
      return updated;
    });
  }

  async deleteMeal(id: string): Promise<boolean> {
    return this.withWriteLock(async () => {
      const db = await this.ensureInitialized();
      const before = db.refeicoes.length;
      db.refeicoes = db.refeicoes.filter((m) => m.id !== id);
      if (db.refeicoes.length === before) return false;
      await this.persistAtomic(db);
      return true;
    });
  }

  async getWaterSummary(dateFilter?: string): Promise<ResumoHidratacaoDiario> {
    const db = await this.ensureInitialized();
    const targetDate = normalizeDateString(dateFilter);
    const registros = db.registrosAgua.filter((r) => r.data === targetDate);
    const totalMl = Math.max(
      0,
      registros.reduce((sum, item) => sum + item.quantidadeMl, 0)
    );
    const metaMl = db.metaNutricional.aguaMl;
    const percentual = metaMl > 0 ? Math.min(100, Math.round((totalMl / metaMl) * 100)) : 0;

    return {
      data: targetDate,
      totalMl,
      metaMl,
      percentual,
      registros,
    };
  }

  async recordWater(input: WaterEntryInput): Promise<ResumoHidratacaoDiario> {
    return this.withWriteLock(async () => {
      const db = await this.ensureInitialized();
      const targetDate = normalizeDateString(input.data);
      const modo = input.modo ?? 'adicionar';

      if (typeof input.quantidadeMl !== 'number' || !Number.isFinite(input.quantidadeMl)) {
        throw new ValidationError('A quantidade de água (ml) deve ser um número válido.');
      }

      const nowIso = new Date().toISOString();
      const currentTotal = db.registrosAgua
        .filter((r) => r.data === targetDate)
        .reduce((sum, r) => sum + r.quantidadeMl, 0);

      if (modo === 'definir') {
        const targetTotal = assertNonNegativeNumber(input.quantidadeMl, 'quantidade de água (ml)');
        db.registrosAgua = db.registrosAgua.filter((r) => r.data !== targetDate);
        if (targetTotal > 0) {
          db.registrosAgua.push({
            id: `water-${crypto.randomUUID()}`,
            data: targetDate,
            quantidadeMl: Math.round(targetTotal),
            horario: getLocalCurrentTime(),
            criadoEm: nowIso,
          });
        }
      } else {
        const delta = Math.round(input.quantidadeMl);
        const nextTotal = currentTotal + delta;
        if (nextTotal < 0) {
          throw new ValidationError('O total diário de água não pode ficar negativo.');
        }
        if (delta !== 0) {
          db.registrosAgua.push({
            id: `water-${crypto.randomUUID()}`,
            data: targetDate,
            quantidadeMl: delta,
            horario: getLocalCurrentTime(),
            criadoEm: nowIso,
          });
        }
      }

      await this.persistAtomic(db);

      const registros = db.registrosAgua.filter((r) => r.data === targetDate);
      const totalMl = Math.max(
        0,
        registros.reduce((sum, item) => sum + item.quantidadeMl, 0)
      );
      const metaMl = db.metaNutricional.aguaMl;
      const percentual = metaMl > 0 ? Math.min(100, Math.round((totalMl / metaMl) * 100)) : 0;

      return {
        data: targetDate,
        totalMl,
        metaMl,
        percentual,
        registros,
      };
    });
  }
}
