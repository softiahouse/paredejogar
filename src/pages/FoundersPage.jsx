// src/pages/FoundersPage.jsx
// Dashboard interno dos founders: metricas globais + CRM de prospeccao de municipios.
// Auth por senha compartilhada (RPC painel_founders no Supabase).

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import '../portal.css'

// ============ CONSTANTES ============
const CHAVE_SESSAO = 'pdj_founders_senha'
const MEMBROS = ['Paulo', 'Marcelo', 'Joyce', 'José']

const STATUS_OPCOES = [
  { id: 'contato',     rotulo: 'Contato',     cor: '#9AA0A6' },
  { id: 'negociando',  rotulo: 'Negociando',  cor: '#E8A000' },
  { id: 'fechada',     rotulo: 'Fechada',     cor: '#3B6D11' },
  { id: 'descartada',  rotulo: 'Descartada',  cor: '#C44' },
]
const STATUS_INFO = Object.fromEntries(STATUS_OPCOES.map((s) => [s.id, s]))

const TAREFA_STATUS = [
  { id: 'a_fazer',      rotulo: 'A fazer',      cor: '#9AA0A6' },
  { id: 'em_andamento', rotulo: 'Em andamento', cor: '#E8A000' },
  { id: 'feita',        rotulo: 'Feita',        cor: '#3B6D11' },
  { id: 'bloqueada',    rotulo: 'Bloqueada',    cor: '#C44' },
]
const TAREFA_STATUS_INFO = Object.fromEntries(TAREFA_STATUS.map((s) => [s.id, s]))

const PRIORIDADES = [
  { id: 'alta',  rotulo: 'Alta',  cor: '#C44' },
  { id: 'media', rotulo: 'Média', cor: '#E8A000' },
  { id: 'baixa', rotulo: 'Baixa', cor: '#9AA0A6' },
]

const AGENDA_TIPOS = [
  { id: 'reuniao',  rotulo: 'Reunião',   icone: '👥' },
  { id: 'ligacao',  rotulo: 'Ligação',   icone: '📞' },
  { id: 'visita',   rotulo: 'Visita',    icone: '🚗' },
  { id: 'email',    rotulo: 'E-mail',    icone: '✉' },
  { id: 'outro',    rotulo: 'Outro',     icone: '•' },
]

const AGENDA_STATUS = [
  { id: 'agendado',   rotulo: 'Agendado',   cor: '#7DC742' },
  { id: 'feito',      rotulo: 'Feito',      cor: '#3B6D11' },
  { id: 'remarcado',  rotulo: 'Remarcado',  cor: '#E8A000' },
  { id: 'cancelado',  rotulo: 'Cancelado',  cor: '#9AA0A6' },
]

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
const ABAS = [
  { id: 'overview', rotulo: 'Visão geral' },
  { id: 'tarefas',  rotulo: 'Tarefas' },
  { id: 'horas',    rotulo: 'Horas' },
  { id: 'agenda',   rotulo: 'Agenda' },
]

