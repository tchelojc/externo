// server.js — versão final corrigida
// Endpoint correto descoberto na documentação: /api/resultados/{sorteio}
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
const PORT = 3000;

// Endpoints corretos conforme documentação /api-publica
// {sorteio}: federal, pt, ptm, ptv, ptn, corujinha
const SORTEIOS = ["pt", "ptm", "ptv", "ptn", "corujinha", "federal"];

let cache = { at: 0, payload: null, workingSorteio: null };
const TTL_MS = 5 * 60 * 1000; // 5 minutos

async function fetchSorteio(sorteio) {
  const url = `https://deunobicho.online/api/resultados/${sorteio}`;
  const res = await fetch(url, {
    headers: {
      "Accept": "application/json",
      "User-Agent": "Mozilla/5.0 (compatible; SimuladorBicho/1.0)",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return { sorteio, json: await res.json() };
}

function processApiResponse(sorteio, json) {
  const records = [];

  // A API retorna um objeto com os dados do sorteio.
  // A estrutura exata pode variar; este parser tenta várias formas comuns.
  // Exemplo provável: { premios: [{milhar, dezena, grupo, animal}, ...], data: "2026-12-10", ... }
  
  const premios = json.premios || json.prizes || json.resultado?.premios || [];
  const dataOriginal = json.data || json.date || json.resultado?.data || new Date().toISOString().split("T")[0];
  
  // Converte data para "DD/MM"
  let dateFormatted;
  if (/^\d{4}-\d{2}-\d{2}/.test(dataOriginal)) {
    const [, mes, dia] = dataOriginal.split("T")[0].split("-");
    dateFormatted = `${parseInt(dia)}/${parseInt(mes)}`;
  } else if (/^\d{1,2}\/\d{1,2}/.test(dataOriginal)) {
    const parts = dataOriginal.split("/");
    dateFormatted = `${parseInt(parts[0])}/${parseInt(parts[1])}`;
  } else {
    const hoje = new Date();
    dateFormatted = `${hoje.getDate()}/${hoje.getMonth() + 1}`;
  }

  // Extrai os 5 milhares
  const milhares = [];
  if (Array.isArray(premios)) {
    for (let i = 0; i < Math.min(premios.length, 5); i++) {
      const p = premios[i];
      let milhar = null;
      if (typeof p === "object") {
        milhar = p.milhar || p.numero || p.number || p.thousand;
      } else {
        milhar = p;
      }
      if (milhar !== null && milhar !== undefined) {
        milhares.push(String(milhar).padStart(4, "0"));
      }
    }
  } else if (json.milhares && Array.isArray(json.milhares)) {
    for (let i = 0; i < Math.min(json.milhares.length, 5); i++) {
      milhares.push(String(json.milhares[i]).padStart(4, "0"));
    }
  }

  if (milhares.length === 5) {
    records.push({
      date: dateFormatted,
      period: sorteio.toUpperCase(),
      milhares,
    });
  }

  console.log(`[${sorteio}] ${milhares.length} milhares extraídos`);
  return records;
}

async function fetchAllResults() {
  const allRecords = [];

  // 1. Se já sabemos qual sorteio funciona, tenta ele primeiro
  const order = cache.workingSorteio
    ? [cache.workingSorteio, ...SORTEIOS.filter((s) => s !== cache.workingSorteio)]
    : SORTEIOS;

  for (const sorteio of order) {
    try {
      console.log(`Tentando: ${sorteio}`);
      const { json } = await fetchSorteio(sorteio);
      const records = processApiResponse(sorteio, json);
      if (records.length > 0) {
        cache.workingSorteio = sorteio;
        allRecords.push(...records);
        console.log(`✅ ${sorteio}: ${records.length} registro(s)`);
      } else {
        console.warn(`⚠️ ${sorteio}: resposta vazia ou formato desconhecido`);
      }
    } catch (err) {
      console.warn(`❌ ${sorteio}: ${err.message}`);
    }
  }

  return {
    updatedAt: new Date().toISOString(),
    source: "https://deunobicho.online/api/resultados",
    count: allRecords.length,
    records: allRecords,
  };
}

app.get("/api/results", async (req, res) => {
  try {
    const now = Date.now();
    if (!cache.payload || now - cache.at > TTL_MS) {
      console.log("\n=== Buscando resultados ===");
      cache.payload = await fetchAllResults();
      cache.at = now;
      console.log(`=== Concluído: ${cache.payload.count} registros ===\n`);
    }
    res.json(cache.payload);
  } catch (err) {
    console.error("[/api/results] Erro:", err.message);
    res.status(502).json({ error: err.message });
  }
});

app.get("/api/health", (_, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`\nServidor rodando em http://localhost:${PORT}`);
  console.log(`Endpoint: http://localhost:${PORT}/api/results`);
  console.log(`\nTestando API em: https://deunobicho.online/api/resultados/pt\n`);
});