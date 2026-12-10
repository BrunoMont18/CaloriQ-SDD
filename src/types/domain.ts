export type TipoRefeicao = 'Café da manhã' | 'Almoço' | 'Jantar' | 'Lanche';

export type OrigemRefeicao = 'manual' | 'ia' | 'demo';

export interface Usuario {
  id: string;
  nome: string;
  pesoKg: number;
  avatar: string;
  atualizadoEm: string;
}

export interface MetaNutricional {
  id: string;
  calorias: number;
  proteinasG: number;
  carboidratosG: number;
  gordurasG: number;
  aguaMl: number;
  atualizadoEm: string;
}

export interface ItemRefeicao {
  id: string;
  nome: string;
  porcao: string;
  quantidade: number;
  calorias: number;
  proteinasG: number;
  carboidratosG: number;
  gordurasG: number;
}

export interface Refeicao {
  id: string;
  nome: string;
  tipo: TipoRefeicao;
  data: string; // YYYY-MM-DD
  horario: string; // HH:mm
  porcoes: number;
  calorias: number;
  proteinasG: number;
  carboidratosG: number;
  gordurasG: number;
  itens: ItemRefeicao[];
  origem: OrigemRefeicao;
  observacoes?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface RegistroAgua {
  id: string;
  data: string; // YYYY-MM-DD
  quantidadeMl: number;
  horario: string; // HH:mm
  criadoEm: string;
}

export interface CaloriQDatabase {
  usuario: Usuario;
  metaNutricional: MetaNutricional;
  refeicoes: Refeicao[];
  registrosAgua: RegistroAgua[];
}

export interface ResumoHidratacaoDiario {
  data: string;
  totalMl: number;
  metaMl: number;
  percentual: number;
  registros: RegistroAgua[];
}

export interface EstimativaFotoResultado {
  modo: 'ia' | 'demonstracao';
  isDemo: boolean;
  aviso: string;
  avisoClinico: string;
  nomeSugerido: string;
  tipoSugerido: TipoRefeicao;
  porcoes: number;
  calorias: number;
  proteinasG: number;
  carboidratosG: number;
  gordurasG: number;
  confianca: 'alta' | 'media' | 'simulada';
  itens: ItemRefeicao[];
}

export interface RespostaChatAlimentos {
  modo: 'ia' | 'demonstracao';
  isDemo: boolean;
  resposta: string;
  avisoClinico: string;
}
