import {
  EstimativaFotoResultado,
  ItemRefeicao,
  RespostaChatAlimentos,
  TipoRefeicao,
} from '../types/domain';
import { assertNonEmptyString, validateTipoRefeicao } from './validation';

export const CLINICAL_DISCLAIMER =
  'As estimativas nutricionais são aproximações educativas e não substituem orientação médica ou nutricional clínica.';

export interface AnalyzePhotoInput {
  imageBase64?: string;
  mimeType?: string;
  fileName?: string;
  description?: string;
  mealType?: TipoRefeicao;
}

interface DemoPreset {
  keywords: string[];
  nomeSugerido: string;
  tipoSugerido: TipoRefeicao;
  porcoes: number;
  itens: Omit<ItemRefeicao, 'id'>[];
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    keywords: ['frango', 'arroz', 'feijao', 'almoco', 'prato', 'bife', 'carne'],
    nomeSugerido: 'Prato executivo: arroz, feijão, frango grelhado e salada',
    tipoSugerido: 'Almoço',
    porcoes: 1,
    itens: [
      {
        nome: 'Arroz branco cozido',
        porcao: '4 col. sopa (100 g)',
        quantidade: 1,
        calorias: 128,
        proteinasG: 2.5,
        carboidratosG: 28,
        gordurasG: 0.3,
      },
      {
        nome: 'Feijão carioca cozido',
        porcao: '1 concha média (86 g)',
        quantidade: 1,
        calorias: 76,
        proteinasG: 4.8,
        carboidratosG: 13.6,
        gordurasG: 0.5,
      },
      {
        nome: 'Peito de frango grelhado',
        porcao: '1 filé médio (120 g)',
        quantidade: 1,
        calorias: 195,
        proteinasG: 36,
        carboidratosG: 0,
        gordurasG: 4.3,
      },
      {
        nome: 'Salada verde com tomate e azeite',
        porcao: '1 prato sobremesa',
        quantidade: 1,
        calorias: 65,
        proteinasG: 1.2,
        carboidratosG: 4.5,
        gordurasG: 4.8,
      },
    ],
  },
  {
    keywords: ['cafe', 'pao', 'ovo', 'tapioca', 'aveia', 'panqueca', 'breakfast', 'manha'],
    nomeSugerido: 'Pão integral com ovos mexidos e café com leite',
    tipoSugerido: 'Café da manhã',
    porcoes: 1,
    itens: [
      {
        nome: 'Pão de forma integral',
        porcao: '2 fatias (50 g)',
        quantidade: 1,
        calorias: 125,
        proteinasG: 5,
        carboidratosG: 22,
        gordurasG: 1.8,
      },
      {
        nome: 'Ovos mexidos',
        porcao: '2 unidades',
        quantidade: 2,
        calorias: 155,
        proteinasG: 12.6,
        carboidratosG: 1.2,
        gordurasG: 10.6,
      },
      {
        nome: 'Café com leite semidesnatado',
        porcao: '1 xícara (200 ml)',
        quantidade: 1,
        calorias: 72,
        proteinasG: 4.2,
        carboidratosG: 6.5,
        gordurasG: 2.8,
      },
    ],
  },
  {
    keywords: ['salada', 'atum', 'bowl', 'legumes', 'jantar', 'sopa', 'wrap'],
    nomeSugerido: 'Bowl leve com mix de folhas, atum, quinoa e legumes',
    tipoSugerido: 'Jantar',
    porcoes: 1,
    itens: [
      {
        nome: 'Mix de folhas e tomate-cereja',
        porcao: '120 g',
        quantidade: 1,
        calorias: 28,
        proteinasG: 1.5,
        carboidratosG: 5.2,
        gordurasG: 0.3,
      },
      {
        nome: 'Atum sólido em água',
        porcao: '1 lata drenada (120 g)',
        quantidade: 1,
        calorias: 138,
        proteinasG: 30,
        carboidratosG: 0,
        gordurasG: 1.2,
      },
      {
        nome: 'Quinoa cozida',
        porcao: '3 col. sopa (90 g)',
        quantidade: 1,
        calorias: 108,
        proteinasG: 4,
        carboidratosG: 19,
        gordurasG: 1.7,
      },
      {
        nome: 'Azeite de oliva extravirgem',
        porcao: '1 col. sobremesa (7 ml)',
        quantidade: 1,
        calorias: 62,
        proteinasG: 0,
        carboidratosG: 0,
        gordurasG: 7,
      },
    ],
  },
  {
    keywords: ['lanche', 'banana', 'iogurte', 'fruta', 'snack', 'whey', 'vitamina'],
    nomeSugerido: 'Iogurte natural com banana, aveia e pasta de amendoim',
    tipoSugerido: 'Lanche',
    porcoes: 1,
    itens: [
      {
        nome: 'Iogurte natural desnatado',
        porcao: '170 g',
        quantidade: 1,
        calorias: 75,
        proteinasG: 7.5,
        carboidratosG: 9,
        gordurasG: 0.6,
      },
      {
        nome: 'Banana prata picada',
        porcao: '1 unidade média',
        quantidade: 1,
        calorias: 90,
        proteinasG: 1,
        carboidratosG: 23,
        gordurasG: 0,
      },
      {
        nome: 'Pasta de amendoim integral',
        porcao: '1 col. sopa (15 g)',
        quantidade: 1,
        calorias: 90,
        proteinasG: 4,
        carboidratosG: 3,
        gordurasG: 7.5,
      },
    ],
  },
];

