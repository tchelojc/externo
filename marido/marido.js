/**
 * =========================================================================
 * BACKEND UNIVERSAL - MARIDO DE ALUGUEL (ALMAFLUXO)
 * Arquitetura: Fila + LockService + Processamento por trigger
 * Arquivos: entrada.json, saida.json, comunicacao.json
 * =========================================================================
 * 
 * INSTRUÇÕES DE IMPLANTAÇÃO:
 * 1. Copie este código integralmente para o Google Apps Script
 * 2. Execute a função "inicializarSistema()" uma vez para criar todos os arquivos
 * 3. Execute a função "configurarTrigger()" uma vez para ativar o processamento automático
 * 4. Implante como "Aplicativo da web" com acesso "Qualquer pessoa"
 * 5. Copie a URL gerada e cole no arquivo integracao.js
 * =========================================================================
 */

// ========== CONFIGURAÇÕES SEGURAS (PropertiesService) ==========
const SCRIPT_PROPERTIES = PropertiesService.getScriptProperties();

function getPastaID() {
  return SCRIPT_PROPERTIES.getProperty('PASTA_ID');
}

function setPastaID(id) {
  SCRIPT_PROPERTIES.setProperty('PASTA_ID', id);
}

function getImgBBKey() {
  return SCRIPT_PROPERTIES.getProperty('IMGBB_API_KEY') || "2597fbdd4014975ed01d56ee9a6b404d";
}

function setImgBBKey(key) {
  SCRIPT_PROPERTIES.setProperty('IMGBB_API_KEY', key);
}

// Nomes dos arquivos de controle da fila
const ARQ_ENTRADA     = "entrada.json";
const ARQ_SAIDA       = "saida.json";
const ARQ_COMUNICACAO = "comunicacao.json";

// Nomes dos arquivos de dados (persistência real)
const ARQ_CLIENTES       = "clientes.json";
const ARQ_PROFISSIONAIS  = "profissionais.json";
const ARQ_CHATS          = "chats.json";
const ARQ_TRANSACOES     = "transacoes.json";
const ARQ_TOKENS         = "tokens_servico.json";
const ARQ_SOLICITACOES   = "solicitacoes_recarga.json";
const ARQ_PERFIL_EXTRA   = "perfis_extra.json";
const ARQ_FOTOS          = "fotos_servicos.json";
const ARQ_AVALIACOES     = "avaliacoes.json";
const ARQ_EMPRESAS       = "empresas.json";
const ARQ_LINHAS_PRODUCAO = "linhas_producao.json";
const ARQ_FUNCIONARIOS   = "funcionarios.json";
const ARQ_PRODUCAO_DIARIA = "producao_diaria.json";

// Lista de todos os arquivos que precisam ser criados
const TODOS_ARQUIVOS = [
  ARQ_ENTRADA, ARQ_SAIDA, ARQ_COMUNICACAO,
  ARQ_CLIENTES, ARQ_PROFISSIONAIS, ARQ_CHATS,
  ARQ_TRANSACOES, ARQ_TOKENS, ARQ_SOLICITACOES,
  ARQ_PERFIL_EXTRA, ARQ_FOTOS, ARQ_AVALIACOES,
  ARQ_EMPRESAS, ARQ_LINHAS_PRODUCAO, ARQ_FUNCIONARIOS, ARQ_PRODUCAO_DIARIA
];

// ==========================================
// FUNÇÃO DE INICIALIZAÇÃO (executar UMA VEZ)
// ==========================================
function inicializarSistema() {
  console.log("🚀 Inicializando sistema Marido de Aluguel...");
  
  try {
    // 🔥 GARANTE QUE A PASTA ESTÁ CONFIGURADA
    if (!getPastaID()) {
      configurarPastaDrive();
    }
    
    const pasta = getPasta();
    console.log("✅ Pasta encontrada/verificada:", pasta.getName());
    
    let arquivosCriados = 0;
    let arquivosExistentes = 0;
    
    for (const nomeArquivo of TODOS_ARQUIVOS) {
      const arquivoExistente = getArquivo(nomeArquivo);
      
      if (!arquivoExistente) {
        let conteudoInicial;
        
        switch (nomeArquivo) {
          case ARQ_COMUNICACAO:
            conteudoInicial = { lock: { ocupado: false, timestamp: 0 }, ultimaSincronizacao: new Date().toISOString() };
            break;
          case ARQ_ENTRADA:
          case ARQ_SAIDA:
            conteudoInicial = [];
            break;
          case ARQ_CLIENTES:
          case ARQ_PROFISSIONAIS:
          case ARQ_CHATS:
          case ARQ_TRANSACOES:
          case ARQ_TOKENS:
          case ARQ_SOLICITACOES:
          case ARQ_FOTOS:
          case ARQ_AVALIACOES:
          case ARQ_EMPRESAS:        // 🔥 ADICIONADO
          case ARQ_LINHAS_PRODUCAO:  // 🔥 ADICIONADO
          case ARQ_FUNCIONARIOS:     // 🔥 ADICIONADO
          case ARQ_PRODUCAO_DIARIA:  // 🔥 ADICIONADO
            conteudoInicial = [];
            break;
          case ARQ_PERFIL_EXTRA:
            conteudoInicial = {};
            break;
          default:
            conteudoInicial = [];
        }
        
        escreverJSON(nomeArquivo, conteudoInicial);
        console.log(`✅ Arquivo criado: ${nomeArquivo}`);
        arquivosCriados++;
      } else {
        console.log(`ℹ️ Arquivo já existe: ${nomeArquivo}`);
        arquivosExistentes++;
      }
    }
    
    // 🔥 GARANTE QUE A CHAVE IMGBB ESTÁ CONFIGURADA
    if (!getImgBBKey()) {
      setImgBBKey("2597fbdd4014975ed01d56ee9a6b404d");
    }
    
    console.log(`📊 Resumo: ${arquivosCriados} arquivos criados, ${arquivosExistentes} arquivos existentes`);
    console.log("🎉 Sistema inicializado com sucesso!");
    
    return {
      sucesso: true,
      mensagem: `Sistema inicializado: ${arquivosCriados} arquivos criados, ${arquivosExistentes} já existiam`
    };
    
  } catch (erro) {
    console.error("❌ Erro na inicialização:", erro.message);
    return {
      sucesso: false,
      erro: erro.message
    };
  }
}

// ==========================================
// FUNÇÃO PARA VERIFICAR ESTRUTURA
// ==========================================
function verificarEstrutura() {
  console.log("🔍 Verificando estrutura de arquivos...");
  
  const resultados = [];
  
  for (const nomeArquivo of TODOS_ARQUIVOS) {
    const arquivo = getArquivo(nomeArquivo);
    const existe = !!arquivo;
    
    if (existe) {
      const tamanho = arquivo.getSize();
      console.log(`✅ ${nomeArquivo} - OK (${tamanho} bytes)`);
    } else {
      console.log(`❌ ${nomeArquivo} - NÃO ENCONTRADO`);
    }
    
    resultados.push({ nome: nomeArquivo, existe, tamanho: existe ? arquivo.getSize() : 0 });
  }
  
  return resultados;
}

// ==========================================
// ACESSO AOS ARQUIVOS NO DRIVE
// ==========================================
function getPasta() {
  const pastaId = getPastaID();
  if (pastaId) {
    try {
      return DriveApp.getFolderById(pastaId);
    } catch (e) {
      console.log("⚠️ Pasta não encontrada, procurando por nome...");
    }
  }
  
  const pastas = DriveApp.searchFolders('title = "marido_backend" and trashed = false');
  if (pastas.hasNext()) {
    const pasta = pastas.next();
    setPastaID(pasta.getId());
    console.log("✅ Pasta encontrada por nome:", pasta.getUrl());
    return pasta;
  }
  
  const novaPasta = DriveApp.getRootFolder().createFolder("marido_backend");
  setPastaID(novaPasta.getId());
  console.log("✅ Nova pasta criada:", novaPasta.getUrl());
  return novaPasta;
}

