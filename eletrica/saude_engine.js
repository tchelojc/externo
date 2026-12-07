// saude_engine.js — contrato mínimo esperado por saude.html
export function carregarProjetoLocal() { /* return obj | null */ }
export function salvarProjetoLocal(state) { /* localStorage.setItem(...) */ }

export function analisarObservacoesAgricolas({ umidadeSolo, folhas, pragas, drenagem, clima }) {
  return { alertas: [{ nivel, texto }], natureza: 'string' };
}

export function calcularCaptacaoAgua({ chuvaMm, areaM2, coeficiente, aguaRedeLitros }) {
  return { chuvaLitros: number, disponivelLitros: number };
}

export function estimarDemandaMensal(plantas, dias) {
  return { litrosMes: number };
}

export function decidirIrrigacao({ umidade, chovendo, reservatorio, tempoMax }) {
  return { decisao: string, motivo: string, classe: 'good'|'bad'|'gold' };
}

export function exportarProjeto(state) {
  return { projeto: state, exportadoEm: ISOstring };
}