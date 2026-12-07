// carregador_assincrono.js
// Carrega as dependências do saude.html de forma tolerante a falha.
// Nenhuma exceção é lançada: se algo falhar, devolve stubs.

// ── Configuração ─────────────────────────────────────────────
// Mude para true quando o arquivo ia_local.js existir ao lado deste.
const IA_LOCAL_HABILITADA = false;

const STUBS_MOTOR = {
  carregarProjetoLocal: () => null,
  salvarProjetoLocal: () => {},
  analisarObservacoesAgricolas: () => ({
    alertas: [],
    natureza: 'Leitura observacional. Não identifica doenças nem substitui análise agronômica.'
  }),
  calcularCaptacaoAgua: ({ chuvaMm = 0, areaM2 = 0, coeficiente = 0.8, aguaRedeLitros = 0 }) => {
    const chuvaLitros = chuvaMm * areaM2 * coeficiente;
    return {
      chuvaLitros,
      disponivelLitros: chuvaLitros + aguaRedeLitros
    };
  },
  estimarDemandaMensal: () => ({ litrosMes: 0 }),
  decidirIrrigacao: () => ({
    decisao: 'NÃO REGAR',
    motivo: 'Motor local indisponível — usando stub seguro.',
    classe: 'bad'
  }),
  exportarProjeto: (s) => ({ projeto: s, exportadoEm: new Date().toISOString() })
};

const STUBS_IA = {
  conectarIALocal: async () => null,
  perguntarIALocal: async () => ({ data: { local: [] } })
};

async function carregarMotorLocal() {
  try {
    const mod = await import('./saude_engine.js');
    // Aceita export default ou named exports
    const motor = mod.default || mod;
    // Mescla com stubs para garantir que todas as funções existam
    return { ...STUBS_MOTOR, ...motor };
  } catch (e) {
    console.warn('[carregador] saude_engine.js não carregou, usando stubs:', e);
    return { ...STUBS_MOTOR };
  }
}

async function carregarIALocal() {
  // Se a IA local não existe no repositório, nem tenta importar.
  // Isso evita o 404 e o log no console.
  if (!IA_LOCAL_HABILITADA) {
    return { ok: false, modulo: STUBS_IA };
  }

  try {
    const mod = await import('./ia_local.js');
    const ia = mod.default || mod;
    if (typeof ia.perguntarIALocal !== 'function') {
      throw new Error('perguntarIALocal ausente');
    }
    return { ok: true, modulo: { ...STUBS_IA, ...ia } };
  } catch (e) {
    console.info('[carregador] IA local indisponível:', e.message);
    return { ok: false, modulo: STUBS_IA };
  }
}

export async function carregarDependenciasEssenciais() {
  const [motorMod, iaMod] = await Promise.all([
    carregarMotorLocal(),
    carregarIALocal()
  ]);

  return {
    motor: { ok: true, modulo: motorMod },
    ia: iaMod
  };
}