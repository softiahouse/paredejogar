// Atribuição de município e registro de eventos anônimos para o painel da gestão.
// Guarda só a cidade no navegador; os eventos não levam nenhum dado pessoal.
import { supabase } from "./supabaseClient";

const CHAVE = "pdj_cidade";
const SLUG_OK = /^[a-z0-9-]{2,40}$/;

function ler(storage, chave) {
  try { return window[storage].getItem(chave); } catch { return null; }
}
function gravar(storage, chave, valor) {
  try { window[storage].setItem(chave, valor); } catch { /* navegador sem storage */ }
}

/** Lê ?cidade=slug da URL (link/QR da cidade) e guarda no navegador. */
export function capturarCidadeDaUrl() {
  try {
    const p = new URLSearchParams(window.location.search).get("cidade");
    if (p && SLUG_OK.test(p.toLowerCase())) gravar("localStorage", CHAVE, p.toLowerCase());
  } catch { /* ignora */ }
}

export function definirCidade(slug) {
  if (slug && SLUG_OK.test(slug)) gravar("localStorage", CHAVE, slug);
}

/** Cidade do usuário logado (cadastro) ou, se não houver, a do link. */
export async function cidadeAtual() {
  try {
    const { data } = await supabase.auth.getUser();
    const meta = data?.user?.user_metadata?.cidade;
    if (meta && SLUG_OK.test(meta)) return meta;
  } catch { /* sem sessão */ }
  return ler("localStorage", CHAVE);
}

/**
 * Registra um evento anônimo para a cidade, se houver.
 * `chaveUnica` evita contar o mesmo evento duas vezes neste navegador.
 */
export async function registrarEvento(tipo, { modulo = null, chaveUnica = null, porSessao = false } = {}) {
  try {
    const cidade = await cidadeAtual();
    if (!cidade) return;
    if (chaveUnica) {
      const k = `pdj_ev_${chaveUnica}_${cidade}`;
      const store = porSessao ? "sessionStorage" : "localStorage";
      if (ler(store, k)) return;
      gravar(store, k, "1");
    }
    await supabase.from("eventos_municipio").insert({ cidade, tipo, modulo });
  } catch { /* contagem nunca pode quebrar o site */ }
}

/** Municípios ativos, para o campo "Sua cidade" do cadastro. */
export async function listarMunicipios() {
  try {
    const { data } = await supabase.rpc("municipios_ativos");
    return data || [];
  } catch {
    return [];
  }
}