// ========== FUNÇÃO DE CONFIGURAÇÃO DA PASTA ==========
function configurarPastaDrive() {
  console.log("🔧 Configurando pasta do Drive...");
  
  const pastaIdExistente = getPastaID();
  if (pastaIdExistente) {
    try {
      const pasta = DriveApp.getFolderById(pastaIdExistente);
      console.log("✅ Pasta já configurada:", pasta.getName());
      return { sucesso: true, pastaId: pastaIdExistente };
    } catch (e) {
      console.log("⚠️ Pasta não encontrada. Criando nova...");
    }
  }
  
  const pastas = DriveApp.searchFolders('title = "marido_backend" and trashed = false');
  if (pastas.hasNext()) {
    const pasta = pastas.next();
    setPastaID(pasta.getId());
    console.log("✅ Pasta encontrada:", pasta.getUrl());
    return { sucesso: true, pastaId: pasta.getId() };
  }
  
  const novaPasta = DriveApp.getRootFolder().createFolder("marido_backend");
  setPastaID(novaPasta.getId());
  console.log("✅ Nova pasta criada:", novaPasta.getUrl());
  return { sucesso: true, pastaId: novaPasta.getId() };
}

function limparPastasDuplicadas() {
  const pastas = DriveApp.searchFolders('title = "marido_backend" and trashed = false');
  let removidas = 0;
  let mantida = null;
  
  while (pastas.hasNext()) {
    const pasta = pastas.next();
    
    if (!mantida) {
      mantida = pasta;
      setPastaID(pasta.getId());
      console.log("📁 Pasta mantida:", pasta.getId());
    } else {
      // Verifica se a pasta está vazia
      if (pasta.getFiles().hasNext() === false && pasta.getFolders().hasNext() === false) {
        pasta.setTrashed(true);
        removidas++;
        console.log("🗑️ Pasta removida:", pasta.getId());
      }
    }
  }
  
  console.log(`✅ Limpeza concluída: ${removidas} pastas duplicadas removidas`);
  return { removidas: removidas };
}

function getArquivo(nome) {
  const pasta = getPasta();
  const arquivos = pasta.getFilesByName(nome);
  return arquivos.hasNext() ? arquivos.next() : null;
}

function lerJSON(nome, defaultValue = []) {
  const file = getArquivo(nome);
  if (!file) return defaultValue;
  const conteudo = file.getBlob().getDataAsString();
  if (!conteudo || conteudo.trim() === "") return defaultValue;
  try { return JSON.parse(conteudo); } catch(e) { return defaultValue; }
}

function escreverJSON(nome, dados) {
  let file = getArquivo(nome);
  const blob = Utilities.newBlob(JSON.stringify(dados, null, 2), "application/json", nome);
  if (file) {
    file.setContent(blob.getDataAsString());
  } else {
    getPasta().createFile(blob);
  }
}

function gerarID() {
  return Utilities.getUuid();
}

// ==========================================
// LOCK SIMPLES PARA EVITAR CONCORRÊNCIA
// ==========================================
function adquirirLock() {
  let comunicacao = lerJSON(ARQ_COMUNICACAO, { lock: { ocupado: false, timestamp: 0 } });
  let lock = comunicacao.lock || { ocupado: false, timestamp: 0 };
  if (lock.ocupado && (Date.now() - lock.timestamp > 30000)) {
    lock.ocupado = false;
  }
  if (lock.ocupado) return false;
  lock.ocupado = true;
  lock.timestamp = Date.now();
  comunicacao.lock = lock;
  escreverJSON(ARQ_COMUNICACAO, comunicacao);
  return true;
}

function liberarLock() {
  let comunicacao = lerJSON(ARQ_COMUNICACAO, { lock: { ocupado: false, timestamp: 0 } });
  if (comunicacao.lock) comunicacao.lock.ocupado = false;
  escreverJSON(ARQ_COMUNICACAO, comunicacao);
}

// ==========================================
// HEADERS CORS PARA TODAS AS RESPOSTAS
// ==========================================
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

