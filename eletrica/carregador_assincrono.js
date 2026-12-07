// carregador_assincrono.js
// Carrega as dependências do saude.html de forma tolerante a falha.
// Nenhuma exceção é lançada: se algo falhar, devolve stubs.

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
    const motor = mod.default || mod;
    return { ...STUBS_MOTOR, ...motor };
  } catch (e) {
    console.warn('[carregador] saude_engine.js não carregou, usando stubs:', e);
    return { ...STUBS_MOTOR };
  }
}

async function carregarIALocal() {
  // IA local ainda não existe no repositório.
  // Nenhum import() é feito aqui — logo, nenhum 404 é possível.
  return { ok: false, modulo: STUBS_IA };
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
