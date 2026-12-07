/* ALMAFLUXO · Plantação do Criador
 * Motor de domínio independente da interface. Não aciona hardware.
 */
export const ENGINE_VERSION = "1.0.0";
export const STORAGE_KEY = "almafluxo.plantacao.projeto.v1";

const finite = (v, fallback = 0) => Number.isFinite(Number(v)) ? Number(v) : fallback;
const clamp = (v, min, max) => Math.min(max, Math.max(min, finite(v, min)));

export function normalizarProjeto(input = {}) {
  const p = input && typeof input === "object" ? input : {};
  return {
    ...p,
    terreno: { largura: 10, comprimento: 15, formato: "plano", inclinacao: 0, ...(p.terreno || {}) },
    canteiros: Array.isArray(p.canteiros) ? p.canteiros : [],
    vasos: Array.isArray(p.vasos) ? p.vasos : [],
    plantas: Array.isArray(p.plantas) ? p.plantas : [],
    agua: { chuva: 120, areaCap: 50, coef: 0.8, rede: 2000, ...(p.agua || {}) },
    automacao: { umidade: 45, chovendo: false, reservatorio: 70, tempoMax: 120, ...(p.automacao || {}) },
    gestao: { custos: [], colheitas: [], ...(p.gestao || {}) },
    corpo: { nivel: 1, idade: 0, sexo: "", peso: 0, aguaDiaria: 0, alertas: [], observacoes: [], zonas: [], chas: [], ...(p.corpo || {}) }
  };
}

export function validarProjeto(input) {
  const p = normalizarProjeto(input);
  const erros = [];
  if (finite(p.terreno.largura) <= 0 || finite(p.terreno.comprimento) <= 0) erros.push("Dimensões do terreno devem ser maiores que zero.");
  if (p.plantas.length > 1000) erros.push("Projeto excede o limite de 1.000 plantas por arquivo.");
  if (p.canteiros.length > 200 || p.vasos.length > 500) erros.push("Quantidade de estruturas acima do limite seguro.");
  for (const planta of p.plantas) {
    if (!planta || typeof planta !== "object" || !planta.id || !planta.nome) {
      erros.push("Há uma planta sem identificação ou nome.");
      break;
    }
  }
  return { ok: erros.length === 0, erros, projeto: p };
}

export function calcularCaptacaoAgua({ chuvaMm = 0, areaM2 = 0, coeficiente = 0.8, aguaRedeLitros = 0 } = {}) {
  const chuva = Math.max(0, finite(chuvaMm));
  const area = Math.max(0, finite(areaM2));
  const coef = clamp(coeficiente, 0, 1);
  const rede = Math.max(0, finite(aguaRedeLitros));
  const captada = chuva * area * coef; // 1 mm sobre 1 m² = 1 litro
  return { chuvaLitros: captada, redeLitros: rede, disponivelLitros: captada + rede, coeficiente: coef };
}

export function estimarDemandaMensal(plants = [], dias = 30) {
  const fatoresLitrosDia = { baixa: 0.15, media: 0.30, alta: 0.50 };
  const porCategoria = { baixa: 0, media: 0, alta: 0 };
  for (const p of (Array.isArray(plants) ? plants : [])) {
    const nivel = ["baixa", "media", "alta"].includes(p?.agua) ? p.agua : "media";
    porCategoria[nivel] += fatoresLitrosDia[nivel];
  }
  const totalDia = porCategoria.baixa + porCategoria.media + porCategoria.alta;
  return { litrosDia: totalDia, litrosMes: totalDia * clamp(dias, 1, 366), porCategoria };
}

export function decidirIrrigacao({ umidade = 45, reservatorio = 70, chovendo = false, tempoMax = 120, limiteSeco = 10, limiteUmido = 70, gatilho = 30 } = {}) {
  const u = clamp(umidade, 0, 100), r = clamp(reservatorio, 0, 100);
  const tempo = Math.round(clamp(tempoMax, 1, 900));
  if (chovendo) return { acao: "BLOQUEAR", decisao: "NÃO REGAR", motivo: "Sensor de chuva ativo.", classe: "good", tempoSegundos: 0 };
  if (r < limiteSeco) return { acao: "BLOQUEAR", decisao: "NÃO REGAR", motivo: "Reservatório abaixo do limite mínimo; evita funcionamento a seco.", classe: "bad", tempoSegundos: 0 };
  if (u < gatilho) return { acao: "IRRIGAR", decisao: `REGAR por até ${tempo}s`, motivo: "Umidade abaixo do gatilho configurado.", classe: "good", tempoSegundos: tempo };
  if (u >= limiteUmido) return { acao: "AGUARDAR", decisao: "NÃO REGAR", motivo: "Solo úmido/saturado; evitar excesso de água.", classe: "good", tempoSegundos: 0 };
  return { acao: "AGUARDAR", decisao: "AGUARDAR", motivo: "Umidade dentro da faixa de espera.", classe: "good", tempoSegundos: 0 };
}

export function analisarObservacoesAgricolas({ umidadeSolo, folhas, pragas, drenagem, clima } = {}) {
  const alertas = [];
  if (umidadeSolo === "muito_seco") alertas.push({ nivel: "atenção", texto: "Solo muito seco: confirme a leitura em mais de um ponto antes de irrigar." });
  if (umidadeSolo === "encharcado" || drenagem === "ruim") alertas.push({ nivel: "alto", texto: "Risco de encharcamento: verifique drenagem e raízes antes de aumentar a irrigação." });
  if (folhas === "amareladas") alertas.push({ nivel: "observação", texto: "Folhas amareladas têm várias causas possíveis; confira água, luz, nutrientes e pragas." });
  if (pragas === "sim") alertas.push({ nivel: "atenção", texto: "Registre a espécie/praga e a área afetada; evite aplicar produtos sem identificação." });
  if (clima === "onda_calor") alertas.push({ nivel: "atenção", texto: "Calor intenso: monitore a umidade em horários consistentes e proteja mudas sensíveis." });
  return { alertas, natureza: "triagem observacional; não substitui agrônomo nem análise de solo/laboratório" };
}

export function salvarProjetoLocal(projeto) {
  const validacao = validarProjeto(projeto);
  if (!validacao.ok) throw new Error(validacao.erros.join(" "));
  const envelope = { schema: 1, engine: ENGINE_VERSION, salvoEm: new Date().toISOString(), projeto: validacao.projeto };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope)); return envelope; }
  catch (e) { throw new Error("Não foi possível salvar no armazenamento local: " + e.message); }
}

export function carregarProjetoLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return normalizarProjeto(parsed?.projeto || parsed);
  } catch (_) { return null; }
}

export function exportarProjeto(projeto) {
  const validacao = validarProjeto(projeto);
  if (!validacao.ok) throw new Error(validacao.erros.join(" "));
  return { schema: 1, engine: ENGINE_VERSION, exportadoEm: new Date().toISOString(), projeto: validacao.projeto };
}
