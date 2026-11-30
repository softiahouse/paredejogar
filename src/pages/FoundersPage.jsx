// src/pages/FoundersPage.jsx
// Dashboard interno dos founders: metricas globais + CRM de prospeccao de municipios.
// Auth por senha compartilhada (RPC painel_founders no Supabase).

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import '../portal.css'

// ============ CONSTANTES ============
const CHAVE_SESSAO = 'pdj_founders_senha'

const STATUS_OPCOES = [
  { id: 'contato',     rotulo: 'Contato',     cor: '#9AA0A6' },
  { id: 'negociando',  rotulo: 'Negociando',  cor: '#E8A000' },
  { id: 'fechada',     rotulo: 'Fechada',     cor: '#3B6D11' },
  { id: 'descartada',  rotulo: 'Descartada',  cor: '#C44' },
]
const STATUS_INFO = Object.fromEntries(STATUS_OPCOES.map((s) => [s.id, s]))

// Silhueta aproximada do RS (lat, lng) — contorno horário comecando do noroeste.
// Nao e cartografia exata, e uma forma estilizada reconhecivel.
const RS_CONTORNO = [
  [-27.30, -53.50], // noroeste (Irai)
  [-27.20, -52.60], // norte
  [-27.90, -51.30], // nordeste
  [-28.50, -50.00], // topo litoral
  [-29.33, -49.73], // Torres (NE litoral)
  [-30.00, -50.20], // litoral
  [-31.00, -50.90], // Pelotas
  [-32.03, -52.10], // Rio Grande
  [-33.10, -52.70], // sul da costa
  [-33.75, -53.37], // Chui (ponta sul)
  [-32.56, -53.37], // Jaguarao
  [-31.33, -54.10], // Bage
  [-30.89, -55.53], // Santana do Livramento
  [-30.38, -56.45], // Quarai
  [-30.20, -57.65], // Barra do Quarai (ponta oeste)
  [-29.76, -57.09], // Uruguaiana
  [-28.66, -56.00], // Sao Borja
  [-27.90, -55.12], // Porto Xavier
]

// ViewBox do mapa (relacao proporcional ao RS real)
const MAPA_W = 720
const MAPA_H = 600
// Bounds: minLat, maxLat, minLng, maxLng com um pouco de margem
const BOUNDS = { minLat: -34.0, maxLat: -26.9, minLng: -58.1, maxLng: -49.3 }

function projetar(lat, lng) {
  const { minLat, maxLat, minLng, maxLng } = BOUNDS
  const x = ((lng - minLng) / (maxLng - minLng)) * MAPA_W
  const y = ((maxLat - lat) / (maxLat - minLat)) * MAPA_H
  return [x, y]
}

const SLUG_RE = /^[a-z0-9-]{2,40}$/