export function getAiStatus(): { configured: boolean; mode: 'ia' | 'demonstracao'; provider: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    return {
      configured: true,
      mode: 'ia',
      provider: `Gemini (${process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash'})`,
    };
  }
  return {
    configured: false,
    mode: 'demonstracao',
    provider: 'Simulador Local (Modo Demonstração)',
  };
}

function clampNonNegative(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 10) / 10;
}

function normalizeTextForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function buildDemoPhotoEstimate(input: AnalyzePhotoInput): EstimativaFotoResultado {
  const hint = normalizeTextForMatch(
    `${input.fileName ?? ''} ${input.description ?? ''} ${input.mealType ?? ''}`
  );

  let selected = DEMO_PRESETS[0];
  for (const preset of DEMO_PRESETS) {
    if (preset.keywords.some((kw) => hint.includes(kw))) {
      selected = preset;
      break;
    }
  }

  const tipoSugerido = input.mealType
    ? validateTipoRefeicao(input.mealType)
    : selected.tipoSugerido;

  const itens: ItemRefeicao[] = selected.itens.map((item, idx) => ({
    ...item,
    id: `demo-item-${idx + 1}`,
  }));

  const totals = itens.reduce(
    (acc, item) => ({
      calorias: acc.calorias + item.calorias,
      proteinasG: acc.proteinasG + item.proteinasG,
      carboidratosG: acc.carboidratosG + item.carboidratosG,
      gordurasG: acc.gordurasG + item.gordurasG,
    }),
    { calorias: 0, proteinasG: 0, carboidratosG: 0, gordurasG: 0 }
  );

  return {
    modo: 'demonstracao',
    isDemo: true,
    aviso:
      'Modo Demonstração ativo (nenhuma GEMINI_API_KEY configurada no .env). Os valores abaixo são uma estimativa simulada para revisão manual.',
    avisoClinico: CLINICAL_DISCLAIMER,
    nomeSugerido: input.description?.trim()
      ? `${selected.nomeSugerido} (${input.description.trim().slice(0, 40)})`
      : selected.nomeSugerido,
    tipoSugerido,
    porcoes: selected.porcoes,
    calorias: Math.round(totals.calorias),
    proteinasG: clampNonNegative(totals.proteinasG),
    carboidratosG: clampNonNegative(totals.carboidratosG),
    gordurasG: clampNonNegative(totals.gordurasG),
    confianca: 'simulada',
    itens,
  };
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64Data: string } {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64Data: match[2] };
  }
  return { mimeType: 'image/jpeg', base64Data: dataUrl };
}