function Dashboard({ dados, onReload }) {
  const [aba, setAba] = useState('overview')

  const cidades = dados.cidades || []
  const tarefas = dados.tarefas || []
  const horas = dados.horas || []
  const agenda = dados.agenda || []

  // Contadores pra mostrar nas abas (tipo badge)
  const tarefasAbertas = tarefas.filter((t) => t.status !== 'feita').length
  const agendaProximas = agenda.filter((a) => a.status === 'agendado' && new Date(a.data_hora) >= new Date()).length

  return (
    <>
      <section style={{ padding: '24px 0 8px' }}>
        <h1 style={{ margin: 0, color: '#fff' }}>Dashboard dos founders</h1>
        <p style={{ color: 'rgba(255,255,255,0.6)', marginTop: 6 }}>
          Atualizado em {new Date(dados.atualizado_em).toLocaleString('pt-BR')}
        </p>
      </section>

      {/* Abas */}
      <nav style={tabsWrap} role="tablist">
        {ABAS.map((a) => {
          const ativa = a.id === aba
          let badge = null
          if (a.id === 'tarefas' && tarefasAbertas > 0) badge = tarefasAbertas
          if (a.id === 'agenda' && agendaProximas > 0) badge = agendaProximas
          return (
            <button key={a.id} type="button" role="tab" aria-selected={ativa}
              onClick={() => setAba(a.id)}
              style={{ ...tabBtn, ...(ativa ? tabBtnAtiva : {}) }}>
              {a.rotulo}
              {badge != null && <span style={tabBadge}>{badge}</span>}
            </button>
          )
        })}
      </nav>

      {aba === 'overview' && (
        <>
          <KPIs totais={dados.totais_globais || {}} porStatus={dados.por_status || {}} />
          <div style={gridMapa}>
            <section style={cardStyle}>
              <h2 style={h2Style}>Mapa do Rio Grande do Sul</h2>
              <MapaRS cidades={cidades} />
              <LegendaMapa />
            </section>
            <section style={cardStyle}>
              <h2 style={h2Style}>Adicionar cidade</h2>
              <FormAdicionar onPronto={onReload} />
            </section>
          </div>
          <section style={{ ...cardStyle, marginTop: 20 }}>
            <h2 style={h2Style}>Cidades no pipeline ({cidades.length})</h2>
            <ListaCidades cidades={cidades} onReload={onReload} />
          </section>
        </>
      )}

      {aba === 'tarefas' && (
        <AbaTarefas tarefas={tarefas} cidades={cidades} onReload={onReload} />
      )}
      {aba === 'horas' && (
        <AbaHoras horas={horas} horasResumo={dados.horas_resumo || []}
                  tarefas={tarefas} cidades={cidades} onReload={onReload} />
      )}
      {aba === 'agenda' && (
        <AbaAgenda agenda={agenda} cidades={cidades} onReload={onReload} />
      )}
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
          <div key={k.k} style={kpiBox}>
            <b style={kpiNum}>{fmtNum(k.val)}</b>
            <span style={kpiLabel}>{k.rotulo}</span>
          </div>
        ))}
      </div>

      <div style={{ ...kpiGrid, marginTop: 14 }}>
        {STATUS_OPCOES.map((s) => (
          <div key={s.id} style={{ ...kpiBox, borderLeft: `4px solid ${s.cor}` }}>
            <b style={kpiNum}>{fmtNum(porStatus[s.id] || 0)}</b>
            <span style={kpiLabel}>{s.rotulo}</span>
          </div>
        ))}
        <div style={{ ...kpiBox, borderLeft: `4px solid #fff` }}>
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
            <stop offset="0%" stopColor="rgba(16,36,10,0.70)" />
            <stop offset="100%" stopColor="rgba(8,20,4,0.85)" />
          </linearGradient>
        </defs>
        <polygon points={pontosContorno} fill="url(#rsFill)" stroke="rgba(125,199,66,0.55)" strokeWidth="2" strokeLinejoin="round" />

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