function slugify(txt) {
  return (txt || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // tira acentos
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

const fmtNum = (n) => Number(n || 0).toLocaleString('pt-BR')
const fmtDt = (iso) => iso ? new Date(iso).toLocaleDateString('pt-BR') : '—'

// ============ COMPONENTE ============
export default function FoundersPage() {
  const [senha, setSenha] = useState('')
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  async function entrar(cod) {
    setCarregando(true); setErro('')
    const { data, error } = await supabase.rpc('painel_founders', { p_codigo: cod })
    setCarregando(false)
    if (error) { setErro('Nao foi possivel carregar o painel agora. Tente novamente.'); return }
    if (!data?.ok) {
      setErro('Senha incorreta.')
      try { window.sessionStorage.removeItem(CHAVE_SESSAO) } catch { /* sem storage */ }
      return
    }
    try { window.sessionStorage.setItem(CHAVE_SESSAO, cod) } catch { /* sem storage */ }
    setDados(data)
  }

  // Recarrega mantendo a senha em memoria
  async function recarregar() {
    let cod = null
    try { cod = window.sessionStorage.getItem(CHAVE_SESSAO) } catch { /* sem storage */ }
    if (cod) await entrar(cod)
  }

  useEffect(() => {
    let salvo = null
    try { salvo = window.sessionStorage.getItem(CHAVE_SESSAO) } catch { /* sem storage */ }
    if (salvo) entrar(salvo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function sair() {
    try { window.sessionStorage.removeItem(CHAVE_SESSAO) } catch { /* sem storage */ }
    setDados(null); setSenha('')
  }

  return (
    <div className="pt" style={{ minHeight: '100vh', background: '#0E1A08' }}>
      <div className="pt-sky" aria-hidden="true">
        <span className="s1" /><span className="s2" /><span className="s3" /><span className="s4" />
      </div>

      <header className="pt-nav">
        <div className="pt-nav-bar pt-glass">
          <Link to="/" className="pt-nav-logo" aria-label="Instituto ISTOP, inicio">
            <img src="/logo-instituto-istop.svg" alt="Instituto ISTOP" />
          </Link>
          <span style={pillStyle}>Founders · interno</span>
          {dados && (
            <button type="button" onClick={sair} style={btnLogout}>Sair</button>
          )}
        </div>
      </header>

      <main className="pt-main">
        {!dados ? (
          <section className="pt-glass" style={loginBox}>
            <h1 style={{ marginTop: 0 }}>Dashboard dos founders</h1>
            <p style={{ color: '#777' }}>
              Painel interno — metricas globais do PareDeJogar e CRM de prospeccao de municipios.
            </p>
            <form onSubmit={(e) => { e.preventDefault(); if (senha.trim()) entrar(senha.trim()) }}>
              <label htmlFor="senha" style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
                Senha de acesso
              </label>
              <input
                id="senha"
                value={senha}
                onChange={(e) => setSenha(e.target.value.toUpperCase())}
                type="password"
                placeholder="Digite a senha"
                autoComplete="current-password"
                autoCapitalize="characters"
                style={inputStyle}
              />
              {erro && <p style={{ color: '#C44', marginTop: 10 }} role="alert">{erro}</p>}
              <button type="submit" className="pt-btn pt-btn--solid" disabled={carregando} style={{ marginTop: 14 }}>
                {carregando ? 'Verificando...' : 'Entrar'}
              </button>
            </form>
          </section>
        ) : (
          <Dashboard dados={dados} onReload={recarregar} />
        )}
      </main>
    </div>
  )
}

// ============ DASHBOARD INTERNO ============
function Dashboard({ dados, onReload }) {
  return (
    <>
      <section style={{ padding: '24px 0 8px' }}>
        <h1 style={{ margin: 0, color: '#fff' }}>Visao geral</h1>
        <p style={{ color: 'rgba(255,255,255,0.6)', marginTop: 6 }}>
          Atualizado em {new Date(dados.atualizado_em).toLocaleString('pt-BR')}
        </p>
      </section>

      <KPIs totais={dados.totais_globais || {}} porStatus={dados.por_status || {}} />

      <div style={gridMapa}>
        <section className="pt-glass" style={cardStyle}>
          <h2 style={h2Style}>Mapa do Rio Grande do Sul</h2>
          <MapaRS cidades={dados.cidades || []} />
          <LegendaMapa />
        </section>

        <section className="pt-glass" style={cardStyle}>
          <h2 style={h2Style}>Adicionar cidade</h2>
          <FormAdicionar onPronto={onReload} />
        </section>
      </div>

      <section className="pt-glass" style={{ ...cardStyle, marginTop: 20 }}>
        <h2 style={h2Style}>Cidades no pipeline ({(dados.cidades || []).length})</h2>
        <ListaCidades cidades={dados.cidades || []} onReload={onReload} />
      </section>
    </>
  )
}

// ============ KPIs ============
function KPIs({ totais, porStatus }) {
  const kpis = [
    { k: 'acessos', rotulo: 'Acessos', val: totais.acessos },
    { k: 'cadastros', rotulo: 'Cadastros', val: totais.cadastros },
    { k: 'termometros', rotulo: 'Termometros', val: totais.termometros },
    { k: 'modulos', rotulo: 'Modulos concluidos', val: totais.modulos },
    { k: 'certificados', rotulo: 'Certificados', val: totais.certificados },
  ]
  const totalCidades = STATUS_OPCOES.reduce((a, s) => a + (porStatus[s.id] || 0), 0)

  return (
    <>
      <div style={kpiGrid}>
        {kpis.map((k) => (
          <div key={k.k} className="pt-glass" style={kpiBox}>
            <b style={kpiNum}>{fmtNum(k.val)}</b>
            <span style={kpiLabel}>{k.rotulo}</span>
          </div>
        ))}
      </div>

      <div style={{ ...kpiGrid, marginTop: 14 }}>
        {STATUS_OPCOES.map((s) => (
          <div key={s.id} className="pt-glass" style={{ ...kpiBox, borderLeft: `4px solid ${s.cor}` }}>
            <b style={kpiNum}>{fmtNum(porStatus[s.id] || 0)}</b>
            <span style={kpiLabel}>{s.rotulo}</span>
          </div>
        ))}
        <div className="pt-glass" style={{ ...kpiBox, borderLeft: `4px solid #fff` }}>
          <b style={kpiNum}>{fmtNum(totalCidades)}</b>
          <span style={kpiLabel}>Cidades no pipeline</span>
        </div>
      </div>
    </>
  )
}

// ============ MAPA DO RS ============
function MapaRS({ cidades }) {
  // Contorno do RS como polygon fechado
  const pontosContorno = RS_CONTORNO.map((p) => projetar(p[0], p[1]).join(',')).join(' ')

  // So plota as cidades que tem lat/lng
  const comCoord = cidades.filter((c) => c.lat != null && c.lng != null)

  return (
    <div style={{ width: '100%', overflow: 'auto' }}>
      <svg viewBox={`0 0 ${MAPA_W} ${MAPA_H}`}
           style={{ width: '100%', height: 'auto', maxWidth: 820, display: 'block', margin: '0 auto' }}
           role="img"
           aria-label="Mapa estilizado do Rio Grande do Sul com cidades em prospecao">
        <defs>
          <linearGradient id="rsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(125,199,66,0.18)" />
            <stop offset="100%" stopColor="rgba(59,109,17,0.28)" />
          </linearGradient>
        </defs>
        <polygon points={pontosContorno} fill="url(#rsFill)" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinejoin="round" />

        {comCoord.map((c) => {
          const [x, y] = projetar(c.lat, c.lng)
          const cor = STATUS_INFO[c.status]?.cor || '#999'
          const raio = c.status === 'fechada' ? 11 : 9
          return (
            <g key={c.slug}>
              {/* halo com cor do status */}
              <circle cx={x} cy={y} r={raio + 6} fill={cor} opacity="0.22" />
              {/* circulo principal */}
              <circle cx={x} cy={y} r={raio} fill={cor} stroke="#fff" strokeWidth="2.5">
                <title>{c.nome} ({c.uf}) — {STATUS_INFO[c.status]?.rotulo}</title>
              </circle>
              <text x={x} y={y - raio - 10} textAnchor="middle"
                    fontSize="13" fontWeight="700" fill="#fff"
                    style={{ paintOrder: 'stroke', stroke: 'rgba(0,0,0,0.55)', strokeWidth: 3 }}>
                {c.nome}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function LegendaMapa() {
  return (
    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 12, justifyContent: 'center' }}>
      {STATUS_OPCOES.map((s) => (
        <span key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.75)', fontSize: 14 }}>
          <span style={{ width: 12, height: 12, borderRadius: '50%', background: s.cor, display: 'inline-block' }} />
          {s.rotulo}
        </span>
      ))}
    </div>
  )
}

// ============ FORM ADICIONAR CIDADE ============
function FormAdicionar({ onPronto }) {
  const [nome, setNome] = useState('')
  const [uf, setUf] = useState('RS')
  const [status, setStatus] = useState('contato')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [responsavel, setResponsavel] = useState('')
  const [notas, setNotas] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')

  const slugPreview = useMemo(() => slugify(nome), [nome])

  async function salvar(e) {
    e.preventDefault()
    setMsg('')
    const s = slugify(nome)
    if (!SLUG_RE.test(s)) { setMsg('Nome invalido.'); return }
    setSalvando(true)
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    const payload = {
      p_codigo: cod,
      p_slug: s,
      p_nome: nome.trim(),
      p_uf: uf.trim().toUpperCase(),
      p_status: status,
      p_lat: lat === '' ? null : Number(lat),
      p_lng: lng === '' ? null : Number(lng),
      p_responsavel: responsavel || null,
      p_notas: notas || null,
    }
    const { data, error } = await supabase.rpc('founders_add_cidade', payload)
    setSalvando(false)
    if (error || !data?.ok) { setMsg('Erro: ' + (error?.message || data?.erro || 'desconhecido')); return }
    setNome(''); setLat(''); setLng(''); setResponsavel(''); setNotas('')
    setStatus('contato')
    setMsg('Adicionada!')
    onPronto()
  }

  return (
    <form onSubmit={salvar} style={{ display: 'grid', gap: 10 }}>
      <label style={labelDark}>Nome da cidade *
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Alegrete" style={inputStyle} required />
        {slugPreview && <small style={{ color: 'rgba(255,255,255,0.5)' }}>slug: {slugPreview}</small>}
      </label>

      <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr', gap: 10 }}>
        <label style={labelDark}>UF
          <input value={uf} onChange={(e) => setUf(e.target.value)} maxLength={2} style={inputStyle} />
        </label>
        <label style={labelDark}>Status inicial
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
            {STATUS_OPCOES.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
          </select>
        </label>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <label style={labelDark}>Lat (opcional)
          <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="-29.76" type="number" step="0.0001" style={inputStyle} />
        </label>
        <label style={labelDark}>Lng (opcional)
          <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="-57.09" type="number" step="0.0001" style={inputStyle} />
        </label>
      </div>
      <small style={{ color: 'rgba(255,255,255,0.5)', marginTop: -6 }}>
        Sem coordenadas a cidade nao aparece no mapa, so na lista.
      </small>

      <label style={labelDark}>Responsavel (opcional)
        <input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="Quem esta negociando" style={inputStyle} />
      </label>
      <label style={labelDark}>Notas (opcional)
        <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
      </label>

      <button type="submit" className="pt-btn pt-btn--solid" disabled={salvando}>
        {salvando ? 'Salvando...' : 'Adicionar cidade'}
      </button>
      {msg && <p style={{ color: msg.startsWith('Erro') ? '#F88' : '#7DC742' }}>{msg}</p>}
    </form>
  )
}

// ============ LISTA / EDICAO ============
function ListaCidades({ cidades, onReload }) {
  if (!cidades.length) {
    return <p style={{ color: 'rgba(255,255,255,0.6)' }}>Nenhuma cidade no pipeline ainda.</p>
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thStyle}>Cidade</th>
            <th style={thStyle}>Status</th>
            <th style={thStyle}>Painel?</th>
            <th style={thStyle}>Responsavel</th>
            <th style={thStyle}>Acessos</th>
            <th style={thStyle}>Cadastros</th>
            <th style={thStyle}>Contato</th>
            <th style={thStyle}></th>
          </tr>
        </thead>
        <tbody>
          {cidades.map((c) => <LinhaCidade key={c.slug} cidade={c} onReload={onReload} />)}
        </tbody>
      </table>
    </div>
  )
}

function LinhaCidade({ cidade, onReload }) {
  const [status, setStatus] = useState(cidade.status)
  const [editando, setEditando] = useState(false)
  const [notas, setNotas] = useState(cidade.notas || '')
  const [responsavel, setResponsavel] = useState(cidade.responsavel || '')

  async function mudarStatus(novo) {
    setStatus(novo)
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_update_cidade', {
      p_codigo: cod, p_slug: cidade.slug, p_status: novo,
      p_lat: null, p_lng: null, p_responsavel: null, p_notas: null,
    })
    onReload()
  }

  async function salvarNotas() {
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_update_cidade', {
      p_codigo: cod, p_slug: cidade.slug, p_status: null,
      p_lat: null, p_lng: null, p_responsavel: responsavel, p_notas: notas,
    })
    setEditando(false)
    onReload()
  }

  async function apagar() {
    if (!window.confirm(`Apagar ${cidade.nome} do pipeline? (nao apaga do painel publico se ja existir)`)) return
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_delete_cidade', { p_codigo: cod, p_slug: cidade.slug })
    onReload()
  }

  const cor = STATUS_INFO[status]?.cor || '#999'

  return (
    <>
      <tr>
        <td style={tdStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: cor, display: 'inline-block' }} />
            <div>
              <div style={{ fontWeight: 600, color: '#fff' }}>{cidade.nome}</div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>{cidade.slug} · {cidade.uf}</div>
            </div>
          </div>
        </td>
        <td style={tdStyle}>
          <select value={status} onChange={(e) => mudarStatus(e.target.value)} style={selectInline}>
            {STATUS_OPCOES.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
          </select>
        </td>
        <td style={tdStyle}>
          {cidade.tem_painel ? (
            <Link to={`/gestao/${cidade.slug}`} target="_blank" style={{ color: '#7DC742', fontWeight: 600, fontSize: 13 }}>
              /gestao/{cidade.slug} ↗
            </Link>
          ) : (
            <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>—</span>
          )}
        </td>
        <td style={tdStyle}>
          <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>
            {cidade.responsavel || '—'}
          </span>
        </td>
        <td style={tdStyle}>{fmtNum(cidade.totais?.acessos)}</td>
        <td style={tdStyle}>{fmtNum(cidade.totais?.cadastros)}</td>
        <td style={tdStyle}>
          <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>{fmtDt(cidade.contato_em)}</span>
        </td>
        <td style={tdStyle}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => setEditando(!editando)} style={miniBtn}>
              {editando ? 'Fechar' : 'Editar'}
            </button>
            <button type="button" onClick={apagar} style={{ ...miniBtn, color: '#F88' }}>Apagar</button>
          </div>
        </td>
      </tr>
      {editando && (
        <tr>
          <td colSpan={8} style={{ ...tdStyle, background: 'rgba(0,0,0,0.25)' }}>
            <div style={{ display: 'grid', gap: 10, padding: 8 }}>
              <label style={labelDark}>Responsavel
                <input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} style={inputStyle} />
              </label>
              <label style={labelDark}>Notas
                <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
              </label>
              <div>
                <button type="button" className="pt-btn pt-btn--solid" onClick={salvarNotas}>Salvar</button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

// ============ ESTILOS ============
const loginBox = {
  maxWidth: 440, margin: '48px auto', padding: 32, borderRadius: 20,
  color: '#1a1a1a', background: 'rgba(255,255,255,0.92)',
}
const inputStyle = {
  width: '100%', padding: '10px 14px', borderRadius: 10,
  border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.08)',
  color: '#fff', fontFamily: 'inherit', fontSize: 15, marginTop: 4, boxSizing: 'border-box',
}
const labelDark = { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: 500 }
const pillStyle = {
  marginLeft: 'auto', padding: '6px 14px', borderRadius: 99,
  background: '#3B6D11', color: '#fff', fontSize: 13, fontWeight: 600,
}
const btnLogout = {
  marginLeft: 10, padding: '6px 14px', borderRadius: 99,
  background: 'rgba(255,255,255,0.1)', color: '#fff',
  border: '1px solid rgba(255,255,255,0.3)', fontSize: 13, cursor: 'pointer',
}
const h2Style = { marginTop: 0, marginBottom: 14, color: '#fff', fontSize: 18 }
const cardStyle = {
  padding: 24, borderRadius: 20, background: 'rgba(255,255,255,0.06)',
  border: '1px solid rgba(255,255,255,0.12)',
}
const gridMapa = {
  display: 'grid', gap: 20, marginTop: 20,
  gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
}
const kpiGrid = {
  display: 'grid', gap: 12, marginTop: 20,
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
}
const kpiBox = {
  padding: '14px 16px', borderRadius: 14, background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.14)',
  display: 'flex', flexDirection: 'column', gap: 2,
}
const kpiNum = { color: '#fff', fontSize: 24, fontWeight: 700, fontFamily: 'DM Serif Display, serif' }
const kpiLabel = { color: 'rgba(255,255,255,0.65)', fontSize: 13 }
const tableStyle = {
  width: '100%', borderCollapse: 'collapse', color: '#fff', fontSize: 14,
}
const thStyle = {
  textAlign: 'left', padding: '10px 12px',
  borderBottom: '1px solid rgba(255,255,255,0.15)',
  color: 'rgba(255,255,255,0.65)', fontWeight: 600, fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.04em',
}
const tdStyle = { padding: '12px', borderBottom: '1px solid rgba(255,255,255,0.08)', verticalAlign: 'middle' }
const selectInline = {
  padding: '6px 10px', borderRadius: 8,
  background: 'rgba(255,255,255,0.1)', color: '#fff',
  border: '1px solid rgba(255,255,255,0.2)', fontSize: 13, cursor: 'pointer',
}
const miniBtn = {
  padding: '6px 10px', borderRadius: 8,
  background: 'rgba(255,255,255,0.1)', color: '#fff',
  border: '1px solid rgba(255,255,255,0.2)', fontSize: 12, cursor: 'pointer',
}