export async function analyzeMealPhoto(input: AnalyzePhotoInput): Promise<EstimativaFotoResultado> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return buildDemoPhotoEstimate(input);
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const prompt = [
    'Analise a imagem desta refeição e retorne APENAS um JSON válido (sem markdown) no seguinte formato:',
    '{',
    '  "nomeSugerido": "string",',
    '  "tipoSugerido": "Café da manhã" | "Almoço" | "Jantar" | "Lanche",',
    '  "porcoes": number,',
    '  "calorias": number,',
    '  "proteinasG": number,',
    '  "carboidratosG": number,',
    '  "gordurasG": number,',
    '  "itens": [{ "nome": "string", "porcao": "string", "quantidade": number, "calorias": number, "proteinasG": number, "carboidratosG": number, "gordurasG": number }]',
    '}',
    'Todos os valores numéricos devem ser >= 0.',
    input.description ? `Descrição adicional do usuário: ${input.description}` : '',
    input.mealType ? `Tipo preferencial: ${input.mealType}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];

  if (input.imageBase64) {
    const parsed = parseDataUrl(input.imageBase64);
    parts.push({
      inline_data: {
        mime_type: input.mimeType || parsed.mimeType,
        data: parsed.base64Data,
      },
    });
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  if (!response.ok) {
    const fallback = buildDemoPhotoEstimate(input);
    return {
      ...fallback,
      aviso: `Falha ao consultar a IA configurada (HTTP ${response.status}). Exibindo estimativa do Modo Demonstração para revisão manual.`,
    };
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    return buildDemoPhotoEstimate(input);
  }

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const rawItems = Array.isArray(parsed.itens) ? parsed.itens : [];
    const itens: ItemRefeicao[] = rawItems.map((raw, idx) => {
      const obj = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
      return {
        id: `ai-item-${idx + 1}`,
        nome: typeof obj.nome === 'string' && obj.nome.trim() ? obj.nome.trim() : `Item ${idx + 1}`,
        porcao: typeof obj.porcao === 'string' && obj.porcao.trim() ? obj.porcao.trim() : '1 porção',
        quantidade: clampNonNegative(obj.quantidade ?? 1),
        calorias: Math.round(clampNonNegative(obj.calorias)),
        proteinasG: clampNonNegative(obj.proteinasG),
        carboidratosG: clampNonNegative(obj.carboidratosG),
        gordurasG: clampNonNegative(obj.gordurasG),
      };
    });

    const allowedTypes: TipoRefeicao[] = ['Café da manhã', 'Almoço', 'Jantar', 'Lanche'];
    const tipoSugerido =
      typeof parsed.tipoSugerido === 'string' &&
      allowedTypes.includes(parsed.tipoSugerido as TipoRefeicao)
        ? (parsed.tipoSugerido as TipoRefeicao)
        : input.mealType ?? 'Almoço';

    return {
      modo: 'ia',
      isDemo: false,
      aviso: 'Estimativa gerada por IA. Revise e ajuste porções ou macros antes de salvar no diário.',
      avisoClinico: CLINICAL_DISCLAIMER,
      nomeSugerido:
        typeof parsed.nomeSugerido === 'string' && parsed.nomeSugerido.trim()
          ? parsed.nomeSugerido.trim()
          : 'Refeição analisada por IA',
      tipoSugerido,
      porcoes: Math.max(0.5, clampNonNegative(parsed.porcoes ?? 1)),
      calorias: Math.round(clampNonNegative(parsed.calorias)),
      proteinasG: clampNonNegative(parsed.proteinasG),
      carboidratosG: clampNonNegative(parsed.carboidratosG),
      gordurasG: clampNonNegative(parsed.gordurasG),
      confianca: 'media',
      itens,
    };
  } catch {
    return buildDemoPhotoEstimate(input);
  }
}

interface KnowledgeEntry {
  keywords: string[];
  answer: string;
}

const FOOD_KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    keywords: ['ovo', 'ovos'],
    answer:
      '1 ovo de galinha cozido ou mexido (50 g, sem excesso de óleo) tem cerca de 70 a 78 kcal, 6 g de proteína, 0,6 g de carboidrato e 5 g de gordura. É uma ótima fonte proteica e versátil.',
  },
  {
    keywords: ['frango', 'peito'],
    answer:
      '100 g de peito de frango grelhado fornecem aproximadamente 160 a 165 kcal, 31 g de proteína, 0 g de carboidrato e 3,6 g de gordura.',
  },
  {
    keywords: ['arroz', 'feijao'],
    answer:
      'A combinação clássica de arroz + feijão se complementa em aminoácidos: 100 g de arroz branco cozido têm cerca de 128 kcal e 28 g de carboidratos; 1 concha de feijão carioca cozido (86 g) tem cerca de 76 kcal, 4,8 g de proteína e boas fibras.',
  },
  {
    keywords: ['banana', 'fruta'],
    answer:
      '1 banana prata média (~70 g comestíveis) tem cerca de 65 a 90 kcal, 23 g de carboidratos e ~1 g de proteína, além de potássio e fibras.',
  },
  {
    keywords: ['aveia'],
    answer:
      '30 g (2 colheres de sopa) de aveia em flocos têm cerca de 112 kcal, 4 g de proteína, 19 g de carboidratos, 2 g de gordura e ~3 g de fibras solúveis (betaglucanas).',
  },
  {
    keywords: ['agua', 'hidratacao', 'beber'],
    answer:
      'Uma referência prática comum de hidratação é cerca de 30 a 35 ml de água por kg de peso corporal ao dia, ajustando conforme clima e atividade física.',
  },
  {
    keywords: ['proteina', 'macro', 'macros'],
    answer:
      'Macronutrientes fornecem energia em densidades diferentes: proteínas e carboidratos têm ~4 kcal/g, enquanto gorduras têm ~9 kcal/g. Distribuir proteínas ao longo das refeições ajuda na saciedade.',
  },
  {
    keywords: ['pao', 'integral', 'frances'],
    answer:
      '1 pão francês (50 g) tem ~135 a 150 kcal e 28 g de carboidratos; 2 fatias de pão de forma integral (50 g) têm ~125 kcal, 5 g de proteína e mais fibras.',
  },
];

export async function answerFoodQuestion(rawMessage: string): Promise<RespostaChatAlimentos> {
  const question = assertNonEmptyString(rawMessage, 'mensagem', 600);
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    const normalized = normalizeTextForMatch(question);
    const match = FOOD_KNOWLEDGE_BASE.find((entry) =>
      entry.keywords.some((kw) => normalized.includes(kw))
    );

    const resposta = match
      ? `[Modo Demonstração] ${match.answer}`
      : `[Modo Demonstração] Posso ajudar com dúvidas gerais sobre alimentos como arroz, feijão, frango, ovos, aveia, banana, pão, macronutrientes e hidratação. Para estimativas personalizadas com IA, configure a variável GEMINI_API_KEY no arquivo .env.`;

    return {
      modo: 'demonstracao',
      isDemo: true,
      resposta,
      avisoClinico: CLINICAL_DISCLAIMER,
    };
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const systemInstruction =
    'Você é o assistente nutricional educativo do app CaloriQ. Responda em português do Brasil de forma objetiva, clara e amigável sobre alimentos, porções, calorias e macronutrientes. Não faça prescrições médicas ou diagnósticos.';

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: `${systemInstruction}\n\nDúvida do usuário: ${question}` }],
          },
        ],
      }),
    }
  );

  if (!response.ok) {
    return {
      modo: 'demonstracao',
      isDemo: true,
      resposta:
        '[Modo Demonstração - fallback] Não foi possível consultar o provedor de IA no momento. Em geral, prefira alimentos minimamente processados, boas fontes proteicas e hidratação regular.',
      avisoClinico: CLINICAL_DISCLAIMER,
    };
  }

  const json = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const answerText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

  return {
    modo: 'ia',
    isDemo: false,
    resposta:
      answerText ||
      'Não consegui gerar uma resposta completa agora. Tente reformular sua pergunta sobre o alimento.',
    avisoClinico: CLINICAL_DISCLAIMER,
  };
}