// ============ ABA: TAREFAS (kanban simples) ============
function AbaTarefas({ tarefas, cidades, onReload }) {
  const [filtroResp, setFiltroResp] = useState('')
  const [novoAberto, setNovoAberto] = useState(false)

  const filtradas = filtroResp
    ? tarefas.filter((t) => t.responsavel === filtroResp)
    : tarefas

  const porStatus = Object.fromEntries(
    TAREFA_STATUS.map((s) => [s.id, filtradas.filter((t) => t.status === s.id)])
  )

  return (
    <>
      <section style={{ ...cardStyle, marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{ ...h2Style, margin: 0 }}>Tarefas ({filtradas.length})</h2>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={labelDark}>
              Filtrar por:&nbsp;
              <select value={filtroResp} onChange={(e) => setFiltroResp(e.target.value)} style={selectInline}>
                <option value="">Todos</option>
                {MEMBROS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setNovoAberto(!novoAberto)} className="pt-btn pt-btn--solid">
              {novoAberto ? 'Fechar' : '+ Nova tarefa'}
            </button>
          </div>
        </div>

        {novoAberto && (
          <FormTarefa cidades={cidades} onPronto={() => { setNovoAberto(false); onReload() }} />
        )}
      </section>

      <div style={kanbanGrid}>
        {TAREFA_STATUS.map((s) => (
          <section key={s.id} style={{ ...cardStyle, borderTop: `3px solid ${s.cor}` }}>
            <h3 style={{ margin: '0 0 12px', color: '#fff', fontSize: 15 }}>
              {s.rotulo} <span style={{ color: 'rgba(255,255,255,0.5)' }}>({porStatus[s.id].length})</span>
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {porStatus[s.id].length === 0 && (
                <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13, margin: 0 }}>—</p>
              )}
              {porStatus[s.id].map((t) => (
                <CardTarefa key={t.id} tarefa={t} cidades={cidades} onReload={onReload} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}

function FormTarefa({ cidades, onPronto }) {
  const [titulo, setTitulo] = useState('')
  const [descricao, setDescricao] = useState('')
  const [status, setStatus] = useState('a_fazer')
  const [prioridade, setPrioridade] = useState('media')
  const [responsavel, setResponsavel] = useState(MEMBROS[0])
  const [cidadeSlug, setCidadeSlug] = useState('')
  const [prazo, setPrazo] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')

  async function salvar(e) {
    e.preventDefault(); setMsg('')
    if (!titulo.trim()) { setMsg('Título obrigatório.'); return }
    setSalvando(true)
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    const { data, error } = await supabase.rpc('founders_tarefa_add', {
      p_codigo: cod, p_titulo: titulo, p_responsavel: responsavel,
      p_descricao: descricao || null, p_status: status, p_prioridade: prioridade,
      p_cidade_slug: cidadeSlug || null, p_prazo: prazo || null,
    })
    setSalvando(false)
    if (error || !data?.ok) { setMsg('Erro: ' + (error?.message || data?.erro || '')); return }
    onPronto()
  }

  return (
    <form onSubmit={salvar} style={{ display: 'grid', gap: 10, padding: 14, background: 'rgba(0,0,0,0.25)', borderRadius: 12 }}>
      <label style={labelDark}>Título *
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} style={inputStyle} required />
      </label>
      <label style={labelDark}>Descrição
        <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
      </label>
      <div style={grid3}>
        <label style={labelDark}>Responsável
          <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)} style={inputStyle}>
            {MEMBROS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label style={labelDark}>Prioridade
          <select value={prioridade} onChange={(e) => setPrioridade(e.target.value)} style={inputStyle}>
            {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
          </select>
        </label>
        <label style={labelDark}>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
            {TAREFA_STATUS.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
          </select>
        </label>
      </div>
      <div style={grid2}>
        <label style={labelDark}>Cidade (opcional)
          <select value={cidadeSlug} onChange={(e) => setCidadeSlug(e.target.value)} style={inputStyle}>
            <option value="">— sem cidade —</option>
            {cidades.map((c) => <option key={c.slug} value={c.slug}>{c.nome}</option>)}
          </select>
        </label>
        <label style={labelDark}>Prazo (opcional)
          <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} style={inputStyle} />
        </label>
      </div>
      <button type="submit" className="pt-btn pt-btn--solid" disabled={salvando}>
        {salvando ? 'Salvando...' : 'Criar tarefa'}
      </button>
      {msg && <p style={{ color: '#F88', margin: 0 }}>{msg}</p>}
    </form>
  )
}

function CardTarefa({ tarefa, cidades, onReload }) {
  const [editando, setEditando] = useState(false)
  const prio = PRIORIDADES.find((p) => p.id === tarefa.prioridade)
  const cidade = cidades.find((c) => c.slug === tarefa.cidade_slug)
  const atrasada = tarefa.prazo && tarefa.status !== 'feita' && new Date(tarefa.prazo) < new Date()

  async function mudarStatus(novo) {
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_tarefa_update', {
      p_codigo: cod, p_id: tarefa.id, p_status: novo,
      p_titulo: null, p_descricao: null, p_prioridade: null,
      p_responsavel: null, p_cidade_slug: null, p_prazo: null,
    })
    onReload()
  }
  async function apagar() {
    if (!window.confirm('Apagar esta tarefa?')) return
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_tarefa_delete', { p_codigo: cod, p_id: tarefa.id })
    onReload()
  }

  return (
    <div style={taskCard}>
      <div style={{ display: 'flex', alignItems: 'start', gap: 6, marginBottom: 6 }}>
        <span style={{ background: prio?.cor, color: '#fff', fontSize: 10, padding: '2px 6px', borderRadius: 99, textTransform: 'uppercase', fontWeight: 700 }}>
          {prio?.rotulo}
        </span>
        {atrasada && <span style={{ color: '#F88', fontSize: 11, fontWeight: 700 }}>⚠ atrasada</span>}
      </div>
      <div style={{ fontWeight: 600, color: '#fff', fontSize: 14 }}>{tarefa.titulo}</div>
      {tarefa.descricao && (
        <div style={{ color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 4 }}>{tarefa.descricao}</div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8, fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
        <span>👤 {tarefa.responsavel}</span>
        {cidade && <span>📍 {cidade.nome}</span>}
        {tarefa.prazo && <span>📅 {fmtDt(tarefa.prazo)}</span>}
      </div>
      <div style={{ display: 'flex', gap: 4, marginTop: 10 }}>
        <select value={tarefa.status} onChange={(e) => mudarStatus(e.target.value)} style={{ ...selectInline, fontSize: 11, padding: '4px 6px' }}>
          {TAREFA_STATUS.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
        </select>
        <button type="button" onClick={() => setEditando(!editando)} style={{ ...miniBtn, fontSize: 11 }}>{editando ? 'Fechar' : 'Editar'}</button>
        <button type="button" onClick={apagar} style={{ ...miniBtn, fontSize: 11, color: '#F88' }}>Apagar</button>
      </div>
      {editando && (
        <EditTarefa tarefa={tarefa} cidades={cidades} onPronto={() => { setEditando(false); onReload() }} />
      )}
    </div>
  )
}

function EditTarefa({ tarefa, cidades, onPronto }) {
  const [titulo, setTitulo] = useState(tarefa.titulo)
  const [descricao, setDescricao] = useState(tarefa.descricao || '')
  const [prioridade, setPrioridade] = useState(tarefa.prioridade)
  const [responsavel, setResponsavel] = useState(tarefa.responsavel)
  const [cidadeSlug, setCidadeSlug] = useState(tarefa.cidade_slug || '')
  const [prazo, setPrazo] = useState(tarefa.prazo || '')

  async function salvar() {
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_tarefa_update', {
      p_codigo: cod, p_id: tarefa.id,
      p_titulo: titulo, p_descricao: descricao,
      p_status: null, p_prioridade: prioridade,
      p_responsavel: responsavel, p_cidade_slug: cidadeSlug || null,
      p_prazo: prazo || null,
    })
    onPronto()
  }

  return (
    <div style={{ marginTop: 10, padding: 10, background: 'rgba(0,0,0,0.3)', borderRadius: 8, display: 'grid', gap: 8 }}>
      <input value={titulo} onChange={(e) => setTitulo(e.target.value)} style={{ ...inputStyle, fontSize: 13 }} />
      <textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={2} style={{ ...inputStyle, fontSize: 12, resize: 'vertical' }} />
      <div style={grid2}>
        <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)} style={{ ...inputStyle, fontSize: 12 }}>
          {MEMBROS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select value={prioridade} onChange={(e) => setPrioridade(e.target.value)} style={{ ...inputStyle, fontSize: 12 }}>
          {PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
        </select>
      </div>
      <div style={grid2}>
        <select value={cidadeSlug} onChange={(e) => setCidadeSlug(e.target.value)} style={{ ...inputStyle, fontSize: 12 }}>
          <option value="">— sem cidade —</option>
          {cidades.map((c) => <option key={c.slug} value={c.slug}>{c.nome}</option>)}
        </select>
        <input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} style={{ ...inputStyle, fontSize: 12 }} />
      </div>
      <button type="button" className="pt-btn pt-btn--solid" onClick={salvar} style={{ fontSize: 13 }}>Salvar</button>
    </div>
  )
}

// ============ ABA: HORAS ============
function AbaHoras({ horas, horasResumo, tarefas, cidades, onReload }) {
  const [novoAberto, setNovoAberto] = useState(false)
  const [filtroResp, setFiltroResp] = useState('')

  const filtradas = filtroResp ? horas.filter((h) => h.responsavel === filtroResp) : horas
  const totalFiltrado = filtradas.reduce((s, h) => s + Number(h.horas), 0)

  return (
    <>
      <section style={{ ...cardStyle, marginTop: 20 }}>
        <h2 style={h2Style}>Horas por membro</h2>
        <div style={kpiGrid}>
          {MEMBROS.map((m) => {
            const r = horasResumo.find((x) => x.responsavel === m) || { horas_30d: 0, horas_total: 0 }
            return (
              <div key={m} style={kpiBox}>
                <span style={{ ...kpiLabel, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>{m}</span>
                <b style={{ ...kpiNum, fontSize: 20 }}>{Number(r.horas_30d).toFixed(1)}h</b>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>últimos 30 dias · total {Number(r.horas_total).toFixed(1)}h</span>
              </div>
            )
          })}
        </div>
      </section>

      <section style={{ ...cardStyle, marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{ ...h2Style, margin: 0 }}>
            Lançamentos ({filtradas.length}) · {totalFiltrado.toFixed(1)}h
          </h2>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={labelDark}>
              Membro:&nbsp;
              <select value={filtroResp} onChange={(e) => setFiltroResp(e.target.value)} style={selectInline}>
                <option value="">Todos</option>
                {MEMBROS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setNovoAberto(!novoAberto)} className="pt-btn pt-btn--solid">
              {novoAberto ? 'Fechar' : '+ Lançar horas'}
            </button>
          </div>
        </div>

        {novoAberto && (
          <FormHoras tarefas={tarefas} cidades={cidades} onPronto={() => { setNovoAberto(false); onReload() }} />
        )}

        <div style={{ overflowX: 'auto', marginTop: 14 }}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Data</th>
                <th style={thStyle}>Membro</th>
                <th style={thStyle}>Horas</th>
                <th style={thStyle}>Descrição</th>
                <th style={thStyle}>Cidade</th>
                <th style={thStyle}></th>
              </tr>
            </thead>
            <tbody>
              {filtradas.length === 0 && (
                <tr><td style={tdStyle} colSpan={6}><em style={{ color: 'rgba(255,255,255,0.5)' }}>Nenhum lançamento.</em></td></tr>
              )}
              {filtradas.map((h) => {
                const cidade = cidades.find((c) => c.slug === h.cidade_slug)
                return (
                  <tr key={h.id}>
                    <td style={tdStyle}>{fmtDt(h.data)}</td>
                    <td style={tdStyle}>{h.responsavel}</td>
                    <td style={tdStyle}><b>{Number(h.horas).toFixed(1)}h</b></td>
                    <td style={tdStyle}>{h.descricao}</td>
                    <td style={tdStyle}>{cidade?.nome || '—'}</td>
                    <td style={tdStyle}>
                      <button type="button" onClick={async () => {
                        if (!window.confirm('Apagar este lançamento?')) return
                        const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
                        await supabase.rpc('founders_hora_delete', { p_codigo: cod, p_id: h.id })
                        onReload()
                      }} style={{ ...miniBtn, color: '#F88' }}>Apagar</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}

function FormHoras({ tarefas, cidades, onPronto }) {
  const hoje = new Date().toISOString().slice(0, 10)
  const [data, setData] = useState(hoje)
  const [horas, setHoras] = useState('')
  const [descricao, setDescricao] = useState('')
  const [responsavel, setResponsavel] = useState(MEMBROS[0])
  const [tarefaId, setTarefaId] = useState('')
  const [cidadeSlug, setCidadeSlug] = useState('')
  const [msg, setMsg] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault(); setMsg('')
    const h = Number(horas)
    if (!h || h <= 0 || h > 24) { setMsg('Horas inválidas (0 < horas ≤ 24).'); return }
    if (!descricao.trim()) { setMsg('Descrição obrigatória.'); return }
    setSalvando(true)
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    const { data: r, error } = await supabase.rpc('founders_hora_add', {
      p_codigo: cod, p_horas: h, p_descricao: descricao, p_responsavel: responsavel,
      p_data: data, p_tarefa_id: tarefaId ? Number(tarefaId) : null,
      p_cidade_slug: cidadeSlug || null,
    })
    setSalvando(false)
    if (error || !r?.ok) { setMsg('Erro: ' + (error?.message || r?.erro || '')); return }
    onPronto()
  }

  return (
    <form onSubmit={salvar} style={{ display: 'grid', gap: 10, padding: 14, background: 'rgba(0,0,0,0.25)', borderRadius: 12 }}>
      <div style={grid3}>
        <label style={labelDark}>Data
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} style={inputStyle} />
        </label>
        <label style={labelDark}>Horas *
          <input type="number" step="0.25" min="0.25" max="24" value={horas}
                 onChange={(e) => setHoras(e.target.value)} placeholder="Ex: 2.5" style={inputStyle} required />
        </label>
        <label style={labelDark}>Membro
          <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)} style={inputStyle}>
            {MEMBROS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
      </div>
      <label style={labelDark}>Descrição *
        <input value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="O que foi feito" style={inputStyle} required />
      </label>
      <div style={grid2}>
        <label style={labelDark}>Cidade (opcional)
          <select value={cidadeSlug} onChange={(e) => setCidadeSlug(e.target.value)} style={inputStyle}>
            <option value="">— sem cidade —</option>
            {cidades.map((c) => <option key={c.slug} value={c.slug}>{c.nome}</option>)}
          </select>
        </label>
        <label style={labelDark}>Tarefa (opcional)
          <select value={tarefaId} onChange={(e) => setTarefaId(e.target.value)} style={inputStyle}>
            <option value="">— sem tarefa —</option>
            {tarefas.map((t) => <option key={t.id} value={t.id}>{t.titulo}</option>)}
          </select>
        </label>
      </div>
      <button type="submit" className="pt-btn pt-btn--solid" disabled={salvando}>
        {salvando ? 'Salvando...' : 'Lançar horas'}
      </button>
      {msg && <p style={{ color: '#F88', margin: 0 }}>{msg}</p>}
    </form>
  )
}

// ============ ABA: AGENDA ============
function AbaAgenda({ agenda, cidades, onReload }) {
  const [novoAberto, setNovoAberto] = useState(false)
  const [filtro, setFiltro] = useState('proximos') // proximos | passados | todos

  const agora = new Date()
  const proximos = agenda.filter((a) => new Date(a.data_hora) >= agora && a.status !== 'cancelado')
  const passados = agenda.filter((a) => new Date(a.data_hora) < agora || a.status === 'feito')

  let lista = agenda
  if (filtro === 'proximos') lista = [...proximos].sort((a, b) => new Date(a.data_hora) - new Date(b.data_hora))
  if (filtro === 'passados') lista = [...passados].sort((a, b) => new Date(b.data_hora) - new Date(a.data_hora))

  return (
    <>
      <section style={{ ...cardStyle, marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <h2 style={{ ...h2Style, margin: 0 }}>Agenda ({lista.length})</h2>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', gap: 2, background: 'rgba(0,0,0,0.3)', borderRadius: 8, padding: 3 }}>
              {['proximos', 'passados', 'todos'].map((f) => (
                <button key={f} type="button" onClick={() => setFiltro(f)}
                  style={{
                    padding: '6px 12px', border: 'none', borderRadius: 6,
                    background: filtro === f ? '#3B6D11' : 'transparent',
                    color: '#fff', fontSize: 12, cursor: 'pointer', fontWeight: 600,
                  }}>
                  {f === 'proximos' ? 'Próximos' : f === 'passados' ? 'Passados' : 'Todos'}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setNovoAberto(!novoAberto)} className="pt-btn pt-btn--solid">
              {novoAberto ? 'Fechar' : '+ Novo compromisso'}
            </button>
          </div>
        </div>

        {novoAberto && (
          <FormAgenda cidades={cidades} onPronto={() => { setNovoAberto(false); onReload() }} />
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {lista.length === 0 && (
            <p style={{ color: 'rgba(255,255,255,0.5)', margin: 0 }}>Nada por aqui.</p>
          )}
          {lista.map((a) => <CardAgenda key={a.id} item={a} cidades={cidades} onReload={onReload} />)}
        </div>
      </section>
    </>
  )
}

function CardAgenda({ item, cidades, onReload }) {
  const tipo = AGENDA_TIPOS.find((t) => t.id === item.tipo)
  const statusInfo = AGENDA_STATUS.find((s) => s.id === item.status)
  const cidade = cidades.find((c) => c.slug === item.cidade_slug)
  const dh = new Date(item.data_hora)
  const dataStr = dh.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  async function mudarStatus(novo, resultado = null) {
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_agenda_update', {
      p_codigo: cod, p_id: item.id, p_status: novo, p_resultado: resultado,
      p_data_hora: null, p_titulo: null, p_tipo: null, p_participantes: null,
      p_cidade_slug: null, p_responsavel: null,
    })
    onReload()
  }
  async function apagar() {
    if (!window.confirm('Apagar este compromisso?')) return
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    await supabase.rpc('founders_agenda_delete', { p_codigo: cod, p_id: item.id })
    onReload()
  }
  async function marcarFeito() {
    const r = window.prompt('O que foi decidido/combinado? (resultado — opcional)')
    if (r === null) return
    await mudarStatus('feito', r || null)
  }

  return (
    <div style={{ ...cardStyle, padding: 16, borderLeft: `3px solid ${statusInfo?.cor}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 300px' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'rgba(255,255,255,0.65)', marginBottom: 4 }}>
            <span>{tipo?.icone} {tipo?.rotulo}</span>
            <span>·</span>
            <span>{dataStr}</span>
            <span style={{ background: statusInfo?.cor, color: '#fff', padding: '2px 8px', borderRadius: 99, fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
              {statusInfo?.rotulo}
            </span>
          </div>
          <div style={{ fontWeight: 600, color: '#fff', fontSize: 15 }}>{item.titulo}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6, fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>
            <span>👤 {item.responsavel}</span>
            {cidade && <span>📍 {cidade.nome}</span>}
            {item.participantes?.length > 0 && <span>👥 {item.participantes.join(', ')}</span>}
          </div>
          {item.resultado && (
            <div style={{ marginTop: 8, padding: 8, background: 'rgba(59,109,17,0.2)', borderLeft: '2px solid #7DC742', borderRadius: 4, fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>
              <b style={{ fontSize: 11, textTransform: 'uppercase', color: '#7DC742' }}>Resultado:</b><br />
              {item.resultado}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {item.status === 'agendado' && (
            <>
              <button type="button" onClick={marcarFeito} style={miniBtn}>Marcar feito</button>
              <button type="button" onClick={() => mudarStatus('remarcado')} style={miniBtn}>Remarcar</button>
              <button type="button" onClick={() => mudarStatus('cancelado')} style={miniBtn}>Cancelar</button>
            </>
          )}
          <button type="button" onClick={apagar} style={{ ...miniBtn, color: '#F88' }}>Apagar</button>
        </div>
      </div>
    </div>
  )
}

function FormAgenda({ cidades, onPronto }) {
  const agora = new Date()
  agora.setMinutes(0, 0, 0)
  agora.setHours(agora.getHours() + 1)
  const defaultDt = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

  const [dataHora, setDataHora] = useState(defaultDt)
  const [tipo, setTipo] = useState('reuniao')
  const [titulo, setTitulo] = useState('')
  const [participantes, setParticipantes] = useState('')
  const [cidadeSlug, setCidadeSlug] = useState('')
  const [responsavel, setResponsavel] = useState(MEMBROS[0])
  const [status, setStatus] = useState('agendado')
  const [msg, setMsg] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault(); setMsg('')
    if (!titulo.trim()) { setMsg('Título obrigatório.'); return }
    setSalvando(true)
    const parts = participantes.split(',').map((s) => s.trim()).filter(Boolean)
    const cod = window.sessionStorage.getItem(CHAVE_SESSAO)
    const { data, error } = await supabase.rpc('founders_agenda_add', {
      p_codigo: cod, p_data_hora: new Date(dataHora).toISOString(), p_titulo: titulo,
      p_responsavel: responsavel, p_tipo: tipo, p_participantes: parts,
      p_cidade_slug: cidadeSlug || null, p_status: status, p_resultado: null,
    })
    setSalvando(false)
    if (error || !data?.ok) { setMsg('Erro: ' + (error?.message || data?.erro || '')); return }
    onPronto()
  }

  return (
    <form onSubmit={salvar} style={{ display: 'grid', gap: 10, padding: 14, background: 'rgba(0,0,0,0.25)', borderRadius: 12 }}>
      <div style={grid2}>
        <label style={labelDark}>Data e hora *
          <input type="datetime-local" value={dataHora} onChange={(e) => setDataHora(e.target.value)} style={inputStyle} required />
        </label>
        <label style={labelDark}>Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={inputStyle}>
            {AGENDA_TIPOS.map((t) => <option key={t.id} value={t.id}>{t.icone} {t.rotulo}</option>)}
          </select>
        </label>
      </div>
      <label style={labelDark}>Título *
        <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: Reunião com prefeito de Alegrete" style={inputStyle} required />
      </label>
      <label style={labelDark}>Participantes externos (separados por vírgula)
        <input value={participantes} onChange={(e) => setParticipantes(e.target.value)} placeholder="Ex: Prefeito João, Secretário Pedro" style={inputStyle} />
      </label>
      <div style={grid3}>
        <label style={labelDark}>Responsável
          <select value={responsavel} onChange={(e) => setResponsavel(e.target.value)} style={inputStyle}>
            {MEMBROS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label style={labelDark}>Cidade (opcional)
          <select value={cidadeSlug} onChange={(e) => setCidadeSlug(e.target.value)} style={inputStyle}>
            <option value="">— sem cidade —</option>
            {cidades.map((c) => <option key={c.slug} value={c.slug}>{c.nome}</option>)}
          </select>
        </label>
        <label style={labelDark}>Status
          <select value={status} onChange={(e) => setStatus(e.target.value)} style={inputStyle}>
            {AGENDA_STATUS.map((s) => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
          </select>
        </label>
      </div>
      <button type="submit" className="pt-btn pt-btn--solid" disabled={salvando}>
        {salvando ? 'Salvando...' : 'Adicionar à agenda'}
      </button>
      {msg && <p style={{ color: '#F88', margin: 0 }}>{msg}</p>}
    </form>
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
  padding: 24, borderRadius: 20,
  background: 'rgba(8,20,4,0.55)',
  border: '1px solid rgba(125,199,66,0.18)',
  backdropFilter: 'blur(6px)',
  WebkitBackdropFilter: 'blur(6px)',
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
  padding: '14px 16px', borderRadius: 14,
  background: 'rgba(8,20,4,0.55)',
  border: '1px solid rgba(125,199,66,0.18)',
  backdropFilter: 'blur(6px)',
  WebkitBackdropFilter: 'blur(6px)',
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
const tabsWrap = {
  display: 'flex', gap: 4, marginTop: 20, padding: 4,
  background: 'rgba(8,20,4,0.55)',
  border: '1px solid rgba(125,199,66,0.18)',
  borderRadius: 14, overflowX: 'auto',
}
const tabBtn = {
  padding: '10px 18px', border: 'none', borderRadius: 10,
  background: 'transparent', color: 'rgba(255,255,255,0.65)',
  fontSize: 14, fontWeight: 600, cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap',
}
const tabBtnAtiva = {
  background: '#3B6D11', color: '#fff',
}
const tabBadge = {
  background: 'rgba(255,255,255,0.2)', color: '#fff',
  fontSize: 11, padding: '2px 7px', borderRadius: 99, fontWeight: 700, minWidth: 18, textAlign: 'center',
}
const kanbanGrid = {
  display: 'grid', gap: 14, marginTop: 20,
  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
}
const taskCard = {
  padding: 12, borderRadius: 10,
  background: 'rgba(0,0,0,0.3)',
  border: '1px solid rgba(255,255,255,0.08)',
}
const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }
const grid3 = { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }
