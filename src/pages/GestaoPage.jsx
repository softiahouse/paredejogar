// src/pages/GestaoPage.jsx — Painel da gestão pública (dados agregados e anônimos)
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import '../portal.css'
import './gestao.css'

const METRICAS = [
  { id: 'acessos', rotulo: 'Acessos', desc: 'Visitas ao site vindas da cidade' },
  { id: 'termometros', rotulo: 'Termômetros', desc: 'Autoavaliações respondidas' },
  { id: 'cadastros', rotulo: 'Cadastros', desc: 'Pessoas que criaram conta' },
  { id: 'modulos', rotulo: 'Módulos concluídos', desc: 'Etapas do programa finalizadas' },
  { id: 'certificados', rotulo: 'Certificados', desc: 'Programa completo' },
]
const NOMES_CIDADE = { 'sao-borja': 'São Borja (RS)', uruguaiana: 'Uruguaiana (RS)', itaara: 'Itaara (RS)', quarai: 'Quaraí (RS)' }
const NOMES_MOD = ['Interrupção', 'Sensibilização', 'Autorregulação', 'Reorganização', 'Prevenção de recaídas']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const fmtMes = (s) => { const [a, m] = s.split('-'); return `${MESES[Number(m) - 1]}/${a.slice(2)}` }
const fmtNum = (n) => Number(n || 0).toLocaleString('pt-BR')

function chaveSessao(slug) { return `pdj_gestao_${slug}` }