// ==========================================
// ENDPOINTS: RECEBER REQUISIÇÕES (POST)
// ==========================================
function doPost(e) {
  try {
    console.log("📥 doPost chamado");
    
    // 🔥 VERIFICA SE O PARÂMETRO 'data' EXISTE
    let payloadData = null;
    
    // 🔥 Tenta extrair de diferentes formas
    if (e && e.parameter && e.parameter.data) {
      // Formato: data=JSON.stringify({ acao, dados })
      console.log("📥 Usando e.parameter.data");
      payloadData = JSON.parse(e.parameter.data);
    } else if (e && e.postData && e.postData.contents) {
      // Formato: JSON puro no corpo
      console.log("📥 Usando e.postData.contents");
      const body = JSON.parse(e.postData.contents);
      if (body.data) {
        if (typeof body.data === 'string') {
          payloadData = JSON.parse(body.data);
        } else {
          payloadData = body.data;
        }
      } else {
        payloadData = body;
      }
    } else if (e && typeof e === 'object') {
      // Tenta usar o objeto diretamente
      console.log("📥 Usando e diretamente");
      if (e.data) {
        if (typeof e.data === 'string') {
          payloadData = JSON.parse(e.data);
        } else {
          payloadData = e.data;
        }
      } else {
        payloadData = e;
      }
    }
    
    // 🔥 SE AINDA NÃO CONSEGUIU, TENTA LER O CORPO
    if (!payloadData) {
      console.log("📥 Tentando ler o corpo da requisição");
      try {
        const body = JSON.parse(e.postData.contents);
        if (body.data) {
          if (typeof body.data === 'string') {
            payloadData = JSON.parse(body.data);
          } else {
            payloadData = body.data;
          }
        } else {
          payloadData = body;
        }
      } catch (err) {
        console.error("❌ Erro ao ler corpo:", err.message);
      }
    }
    
    if (!payloadData) {
      console.error("❌ Nenhum dado recebido");
      return ContentService
        .createTextOutput(JSON.stringify({ 
          ok: false, 
          erro: "Nenhum dado recebido no parâmetro 'data'." 
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    
    // Só aceita pedidos vindos do worker (mesma chave nas Propriedades do script)
    const chave = PropertiesService.getScriptProperties().getProperty('MARIDO_CHAVE');
    if (!chave || payloadData.tk !== chave) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, erro: "Acesso não autorizado." }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const acao = payloadData.acao || payloadData.action;
    const dados = payloadData.dados || payloadData.data || {};
    
    if (!acao) {
      console.error("❌ Nenhuma ação encontrada");
      return ContentService
        .createTextOutput(JSON.stringify({ 
          ok: false, 
          erro: "Nenhuma ação especificada." 
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    console.log("📥 Ação:", acao);
    
    const resultado = executarAcao(acao, dados);
    
    return ContentService
      .createTextOutput(JSON.stringify({ 
        ok: true, 
        ...resultado,
        id: resultado
      }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (err) {
    console.error("❌ Erro no doPost:", err.message);
    console.error("❌ Stack:", err.stack);
    
    return ContentService
      .createTextOutput(JSON.stringify({ 
        ok: false, 
        erro: err.message 
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ==========================================
// ENDPOINTS: CONSULTAR RESPOSTA (GET)
// ==========================================
function doGet(e) {
  try {
    if (!e) {
      return ContentService
        .createTextOutput(JSON.stringify({
          ok: false,
          erro: "Nenhum parâmetro recebido"
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    // Se veio com parâmetro 'id'
    if (e.parameter && e.parameter.id) {
      const id = e.parameter.id;
      const saida = lerJSON(ARQ_SAIDA, []);
      const resposta = saida.find(r => r.id === id);
      
      if (!resposta) {
        return ContentService
          .createTextOutput(JSON.stringify({
            status: "pendente",
            id: id
          }))
          .setMimeType(ContentService.MimeType.JSON);
      }
      
      return ContentService
        .createTextOutput(JSON.stringify(resposta))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    // Teste de conexão
    if (e.parameter && e.parameter.teste === 'conexao') {
      return ContentService
        .createTextOutput(JSON.stringify({
          ok: true,
          mensagem: "✅ Backend Marido de Aluguel online!",
          timestamp: new Date().toISOString()
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    
    // Painel Admin
    return HtmlService
      .createHtmlOutputFromFile('PainelAdmin')
      .setTitle('Marido de Aluguel · Admin')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, user-scalable=yes');
      
  } catch (err) {
    console.error("❌ Erro no doGet:", err.message);
    return ContentService
      .createTextOutput(JSON.stringify({
        ok: false,
        erro: err.message
      }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// ==========================================
// PROCESSADOR DA FILA (executar via trigger a cada 1 minuto)
// ==========================================
function processarFila() {
  if (!adquirirLock()) return;

  try {
    let entrada = lerJSON(ARQ_ENTRADA, []);
    let saida = lerJSON(ARQ_SAIDA, []);
    let alterado = false;

    for (let i = 0; i < entrada.length; i++) {
      const req = entrada[i];
      if (req.status !== "pendente") continue;

      let resposta;
      try {
        resposta = executarAcao(req.acao, req.dados);
        req.status = "processado";
        alterado = true;
        saida.push({
          id: req.id,
          sucesso: true,
          resultado: resposta,
          timestamp: Date.now()
        });
      } catch (err) {
        req.status = "erro";
        alterado = true;
        saida.push({
          id: req.id,
          sucesso: false,
          erro: err.message,
          timestamp: Date.now()
        });
      }
    }

    if (alterado) {
      escreverJSON(ARQ_ENTRADA, entrada);
      escreverJSON(ARQ_SAIDA, saida);
    }
  } finally {
    liberarLock();
  }
}

// ==========================================
// LÓGICA DE NEGÓCIO (TODAS AS AÇÕES)
// ==========================================
function executarAcao(acao, dados) {
  if (String(acao).indexOf('padrao_') === 0) {
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try { return padraoAcao(acao.slice(7), dados); } finally { lock.releaseLock(); }
  }
  switch (acao) {
    // ========== CLIENTES ==========
    case "listar_clientes": {
      const clientes = lerJSON(ARQ_CLIENTES, []);
      return clientes;
    }
    case "cadastrar_cliente": {
      const clientes = lerJSON(ARQ_CLIENTES, []);
      if (clientes.some(c => c.email === dados.email)) throw new Error("E-mail já cadastrado");
      const novo = {
        id: gerarID(),
        nome: dados.nome,
        email: dados.email,
        senha: Utilities.base64Encode(dados.senha),
        telefone: dados.telefone,
        endereco: dados.endereco || "",
        avatar: dados.avatar || "",
        dataCadastro: new Date().toISOString(),
        saldoALMA: 0,
        root: dados.root || false
      };
      clientes.push(novo);
      escreverJSON(ARQ_CLIENTES, clientes);
      return { id: novo.id, mensagem: "Cliente cadastrado" };
    }
    case "atualizar_cliente": {
      const clientes = lerJSON(ARQ_CLIENTES, []);
      const idx = clientes.findIndex(c => c.id === dados.id);
      if (idx === -1) throw new Error("Cliente não encontrado");
      clientes[idx] = { ...clientes[idx], ...dados };
      escreverJSON(ARQ_CLIENTES, clientes);
      return { ok: true };
    }
    case "buscar_cliente_por_email": {
      const clientes = lerJSON(ARQ_CLIENTES, []);
      return clientes.find(c => c.email === dados.email) || null;
    }
    case "buscar_cliente_por_id": {
      const clientes = lerJSON(ARQ_CLIENTES, []);
      return clientes.find(c => c.id === dados.id) || null;
    }

    // ========== PROFISSIONAIS ==========
    case "listar_profissionais": {
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      return profs;
    }
    case "cadastrar_profissional": {
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      if (profs.some(p => p.email === dados.email)) throw new Error("E-mail já cadastrado");
      const novo = {
        id: gerarID(),
        nome: dados.nome,
        email: dados.email,
        senha: Utilities.base64Encode(dados.senha),
        telefone: dados.telefone,
        descricao: dados.descricao || "",
        avatar: dados.avatar || "",
        servicos_ids: dados.servicos_ids || [],
        endereco: dados.endereco || "",
        avaliacao: 0,
        total_avaliacoes: 0,
        dataCadastro: new Date().toISOString(),
        saldoALMA: 0
      };
      profs.push(novo);
      escreverJSON(ARQ_PROFISSIONAIS, profs);
      return { id: novo.id, mensagem: "Profissional cadastrado" };
    }
    case "atualizar_profissional": {
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      const idx = profs.findIndex(p => p.id === dados.id);
      if (idx === -1) throw new Error("Profissional não encontrado");
      profs[idx] = { ...profs[idx], ...dados };
      escreverJSON(ARQ_PROFISSIONAIS, profs);
      return { ok: true };
    }
    case "buscar_profissional_por_email": {
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      return profs.find(p => p.email === dados.email) || null;
    }
    case "buscar_profissional_por_id": {
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      return profs.find(p => p.id === dados.id) || null;
    }

    // ========== CHATS ==========
    case "listar_chats": {
      const chats = lerJSON(ARQ_CHATS, []);
      return chats;
    }
    case "salvar_chat": {
      const chats = lerJSON(ARQ_CHATS, []);
      const idx = chats.findIndex(c => c.id === dados.chat.id);
      if (idx !== -1) chats[idx] = dados.chat;
      else chats.push(dados.chat);
      escreverJSON(ARQ_CHATS, chats);
      return { ok: true };
    }
    case "criar_chat": {
      const chats = lerJSON(ARQ_CHATS, []);
      const novoChat = {
        id: "chat_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6),
        clienteId: dados.clienteId,
        clienteNome: dados.clienteNome,
        profissionalId: dados.profissionalId,
        profissionalNome: dados.profissionalNome,
        servicoId: dados.servicoId,
        servicoNome: dados.servicoNome,
        quantidade: dados.quantidade || 1,
        unidade: dados.unidade || "un",
        valorEstimado: dados.valorEstimado,
        tempoEstimado: dados.tempoEstimado,
        diasEstimados: dados.diasEstimados,
        valorCombinado: dados.valorEstimado,
        statusServico: "negociacao",
        mensagens: [{
          autor: "sistema",
          texto: `💬 Conversa iniciada para o serviço "${dados.servicoNome}".`,
          data: new Date().toLocaleString("pt-BR")
        }],
        dataCriacao: new Date().toISOString()
      };
      chats.push(novoChat);
      escreverJSON(ARQ_CHATS, chats);
      return novoChat;
    }

    // ========== RECARGAS ==========
    case "listar_solicitacoes_recarga": {
      const sols = lerJSON(ARQ_SOLICITACOES, []);
      return sols;
    }
    case "salvar_solicitacao_recarga": {
      const sols = lerJSON(ARQ_SOLICITACOES, []);
      const idx = sols.findIndex(s => s.id === dados.solicitacao.id);
      if (idx !== -1) sols[idx] = dados.solicitacao;
      else sols.push(dados.solicitacao);
      escreverJSON(ARQ_SOLICITACOES, sols);
      return { ok: true };
    }

    // ========== DENTRO DE executarAcao(), adicione: ==========

    case "listar_transacoes": {
      const transacoes = lerJSON(ARQ_TRANSACOES, []);
      return transacoes;
    }

    case "salvar_transacao": {
      const transacoes = lerJSON(ARQ_TRANSACOES, []);
      const novaTransacao = {
        id: gerarID(),
        ...dados.transacao,
        data: dados.transacao.data || new Date().toISOString()
      };
      transacoes.push(novaTransacao);
      escreverJSON(ARQ_TRANSACOES, transacoes);
      return { ok: true, id: novaTransacao.id };
    }

    case "aprovar_recarga": {
      const { clienteId, valor, solicitacaoId } = dados;
      
      // Busca cliente
      const clientes = lerJSON(ARQ_CLIENTES, []);
      const clienteIndex = clientes.findIndex(c => c.id === clienteId);
      if (clienteIndex === -1) throw new Error("Cliente não encontrado");
      
      // Credita saldo
      clientes[clienteIndex].saldoALMA = (clientes[clienteIndex].saldoALMA || 0) + valor;
      escreverJSON(ARQ_CLIENTES, clientes);
      
      // Registra transação de recarga aprovada
      const transacoes = lerJSON(ARQ_TRANSACOES, []);
      transacoes.push({
        id: gerarID(),
        usuarioId: clienteId,
        tipoUsuario: "cliente",
        tipo: "recarga_aprovada",
        valor: valor,
        descricao: `Recarga aprovada - Solicitação: ${solicitacaoId}`,
        data: new Date().toISOString()
      });
      escreverJSON(ARQ_TRANSACOES, transacoes);
      
      // Atualiza status da solicitação de recarga
      const solicitacoes = lerJSON(ARQ_SOLICITACOES, []);
      const solIndex = solicitacoes.findIndex(s => s.id === solicitacaoId);
      if (solIndex !== -1) {
        solicitacoes[solIndex].status = "aprovada";
        escreverJSON(ARQ_SOLICITACOES, solicitacoes);
      }
      
      return { ok: true, novoSaldo: clientes[clienteIndex].saldoALMA };
    }

    // ========== TOKENS DE SERVIÇO ==========
    case "gerar_token_inicio": {
      const { chatId, clienteId, profissionalId } = dados;
      const token = Math.floor(100000 + Math.random() * 900000).toString();
      const expira = Date.now() + 24 * 60 * 60 * 1000;
      const tokens = lerJSON(ARQ_TOKENS, []);
      tokens.push({
        id: gerarID(),
        chatId, tipo: "inicio", token, expira,
        usado: false, criadoPor: clienteId, destino: profissionalId
      });
      escreverJSON(ARQ_TOKENS, tokens);
      return { token, expira };
    }
    case "validar_token_inicio": {
      // NOVO FLUXO DE CUSTÓDIA:
      // O cliente já pagou o valor integral em pagarIntegral().
      // A parcela 1 é liberada ao profissional pelo chat.html via creditar_saldo.
      // O GAS só valida o token e confirma — sem debitar nem creditar aqui.
      const { token, chatId, profissionalId } = dados;
      const tokens = lerJSON(ARQ_TOKENS, []);
      const tokenObj = tokens.find(t =>
        t.token === token &&
        t.tipo === "inicio" &&
        t.chatId === chatId &&
        !t.usado &&
        t.expira > Date.now()
      );
      if (!tokenObj) throw new Error("Token inválido ou expirado");
      tokenObj.usado = true;
      escreverJSON(ARQ_TOKENS, tokens);
      return { ok: true, mensagem: "Token de início validado" };
    }
    case "gerar_token_fim": {
      const { chatId, clienteId } = dados;
      const token = Math.floor(100000 + Math.random() * 900000).toString();
      const expira = Date.now() + 24 * 60 * 60 * 1000;
      const tokens = lerJSON(ARQ_TOKENS, []);
      tokens.push({ id: gerarID(), chatId, tipo: "fim", token, expira, usado: false, criadoPor: clienteId });
      escreverJSON(ARQ_TOKENS, tokens);
      return { token, expira };
    }
    case "validar_token_fim": {
      // NOVO FLUXO DE CUSTÓDIA:
      // A parcela 2 é liberada ao profissional pelo chat.html via creditar_saldo.
      // O GAS só valida o token — sem debitar nem creditar aqui.
      const { token, chatId, profissionalId } = dados;
      const tokens = lerJSON(ARQ_TOKENS, []);
      const tokenObj = tokens.find(t =>
        t.token === token &&
        t.tipo === "fim" &&
        t.chatId === chatId &&
        !t.usado &&
        t.expira > Date.now()
      );
      if (!tokenObj) throw new Error("Token inválido ou expirado");
      tokenObj.usado = true;
      escreverJSON(ARQ_TOKENS, tokens);
      return { ok: true, mensagem: "Token de conclusão validado" };
    }

    // ========== SALDO ==========
    case "obter_saldo": {
      const { usuarioId, tipo } = dados;
      if (tipo === "cliente") {
        const clientes = lerJSON(ARQ_CLIENTES, []);
        const cliente = clientes.find(c => c.id === usuarioId);
        if (!cliente) throw new Error("Cliente não encontrado");
        return { saldo: cliente.saldoALMA || 0 };
      } else if (tipo === "profissional") {
        const profs = lerJSON(ARQ_PROFISSIONAIS, []);
        const prof = profs.find(p => p.id === usuarioId);
        if (!prof) throw new Error("Profissional não encontrado");
        return { saldo: prof.saldoALMA || 0 };
      } else if (tipo === "empresa") {
        const empresas = lerJSON(ARQ_EMPRESAS, []);
        const empresa = empresas.find(e => e.id === usuarioId);
        if (!empresa) throw new Error("Empresa não encontrada");
        return { saldo: empresa.saldoALMA || 0 };
      }
      throw new Error("Tipo inválido");
    }

    // ========== PERFIL EXTRA ==========
    case "salvar_perfil_extra": {
      const perfis = lerJSON(ARQ_PERFIL_EXTRA, {});
      perfis[dados.profissionalId] = dados.dados;
      escreverJSON(ARQ_PERFIL_EXTRA, perfis);
      return { ok: true };
    }
    case "obter_perfil_extra": {
      const perfis = lerJSON(ARQ_PERFIL_EXTRA, {});
      return perfis[dados.profissionalId] || null;
    }

    // ========== FOTOS ==========
    case "adicionar_foto_servico": {
      const fotos = lerJSON(ARQ_FOTOS, []);
      fotos.push({
        id: gerarID(),
        profissionalId: dados.profissionalId,
        src: dados.src,
        legenda: dados.legenda || "",
        data: new Date().toISOString()
      });
      escreverJSON(ARQ_FOTOS, fotos);
      return { ok: true };
    }
    case "listar_fotos_servico": {
      const fotos = lerJSON(ARQ_FOTOS, []);
      return fotos.filter(f => f.profissionalId === dados.profissionalId);
    }
    case "remover_foto_servico": {
      let fotos = lerJSON(ARQ_FOTOS, []);
      fotos = fotos.filter(f => f.id !== dados.fotoId);
      escreverJSON(ARQ_FOTOS, fotos);
      return { ok: true };
    }

    // ========== AVALIAÇÕES ==========
    case "listar_avaliacoes_profissional": {
      const avaliacoes = lerJSON(ARQ_AVALIACOES, []);
      return avaliacoes.filter(a => a.profissionalId === dados.profissionalId);
    }
    case "salvar_avaliacao": {
      const avaliacoes = lerJSON(ARQ_AVALIACOES, []);
      const nova = {
        id: gerarID(),
        profissionalId: dados.profissionalId,
        clienteEmail: dados.clienteEmail,
        clienteNome: dados.clienteNome,
        nota: dados.nota,
        comentario: dados.comentario || "",
        data: new Date().toISOString()
      };
      avaliacoes.push(nova);
      escreverJSON(ARQ_AVALIACOES, avaliacoes);
      // Atualiza média do profissional
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      const idx = profs.findIndex(p => p.id === dados.profissionalId);
      if (idx !== -1) {
        const todasDoProf = avaliacoes.filter(a => a.profissionalId === dados.profissionalId);
        const soma = todasDoProf.reduce((acc, a) => acc + a.nota, 0);
        const media = todasDoProf.length ? soma / todasDoProf.length : 0;
        profs[idx].avaliacao = media;
        profs[idx].total_avaliacoes = todasDoProf.length;
        escreverJSON(ARQ_PROFISSIONAIS, profs);
      }
      return { ok: true };
    }

    // ========== AUTENTICAÇÃO ==========
    case "autenticar": {
      const { email, senha } = dados;
      const clientes      = lerJSON(ARQ_CLIENTES, []);
      const profissionais = lerJSON(ARQ_PROFISSIONAIS, []);

      // Decodifica a senha armazenada (base64) e compara como string
      function senhaCorreta(senhaArmazenada, senhaDigitada) {
        try {
          // base64Decode retorna byte[], precisa converter para string
          const bytes = Utilities.base64Decode(senhaArmazenada);
          const decoded = Utilities.newBlob(bytes).getDataAsString();
          return decoded === senhaDigitada;
        } catch (e) {
          // fallback: senha antiga em texto puro
          return senhaArmazenada === senhaDigitada;
        }
      }

      const cliente     = clientes.find(c     => c.email.toLowerCase() === email.toLowerCase() && senhaCorreta(c.senha, senha));
      const profissional = profissionais.find(p => p.email.toLowerCase() === email.toLowerCase() && senhaCorreta(p.senha, senha));

      if (cliente && profissional) {
        return { precisaEscolher: true, tipos: ['cliente','profissional'], cliente, profissional };
      }
      if (cliente)     return { tipo: 'cliente',      usuario: cliente };
      if (profissional) return { tipo: 'profissional', usuario: profissional };

      // E-mail existe mas senha errada?
      const cliExiste  = clientes.find(c      => c.email.toLowerCase() === email.toLowerCase());
      const profExiste = profissionais.find(p => p.email.toLowerCase() === email.toLowerCase());
      if (cliExiste || profExiste) throw new Error('Senha incorreta.');
      throw new Error('E-mail não cadastrado.');
    }

    // ========== EMPRESAS ==========
    case "listar_empresas": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      return empresas;
    }

    case "cadastrar_empresa": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      if (empresas.some(e => e.email === dados.email)) throw new Error("E-mail já cadastrado");
      const nova = {
        id: gerarID(),
        nome: dados.nome,
        nomeFantasia: dados.nomeFantasia || dados.nome,
        cnpj: dados.cnpj || "",
        email: dados.email,
        senha: Utilities.base64Encode(dados.senha),
        senhaLiberacao: Utilities.base64Encode(dados.senha), // 🔥 MESMA SENHA DO LOGIN
        telefone: dados.telefone || "",
        endereco: dados.endereco || "",
        avatar: dados.avatar || "",
        dataCadastro: new Date().toISOString(),
        saldoALMA: 0,
        responsavel: dados.responsavel || "",
        root: false,
        tipo: "empresa",
        ativo: true
      };
      empresas.push(nova);
      escreverJSON(ARQ_EMPRESAS, empresas);
      return { id: nova.id, mensagem: "Empresa cadastrada" };
    }

    case "buscar_empresa_por_email": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      return empresas.find(e => e.email === dados.email) || null;
    }

    case "buscar_empresa_por_id": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      return empresas.find(e => e.id === dados.id) || null;
    }

    case "atualizar_empresa": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const idx = empresas.findIndex(e => e.id === dados.id);
      if (idx === -1) throw new Error("Empresa não encontrada");
      empresas[idx] = { ...empresas[idx], ...dados };
      escreverJSON(ARQ_EMPRESAS, empresas);
      return { ok: true };
    }

    // ========== LINHAS DE PRODUÇÃO ==========
    case "listar_linhas": {
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      return linhas;
    }

    case "listar_linhas_por_empresa": {
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      return linhas.filter(l => l.empresaId === dados.empresaId);
    }

    case "cadastrar_linha": {
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      const nova = {
        id: gerarID(),
        empresaId: dados.empresaId,
        nome: dados.nome,
        descricao: dados.descricao || "",
        supervisorId: dados.supervisorId || null,
        funcionarios: dados.funcionarios || [],
        ativo: true,
        dataCriacao: new Date().toISOString()
      };
      linhas.push(nova);
      escreverJSON(ARQ_LINHAS_PRODUCAO, linhas);
      return { id: nova.id, mensagem: "Linha de produção cadastrada" };
    }

    case "atualizar_linha": {
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      const idx = linhas.findIndex(l => l.id === dados.id);
      if (idx === -1) throw new Error("Linha não encontrada");
      linhas[idx] = { ...linhas[idx], ...dados };
      escreverJSON(ARQ_LINHAS_PRODUCAO, linhas);
      return { ok: true };
    }

    case "adicionar_funcionario_linha": {
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      const idx = linhas.findIndex(l => l.id === dados.linhaId);
      if (idx === -1) throw new Error("Linha não encontrada");
      if (!linhas[idx].funcionarios) linhas[idx].funcionarios = [];
      if (!linhas[idx].funcionarios.includes(dados.funcionarioId)) {
        linhas[idx].funcionarios.push(dados.funcionarioId);
      }
      escreverJSON(ARQ_LINHAS_PRODUCAO, linhas);
      return { ok: true };
    }

    case "upload_imagem_imgbb": {
      try {
        const { imagem } = dados;
        const apiKey = getImgBBKey(); // 🔥 USA A CHAVE SEGURA
        
        if (!apiKey) {
          throw new Error("Chave da API ImgBB não configurada");
        }
        
        const options = {
          method: 'post',
          payload: { key: apiKey, image: imagem },
          muteHttpExceptions: true
        };
        
        const response = UrlFetchApp.fetch('https://api.imgbb.com/1/upload', options);
        const result = JSON.parse(response.getContentText());
        
        if (result.success) {
          return { ok: true, url: result.data.url };
        } else {
          throw new Error(result.error?.message || 'Falha no upload');
        }
      } catch (erro) {
        return { ok: false, erro: erro.message };
      }
    }

    case "remover_funcionario_linha": {
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      const idx = linhas.findIndex(l => l.id === dados.linhaId);
      if (idx === -1) throw new Error("Linha não encontrada");
      linhas[idx].funcionarios = (linhas[idx].funcionarios || []).filter(f => f !== dados.funcionarioId);
      escreverJSON(ARQ_LINHAS_PRODUCAO, linhas);
      return { ok: true };
    }

    // ========== FUNCIONÁRIOS (PROFISSIONAIS VINCULADOS) ==========
    case "listar_funcionarios_por_empresa": {
      const funcionarios = lerJSON(ARQ_FUNCIONARIOS, []);
      return funcionarios.filter(f => f.empresaId === dados.empresaId);
    }

    case "adicionar_funcionario_empresa": {
      const funcionarios = lerJSON(ARQ_FUNCIONARIOS, []);
      if (funcionarios.some(f => f.profissionalId === dados.profissionalId && f.empresaId === dados.empresaId)) {
        throw new Error("Funcionário já vinculado a esta empresa");
      }
      const novo = {
        id: gerarID(),
        empresaId: dados.empresaId,
        profissionalId: dados.profissionalId,
        profissionalNome: dados.profissionalNome || "",
        dataVinculo: new Date().toISOString(),
        status: "pendente", // pendente, ativo, inativo
        observacao: dados.observacao || ""
      };
      funcionarios.push(novo);
      escreverJSON(ARQ_FUNCIONARIOS, funcionarios);
      return { id: novo.id, mensagem: "Funcionário vinculado à empresa" };
    }

    case "atualizar_status_funcionario": {
      const funcionarios = lerJSON(ARQ_FUNCIONARIOS, []);
      const idx = funcionarios.findIndex(f => f.id === dados.id);
      if (idx === -1) throw new Error("Funcionário não encontrado");
      funcionarios[idx].status = dados.status;
      if (dados.observacao) funcionarios[idx].observacao = dados.observacao;
      escreverJSON(ARQ_FUNCIONARIOS, funcionarios);
      return { ok: true };
    }

    case "remover_funcionario_empresa": {
      let funcionarios = lerJSON(ARQ_FUNCIONARIOS, []);
      funcionarios = funcionarios.filter(f => f.id !== dados.id);
      escreverJSON(ARQ_FUNCIONARIOS, funcionarios);
      return { ok: true };
    }

    // ========== PRODUÇÃO DIÁRIA ==========
    case "registrar_producao": {
      const producoes = lerJSON(ARQ_PRODUCAO_DIARIA, []);
      
      // Buscar a linha para obter o supervisor
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      const linha = linhas.find(l => l.id === dados.linhaId);
      const supervisorId = linha?.supervisorId || dados.supervisorId || "";
      
      const novo = {
        id: gerarID(),
        empresaId: dados.empresaId,
        linhaId: dados.linhaId || "",
        profissionalId: dados.profissionalId,
        supervisorId: supervisorId,
        chatId: dados.chatId || "",
        data: dados.data || new Date().toISOString(),
        quantidade: dados.quantidade || 0,
        unidade: dados.unidade || "m²",
        fotoUrl: dados.fotoUrl || "",
        observacao: dados.observacao || "",
        tipo: dados.tipo || "execucao",
        status: "pendente",
        aprovadoPor: dados.aprovadoPor || null,
        dataAprovacao: null,
        valorUnitario: dados.valorUnitario || 0,
        valorTotal: dados.valorTotal || 0
      };
      producoes.push(novo);
      escreverJSON(ARQ_PRODUCAO_DIARIA, producoes);
      return { id: novo.id, mensagem: "Produção registrada" };
    }

    case "listar_producoes_por_profissional": {
      const producoes = lerJSON(ARQ_PRODUCAO_DIARIA, []);
      return producoes.filter(p => p.profissionalId === dados.profissionalId);
    }

    case "listar_producoes_por_empresa": {
      const producoes = lerJSON(ARQ_PRODUCAO_DIARIA, []);
      return producoes.filter(p => p.empresaId === dados.empresaId);
    }

    case "listar_producoes_por_chat": {
      const producoes = lerJSON(ARQ_PRODUCAO_DIARIA, []);
      return producoes.filter(p => p.chatId === dados.chatId);
    }

    case "aprovar_producao": {
      const producoes = lerJSON(ARQ_PRODUCAO_DIARIA, []);
      const idx = producoes.findIndex(p => p.id === dados.id);
      if (idx === -1) throw new Error("Registro de produção não encontrado");
      
      const producao = producoes[idx];
      
      // 🔥 VALIDAÇÃO: verifica se a senha de liberação está correta
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const empresa = empresas.find(e => e.id === producao.empresaId);
      if (!empresa) throw new Error("Empresa não encontrada");
      
      // Decodifica a senha de liberação armazenada
      let senhaLiberacaoCorreta;
      try {
        const bytes = Utilities.base64Decode(empresa.senhaLiberacao);
        senhaLiberacaoCorreta = Utilities.newBlob(bytes).getDataAsString();
      } catch (e) {
        senhaLiberacaoCorreta = empresa.senhaLiberacao || empresa.senha;
      }
      
      // 🔥 VERIFICA A SENHA DE LIBERAÇÃO
      if (dados.senhaLiberacao !== senhaLiberacaoCorreta) {
        throw new Error("Senha de liberação incorreta. O pagamento não pode ser autorizado.");
      }
      
      // Verifica se o aprovador é o supervisor ou responsável
      const linhas = lerJSON(ARQ_LINHAS_PRODUCAO, []);
      const linha = linhas.find(l => l.id === producao.linhaId);
      
      let autorizado = false;
      if (linha && linha.supervisorId === dados.aprovadoPor) {
        autorizado = true;
      } else if (empresa.responsavelId === dados.aprovadoPor) {
        autorizado = true;
      }
      
      if (!autorizado) {
        throw new Error("Apenas o supervisor da linha ou o responsável da empresa podem aprovar esta produção");
      }
      
      producoes[idx].status = dados.status;
      producoes[idx].aprovadoPor = dados.aprovadoPor;
      producoes[idx].dataAprovacao = new Date().toISOString();
      producoes[idx].observacao = dados.observacao || producoes[idx].observacao;
      escreverJSON(ARQ_PRODUCAO_DIARIA, producoes);
      
      if (dados.status === "aprovado") {
        const valor = producoes[idx].valorTotal || 0;
        if (valor > 0) {
          const profs = lerJSON(ARQ_PROFISSIONAIS, []);
          const profIdx = profs.findIndex(p => p.id === producoes[idx].profissionalId);
          if (profIdx !== -1) {
            profs[profIdx].saldoALMA = (profs[profIdx].saldoALMA || 0) + valor;
            escreverJSON(ARQ_PROFISSIONAIS, profs);
          }
          
          // Debita da empresa
          const empIdx = empresas.findIndex(e => e.id === producoes[idx].empresaId);
          if (empIdx !== -1) {
            empresas[empIdx].saldoALMA = (empresas[empIdx].saldoALMA || 0) - valor;
            escreverJSON(ARQ_EMPRESAS, empresas);
          }
          
          // 🔥 REGISTRA QUE O PAGAMENTO FOI AUTORIZADO COM SENHA
          const transacoes = lerJSON(ARQ_TRANSACOES, []);
          transacoes.push({
            id: gerarID(),
            empresaId: producoes[idx].empresaId,
            profissionalId: producoes[idx].profissionalId,
            producaoId: producoes[idx].id,
            tipo: "pagamento_autorizado",
            valor: valor,
            descricao: `Pagamento autorizado via senha de liberação - Produção: ${producoes[idx].id}`,
            autorizadoPor: dados.aprovadoPor,
            data: new Date().toISOString()
          });
          escreverJSON(ARQ_TRANSACOES, transacoes);
        }
      }
      
      return { ok: true };
    }

    // ========== VERIFICAR SENHA DE LIBERAÇÃO ==========
    case "verificar_senha_liberacao": {
      const { empresaId, senha } = dados;
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const empresa = empresas.find(e => e.id === empresaId);
      if (!empresa) throw new Error("Empresa não encontrada");
      
      let senhaCorreta;
      try {
        const bytes = Utilities.base64Decode(empresa.senhaLiberacao);
        senhaCorreta = Utilities.newBlob(bytes).getDataAsString();
      } catch (e) {
        senhaCorreta = empresa.senhaLiberacao || empresa.senha;
      }
      
      return { 
        ok: true, 
        valida: senha === senhaCorreta 
      };
    }

    // ========== VERIFICAÇÃO DE CAIXA DA EMPRESA ==========
    case "verificar_caixa_empresa": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const empresa = empresas.find(e => e.id === dados.empresaId);
      if (!empresa) throw new Error("Empresa não encontrada");
      const saldo = empresa.saldoALMA || 0;
      const valorNecessario = dados.valorNecessario || 0;
      return {
        ok: true,
        saldo: saldo,
        valorNecessario: valorNecessario,
        suficiente: saldo >= valorNecessario
      };
    }

    case "debitar_caixa_empresa": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const idx = empresas.findIndex(e => e.id === dados.empresaId);
      if (idx === -1) throw new Error("Empresa não encontrada");
      const saldoAtual = empresas[idx].saldoALMA || 0;
      if (saldoAtual < dados.valor) throw new Error("Saldo insuficiente");
      empresas[idx].saldoALMA = saldoAtual - dados.valor;
      escreverJSON(ARQ_EMPRESAS, empresas);
      
      // Registra transação
      const transacoes = lerJSON(ARQ_TRANSACOES, []);
      transacoes.push({
        id: gerarID(),
        empresaId: dados.empresaId,
        tipo: "debito_empresa",
        valor: dados.valor,
        descricao: dados.descricao || "Débito de caixa da empresa",
        data: new Date().toISOString()
      });
      escreverJSON(ARQ_TRANSACOES, transacoes);
      
      return { ok: true, novoSaldo: empresas[idx].saldoALMA };
    }

    case "creditar_caixa_empresa": {
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const idx = empresas.findIndex(e => e.id === dados.empresaId);
      if (idx === -1) throw new Error("Empresa não encontrada");
      empresas[idx].saldoALMA = (empresas[idx].saldoALMA || 0) + dados.valor;
      escreverJSON(ARQ_EMPRESAS, empresas);
      
      const transacoes = lerJSON(ARQ_TRANSACOES, []);
      transacoes.push({
        id: gerarID(),
        empresaId: dados.empresaId,
        tipo: "credito_empresa",
        valor: dados.valor,
        descricao: dados.descricao || "Crédito de caixa da empresa",
        data: new Date().toISOString()
      });
      escreverJSON(ARQ_TRANSACOES, transacoes);
      
      return { ok: true, novoSaldo: empresas[idx].saldoALMA };
    }

    // ========== AUTENTICAÇÃO DE EMPRESA ==========
    case "autenticar_empresa": {
      const { email, senha } = dados;
      const empresas = lerJSON(ARQ_EMPRESAS, []);
      const empresa = empresas.find(e => e.email.toLowerCase() === email.toLowerCase());
      if (!empresa) throw new Error("Empresa não encontrada");
      
      let guardada = empresa.senha;
      try { guardada = Utilities.newBlob(Utilities.base64Decode(empresa.senha)).getDataAsString(); } catch (e) {}
      if (guardada !== senha) throw new Error("Senha incorreta");
      
      return { tipo: "empresa", usuario: empresa };
    }

    // ========== AÇÕES ADICIONAIS (CRÉDITO/DÉBITO MANUAL) ==========
    case "creditar_saldo": {
      const { usuarioId, tipo, valor } = dados;
      if (tipo === "cliente") {
        const clientes = lerJSON(ARQ_CLIENTES, []);
        const cliente = clientes.find(c => c.id === usuarioId);
        if (!cliente) throw new Error("Cliente não encontrado");
        cliente.saldoALMA = (cliente.saldoALMA || 0) + valor;
        escreverJSON(ARQ_CLIENTES, clientes);
        return { ok: true, novoSaldo: cliente.saldoALMA };
      } else if (tipo === "profissional") {
        const profs = lerJSON(ARQ_PROFISSIONAIS, []);
        const prof = profs.find(p => p.id === usuarioId);
        if (!prof) throw new Error("Profissional não encontrado");
        prof.saldoALMA = (prof.saldoALMA || 0) + valor;
        escreverJSON(ARQ_PROFISSIONAIS, profs);
        return { ok: true, novoSaldo: prof.saldoALMA };
      }
      throw new Error("Tipo inválido");
    }
    case "debitar_saldo": {
      const { usuarioId, tipo, valor } = dados;
      if (tipo === "cliente") {
        const clientes = lerJSON(ARQ_CLIENTES, []);
        const cliente = clientes.find(c => c.id === usuarioId);
        if (!cliente) throw new Error("Cliente não encontrado");
        if ((cliente.saldoALMA || 0) < valor) throw new Error("Saldo insuficiente");
        cliente.saldoALMA -= valor;
        escreverJSON(ARQ_CLIENTES, clientes);
        return { ok: true, novoSaldo: cliente.saldoALMA };
      } else if (tipo === "profissional") {
        const profs = lerJSON(ARQ_PROFISSIONAIS, []);
        const prof = profs.find(p => p.id === usuarioId);
        if (!prof) throw new Error("Profissional não encontrado");
        if ((prof.saldoALMA || 0) < valor) throw new Error("Saldo insuficiente");
        prof.saldoALMA -= valor;
        escreverJSON(ARQ_PROFISSIONAIS, profs);
        return { ok: true, novoSaldo: prof.saldoALMA };
      }
      throw new Error("Tipo inválido");
    }

    // ========== ADMIN ROOT (seguro no backend) ==========
    case "admin_login_root": {
      return admin_login_root();
    }
    case "admin_verificar": {
      return admin_verificar(dados);
    }
    case "admin_gerar_token": {
      return admin_gerar_token();
    }
    case "admin_validar_token": {
      return admin_validar_token(dados);
    }
    case "admin_info": {
      return admin_info();
    }

    // ========== TAXA ADMINISTRATIVA (receita da plataforma) ==========
    case "pagar_taxa_plataforma": {
      // Registra a receita da taxa administrativa no arquivo de transações
      const transacoes = lerJSON(ARQ_TRANSACOES, []);
      transacoes.push({
        id: gerarID(),
        tipo: "taxa_administrativa",
        valor: dados.valor,
        chatId: dados.chatId || "",
        descricao: dados.descricao || "Taxa administrativa",
        data: new Date().toISOString()
      });
      escreverJSON(ARQ_TRANSACOES, transacoes);
      return { ok: true, mensagem: "Taxa registrada" };
    }

    // ========== ALTERAR SENHA ==========
    case "alterar_senha_profissional": {
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      const idx = profs.findIndex(p => p.id === dados.id);
      if (idx === -1) throw new Error("Profissional não encontrado");
      profs[idx].senha = Utilities.base64Encode(dados.novaSenha);
      escreverJSON(ARQ_PROFISSIONAIS, profs);
      return { ok: true, mensagem: "Senha alterada com sucesso" };
    }
    case "alterar_senha_cliente": {
      const clientes = lerJSON(ARQ_CLIENTES, []);
      const idx = clientes.findIndex(c => c.id === dados.id);
      if (idx === -1) throw new Error("Cliente não encontrado");
      clientes[idx].senha = Utilities.base64Encode(dados.novaSenha);
      escreverJSON(ARQ_CLIENTES, clientes);
      return { ok: true, mensagem: "Senha alterada com sucesso" };
    }

    // ========== FOTO DE PERFIL (AVATAR / CAPA) ==========
    case "atualizar_foto_perfil": {
      const { profissionalId, tipo, url } = dados;
      const profs = lerJSON(ARQ_PROFISSIONAIS, []);
      const idx = profs.findIndex(p => p.id === profissionalId);
      if (idx === -1) throw new Error("Profissional não encontrado");
      if (tipo === "avatar") {
        profs[idx].avatar = url;
      } else if (tipo === "capa" || tipo === "coverPhoto") {
        profs[idx].coverPhoto = url;
      }
      escreverJSON(ARQ_PROFISSIONAIS, profs);
      // Atualiza também no perfil extra se existir
      const perfis = lerJSON(ARQ_PERFIL_EXTRA, {});
      if (perfis[profissionalId]) {
        if (tipo === "avatar") perfis[profissionalId].avatar = url;
        if (tipo === "capa" || tipo === "coverPhoto") perfis[profissionalId].coverPhoto = url;
        escreverJSON(ARQ_PERFIL_EXTRA, perfis);
      }
      return { ok: true, url: url };
    }

    default:
      throw new Error(`Ação desconhecida: ${acao}`);
  }
}

// ==========================================
// CONFIGURAR TRIGGER (executar uma vez)
// ==========================================
function configurarTrigger() {
  // Remove triggers existentes para evitar duplicação
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(trigger => {
    if (trigger.getHandlerFunction() === "processarFila") {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Cria novo trigger
  ScriptApp.newTrigger("processarFila")
    .timeBased()
    .everyMinutes(1)
    .create();
  
  console.log("✅ Trigger configurado: processarFila será executado a cada 1 minuto");
}

// ==========================================
// FUNÇÃO DE TESTE RÁPIDO
// ==========================================
function testarBackend() {
  console.log("🧪 Testando backend...");
  
  // Testa inicialização
  const init = inicializarSistema();
  console.log("Inicialização:", init);
  
  // Testa configuração do trigger
  configurarTrigger();
  
  // Verifica estrutura
  const estrutura = verificarEstrutura();
  console.log("Estrutura:", estrutura);
  
  return {
    inicializacao: init,
    estrutura: estrutura,
    triggerConfigurado: true
  };
}

// ==========================================
// ADMIN ROOT (seguro no backend) - CORRIGIDO
// ==========================================

const ADMIN_ROOT = {
  id: "admin_root_001",
  nome: "Administrador Master",
  email: "admin@maridoaluguel.com",
  root: true
};

function criarAdminRoot() {
  const clientes = lerJSON(ARQ_CLIENTES, []);
  
  // Verifica se já existe
  const existe = clientes.find(c => c.email === "admin@maridoaluguel.com");
  if (existe) {
    console.log("Admin root já existe.");
    return existe;
  }
  
  // Cria o admin root com senha em texto puro (NÃO BASE64 para facilitar)
  const adminRoot = {
    id: "admin_root_001",
    nome: "Administrador Master",
    email: "admin@maridoaluguel.com",
    senha: Utilities.base64Encode(senhaAdminDasPropriedades()),
    telefone: "+55 11 99999-9999",
    endereco: "Sede Administrativa",
    avatar: "",
    dataCadastro: new Date().toISOString(),
    saldoALMA: 999999,
    root: true
  };
  
  clientes.push(adminRoot);
  escreverJSON(ARQ_CLIENTES, clientes);
  console.log("✅ Admin root criado com sucesso!");
  return adminRoot;
}

function admin_login_root() {
  try {
    // Garante que o admin existe no banco
    const adminExistente = buscarClientePorEmail(ADMIN_ROOT.email);
    
    if (!adminExistente) {
      // Cria o admin com senha em texto puro
      const clientes = lerJSON(ARQ_CLIENTES, []);
      const novoAdmin = {
        id: ADMIN_ROOT.id,
        nome: ADMIN_ROOT.nome,
        email: ADMIN_ROOT.email,
        senha: Utilities.base64Encode(senhaAdminDasPropriedades()),
        telefone: "+55 11 99999-9999",
        endereco: "Sede Administrativa",
        avatar: "",
        dataCadastro: new Date().toISOString(),
        saldoALMA: 999999,
        root: true
      };
      clientes.push(novoAdmin);
      escreverJSON(ARQ_CLIENTES, clientes);
      console.log("✅ Admin root criado via login_root!");
    }
    
    return {
      ok: true,
      id: {
        id: ADMIN_ROOT.id,
        nome: ADMIN_ROOT.nome,
        email: ADMIN_ROOT.email
      }
    };
  } catch (err) {
    console.error("Erro em admin_login_root:", err);
    return { ok: false, erro: err.message };
  }
}

function admin_verificar(dados) {
  // Se dados for nulo ou não tiver email, já barra aqui
  if (!dados || !dados.email) {
    return { ok: false, mensagem: "Dados de verificação inválidos" };
  }

  const sessao = buscarClientePorEmail(dados.email);
  if (sessao && sessao.root) {
    return { ok: true, isAdmin: true };
  }
  return { ok: false, isAdmin: false };
}

function admin_gerar_token() {
  try {
    const token = Utilities.base64Encode(JSON.stringify({
      id: ADMIN_ROOT.id,
      email: ADMIN_ROOT.email,
      expira: Date.now() + 3600000
    }));
    return { ok: true, token: token };
  } catch (err) {
    console.error("Erro em admin_gerar_token:", err);
    return { ok: false, erro: err.message };
  }
}

function admin_validar_token(dados) {
  try {
    // CORREÇÃO: Verifica se dados existe
    if (!dados || typeof dados !== 'object') {
      return { ok: false };
    }
    
    const { token } = dados;
    if (!token) {
      return { ok: false };
    }
    
    const decoded = JSON.parse(Utilities.newBlob(Utilities.base64Decode(token)).getDataAsString());
    const isValid = decoded.id === ADMIN_ROOT.id && decoded.expira > Date.now();
    return { ok: isValid };
  } catch (err) {
    console.error("Erro em admin_validar_token:", err);
    return { ok: false };
  }
}

function admin_info() {
  return {
    ok: true,
    id: {
      id: ADMIN_ROOT.id,
      nome: ADMIN_ROOT.nome,
      email: ADMIN_ROOT.email
    }
  };
}

// ==========================================
// FUNÇÕES AUXILIARES PARA ADMIN ROOT
// ==========================================

function buscarClientePorEmail(email) {
  const clientes = lerJSON(ARQ_CLIENTES, []);
  return clientes.find(c => c.email === email) || null;
}

function cadastrarCliente(dados) {
  const clientes = lerJSON(ARQ_CLIENTES, []);
  const novo = {
    id: dados.id || gerarID(),
    nome: dados.nome,
    email: dados.email,
    senha: dados.senha,  // Mantém como veio (texto puro)
    telefone: dados.telefone,
    endereco: dados.endereco || "",
    avatar: dados.avatar || "",
    dataCadastro: new Date().toISOString(),
    saldoALMA: 0,
    root: dados.root || false
  };
  clientes.push(novo);
  escreverJSON(ARQ_CLIENTES, clientes);
  return novo;
}

// Função para corrigir a senha do admin existente (executar uma vez)
function corrigirSenhaAdmin() {
  const clientes = lerJSON(ARQ_CLIENTES, []);
  const adminIndex = clientes.findIndex(c => c.email === "admin@maridoaluguel.com");
  
  if (adminIndex !== -1) {
    clientes[adminIndex].senha = Utilities.base64Encode(senhaAdminDasPropriedades());
    escreverJSON(ARQ_CLIENTES, clientes);
    console.log("✅ Senha do admin atualizada.");
    return { ok: true, mensagem: "Senha corrigida" };
  } else {
    console.log("Admin não encontrado, criando novo...");
    return criarAdminRoot();
  }
}

function testarListarEmpresas() {
  console.log("🧪 Testando listar_empresas...");
  
  try {
    const resultado = executarAcao("listar_empresas", {});
    console.log("✅ Resultado:", resultado);
    return resultado;
  } catch (err) {
    console.error("❌ Erro:", err.message);
    return { erro: err.message };
  }
}
// ========== PADRÃO DE DIGNIDADE ==========
function padraoArquivo() {
  var it = DriveApp.getFilesByName('padrao_dignidade.json');
  return it.hasNext() ? it.next() : DriveApp.createFile('padrao_dignidade.json', '{"sup":[],"cert":[],"adesoes":[]}');
}
function padraoAcao(a, d) {
  var f = padraoArquivo(), db = JSON.parse(f.getBlob().getDataAsString());
  var mail = String(d.email || '').toLowerCase(), sup = String(d.supervisorEmail || '').toLowerCase();
  var salvar = function (r) { f.setContent(JSON.stringify(db)); return r; };
  if (a === 'sou_supervisor') return db.sup.filter(function (x) { return x.email === mail; });
  if (a === 'meus_certificados') return db.cert.filter(function (x) { return x.email === mail && x.aprovado; });
  if (a === 'pendentes') return db.cert.filter(function (x) { return x.empresaId === d.empresaId && !x.aprovado; });
  if (a === 'aderir') { db.adesoes.push({ email: mail, tipo: d.tipo, data: new Date().toISOString() }); return salvar(true); }
  if (a === 'designar') {
    if (!mail || !d.obra) throw new Error('Informe e-mail e obra.');
    db.sup.push({ email: mail, obra: d.obra, empresaId: d.empresaId, empresaNome: d.empresaNome }); return salvar(true);
  }
  if (a === 'emitir') {
    var v = db.sup.filter(function (x) { return x.email === sup && x.empresaId === d.empresaId && x.obra === d.obra; })[0];
    if (!v) throw new Error('Supervisor não designado para esta obra.');
    if (mail === sup) throw new Error('O supervisor não pode certificar a si mesmo.');
    d.email = mail; d.supervisorEmail = sup; d.empresaNome = v.empresaNome; d.aprovado = false;
    d.codigo = Utilities.getUuid().slice(0, 8).toUpperCase(); db.cert.push(d); return salvar(d.codigo);
  }
  if (a === 'aprovar') {
    var c = db.cert.filter(function (x) { return x.codigo === d.codigo && x.empresaId === d.empresaId; })[0];
    if (!c) throw new Error('Certificado não encontrado.');
    c.aprovado = true; return salvar(true);
  }
  throw new Error('Ação desconhecida.');
}

// A senha do admin fica só nas Propriedades do script (ADMIN_SENHA), nunca no código.
// Para trocar: defina ADMIN_SENHA e rode corrigirSenhaAdmin() uma vez pelo editor.
function senhaAdminDasPropriedades() {
  const s = PropertiesService.getScriptProperties().getProperty('ADMIN_SENHA');
  if (!s || s.length < 12) throw new Error('Defina ADMIN_SENHA (12+ caracteres) nas Propriedades do script.');
  return s;
}