function GraficoMensal({ serie: serieToda, metrica }) {
  const [foco, setFoco] = useState(null)
  const [estreito, setEstreito] = useState(() => typeof window !== 'undefined' && window.innerWidth < 600)
  useEffect(() => {
    const f = () => setEstreito(window.innerWidth < 600)
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const serie = estreito ? serieToda.slice(-6) : serieToda
  const valores = serie.map((p) => Number(p[metrica.id] || 0))
  const max = Math.max(1, ...valores)
  const passo = Math.pow(10, Math.floor(Math.log10(max)))
  const topo = Math.ceil(max / passo) * passo
  const W = estreito ? 360 : 720, H = estreito ? 240 : 260, ml = 40, mb = 30, mt = 16
  const larg = (W - ml - 8) / serie.length
  const barra = Math.min(36, larg * 0.6)
  const y = (v) => mt + (H - mt - mb) * (1 - v / topo)
  const grades = [0, topo / 2, topo]

  return (
    <div className="gt-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${metrica.rotulo} por mês, últimos ${serie.length} meses`}>
        {grades.map((g) => (
          <g key={g}>
            <line x1={ml} x2={W - 8} y1={y(g)} y2={y(g)} className="gt-grid" />
            <text x={ml - 8} y={y(g) + 4} textAnchor="end" className="gt-axis">{fmtNum(g)}</text>
          </g>
        ))}
        {serie.map((p, i) => {
          const v = valores[i]
          const cx = ml + larg * i + larg / 2
          const h = Math.max(0, y(0) - y(v))
          return (
            <g key={p.mes}
               onMouseEnter={() => setFoco(i)} onMouseLeave={() => setFoco(null)}
               onFocus={() => setFoco(i)} onBlur={() => setFoco(null)} tabIndex={0}
               aria-label={`${fmtMes(p.mes)}: ${fmtNum(v)}`}>
              <rect x={ml + larg * i} y={mt} width={larg} height={H - mt - mb} fill="transparent" />
              {h > 0 && (
                <path className={foco === i ? 'gt-bar gt-bar--on' : 'gt-bar'}
                  d={`M${cx - barra / 2},${y(0)} V${y(v) + 4} q0,-4 4,-4 H${cx + barra / 2 - 4} q4,0 4,4 V${y(0)} Z`} />
              )}
              <text x={cx} y={H - 10} textAnchor="middle" className="gt-axis">{fmtMes(p.mes)}</text>
            </g>
          )
        })}
        <line x1={ml} x2={W - 8} y1={y(0)} y2={y(0)} className="gt-base" />
      </svg>
      {foco != null && (
        <div className="gt-tip" style={{ left: `${((ml + larg * foco + larg / 2) / W) * 100}%` }}>
          <b>{fmtNum(valores[foco])}</b> {metrica.rotulo.toLowerCase()}<span>{fmtMes(serie[foco].mes)}</span>
        </div>
      )}
    </div>
  )
}

export default function GestaoPage() {
  const { slug } = useParams()
  const [codigo, setCodigo] = useState('')
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [metricaId, setMetricaId] = useState('acessos')

  async function entrar(cod) {
    setCarregando(true); setErro('')
    const { data, error } = await supabase.rpc('painel_municipio', { p_slug: slug, p_codigo: cod })
    setCarregando(false)
    if (error) { setErro('Não foi possível carregar o painel agora. Tente de novo em alguns minutos.'); return }
    if (!data?.ok) {
      setErro('Senha incorreta. Confira a senha recebida da equipe do PareDeJogar.')
      try { window.sessionStorage.removeItem(chaveSessao(slug)) } catch { /* sem storage */ }
      return
    }
    try { window.sessionStorage.setItem(chaveSessao(slug), cod) } catch { /* sem storage */ }
    setDados(data)
  }

  useEffect(() => {
    let salvo = null
    try { salvo = window.sessionStorage.getItem(chaveSessao(slug)) } catch { /* sem storage */ }
    if (salvo) entrar(salvo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  const metrica = METRICAS.find((m) => m.id === metricaId)
  const maxMod = useMemo(() => Math.max(1, ...(dados?.modulos || []).map((m) => m.total)), [dados])
  const linkCidade = `https://paredejogar.com/?cidade=${slug}`

  return (
    <div className="pt gt">
      <div className="pt-sky" aria-hidden="true"><span className="s1" /><span className="s2" /><span className="s3" /><span className="s4" /></div>

      <header className="pt-nav">
        <div className="pt-nav-bar pt-glass">
          <Link to="/" className="pt-nav-logo" aria-label="Instituto ISTOP, início">
            <img src="/logo-instituto-istop.svg" alt="Instituto ISTOP" />
          </Link>
          <span className="gt-chip">Gestão pública</span>
        </div>
      </header>

      <main className="pt-main">
        {!dados ? (
          <section className="pt-glass gt-login">
            <h1>Painel da gestão pública</h1>
            <p className="gt-mun">Município: <strong>{NOMES_CIDADE[slug] || slug}</strong></p>
            <p>Acompanhe a adesão ao programa PareDeJogar no seu município. Os dados são agregados e anônimos.</p>
            <form onSubmit={(e) => { e.preventDefault(); if (codigo.trim()) entrar(codigo.trim()) }}>
              <label htmlFor="cod">Senha de acesso</label>
              <input id="cod" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                type="password" placeholder="Digite a senha" autoComplete="current-password" autoCapitalize="characters" />
              {erro && <p className="gt-erro" role="alert">{erro}</p>}
              <button type="submit" className="pt-btn pt-btn--solid" disabled={carregando}>
                {carregando ? 'Verificando...' : 'Entrar no painel'}
              </button>
            </form>
          </section>
        ) : (
          <>
            <section className="gt-head">
              <div>
                <h1>{dados.municipio.nome} ({dados.municipio.uf})</h1>
                <p>Programa PareDeJogar · atualizado em {new Date(dados.atualizado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>
              </div>
              <button type="button" className="pt-btn pt-btn--glass pt-btn--sm gt-noprint" onClick={() => window.print()}>Imprimir relatório</button>
            </section>

            <section className="gt-kpis" aria-label="Totais desde o início">
              {METRICAS.map((m) => (
                <div key={m.id} className="pt-glass gt-kpi">
                  <b>{fmtNum(dados.totais[m.id === 'modulos' ? 'modulos' : m.id] ?? 0)}</b>
                  <span>{m.rotulo}</span>
                  <small>{m.desc}</small>
                </div>
              ))}
            </section>
            {dados.totais.termometros_familia > 0 && (
              <p className="gt-nota">Dos termômetros, {fmtNum(dados.totais.termometros_familia)} foram respondidos por familiares.</p>
            )}

            <section className="pt-glass gt-card">
              <div className="gt-card-head">
                <h2>{metrica.rotulo} por mês</h2>
                <div className="pt-seg gt-noprint" role="group" aria-label="Indicador">
                  {METRICAS.map((m) => (
                    <button key={m.id} type="button" aria-pressed={metricaId === m.id} onClick={() => setMetricaId(m.id)}>{m.rotulo}</button>
                  ))}
                </div>
              </div>
              <GraficoMensal serie={dados.serie} metrica={metrica} />
              <details className="gt-tabela">
                <summary>Ver em tabela</summary>
                <table>
                  <thead><tr><th>Mês</th>{METRICAS.map((m) => <th key={m.id}>{m.rotulo}</th>)}</tr></thead>
                  <tbody>
                    {[...dados.serie].reverse().map((p) => (
                      <tr key={p.mes}><td>{fmtMes(p.mes)}</td>{METRICAS.map((m) => <td key={m.id}>{fmtNum(p[m.id])}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>

            <section className="pt-glass gt-card">
              <h2>Conclusões por módulo</h2>
              <p className="gt-sub">Quantas vezes cada etapa do programa ISTOP foi concluída por pessoas do município.</p>
              <div className="gt-mods">
                {dados.modulos.map((m) => (
                  <div key={m.modulo} className="gt-mod">
                    <span className="gt-mod-n">Módulo {m.modulo}<small>{NOMES_MOD[m.modulo - 1]}</small></span>
                    <span className="gt-mod-track"><i style={{ width: `${(m.total / maxMod) * 100}%` }} /></span>
                    <b>{fmtNum(m.total)}</b>
                  </div>
                ))}
              </div>
            </section>

            <section className="pt-glass gt-card gt-info">
              <h2>Como os dados são contados</h2>
              <ul>
                <li>Cada número é só uma contagem com cidade e data. Nenhum nome, e-mail ou resposta é guardado ou compartilhado (LGPD).</li>
                <li>A cidade vem do link oficial do município ou do campo opcional no cadastro.</li>
                <li>Link oficial para divulgar: <strong>{linkCidade}</strong></li>
              </ul>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
