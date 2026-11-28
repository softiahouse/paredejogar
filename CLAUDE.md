# PareDeJogar — Contexto do projeto

Site do Instituto ISTOP: programa **100% gratuito** em 5 módulos para superar
vício em jogos online. Hoje o projeto tem três lados complementares:

1. **Programa clínico em 5 módulos** — site público em paredejogar.com, com
   cadastro, sequência obrigatória de módulos e certificado final.
2. **Diretório Nacional de Especialistas em Ludopatia** — página pública que
   lista profissionais de saúde por estado/cidade.
3. **Painel de Gestão Pública Municipal** — produto B2G com métricas
   agregadas e anônimas da cidade, acessado por slug (`/gestao/:slug`) e
   protegido por senha local.
4. **Pitch para investidores anjo** — página `/angel` + subdomínio
   `angel.paredejogar.com`.

## Stack

- **Frontend**: React 19 + Vite 8 + React Router 7. Sem TypeScript no frontend.
- **Styling**: predominantemente estilos inline (`style={{...}}`) + alguns
  arquivos CSS dedicados (`instituto.css`, `portal.css`, `gestao.css`,
  `quiz.css`). Tailwind 4 configurado mas pouco usado.
- **Backend**: Supabase (Postgres + Auth + Edge Functions em Deno/TypeScript).
- **Pagamentos**: Mercado Pago **inativo na UI** (programa é gratuito), mas
  edge functions `criar-preferencia-mp` e `webhook-mp` ainda existem no
  repo e no projeto Supabase — mantidas para compatibilidade com acessos
  pagos legados e eventual reativação.
- **Hosting**: Vercel (deploy automático do branch `main`).
- **Repo**: github.com/softiahouse/paredejogar (público).

## Identificadores

| Recurso | ID |
|---|---|
| Vercel team | `team_ZjPO15t07IBAZv7X46tqlVxD` (softiahouse's projects) |
| Vercel project | `prj_xuNZfojQxgt9yN5iwUGIOL0Cu6of` (paredejogar) |
| Supabase project ref | `gybzuhopxhlbewhjihnd` |
| Domínio principal | `www.paredejogar.com` (apex redireciona para www) |
| Subdomínio pitch | `angel.paredejogar.com` → `/angel` |

## Rotas

```
Públicas
  /                      → LandingPage (home portal com visual glass)
  /quiz, /quiz/familias  → quiz de entrada (pessoa e família)
  /resultado             → resultado do quiz
  /entrar, /cadastrar    → auth
  /esqueci-senha, /nova-senha, /auth/callback
  /termos, /privacidade  → TermosPage
  /blog, /blog/:slug     → blog público
  /blog/admin            → admin do blog (sem auth gate — revisar)
  /especialistas         → DiretorioPage (diretório nacional)
  /angel                 → AngelPage (pitch investidores)
  /gestao/:slug          → GestaoPage (painel B2G, senha local)
  /certificado           → CertificadoPage

Protegidas (ProtectedRoute exige sessão Supabase)
  /painel                → Painel (grid de módulos com gate de sequência)
  /modulo/:id            → ModuloEntry (redireciona para 1ª aula + gate)
  /modulo/:moduloId/aula/:aulaId → AulaPage (gate de módulo liberado)
  /contrato              → Contrato
  /checkin               → CheckIn (módulos sub-pasta)
```

## Estrutura do código

```
src/
  App.jsx                 → BrowserRouter + rotas + AuthProvider
  main.jsx
  components/
    Navbar.jsx, Footer.jsx
    ProtectedRoute.jsx    → só valida sessão (não checa pagamento)
    BotaoEmergencia.jsx   → flutuante, fluxo 3 etapas com áudio/legenda
    LeadForm.jsx
  pages/
    LandingPage.jsx       → home portal estilo iOS
    auth/                 → login/cadastro/esqueci
    NovaSenha.jsx, AuthCallback.jsx
    Painel.jsx            → /painel — módulos com gate
    ModuloEntry.jsx       → gate de módulo liberado
    AulaPage.jsx          → gate + conteúdo da aula
    modules/              → Aula1/2/3 + CheckIn
    QuizPage.jsx, FamilyQuizPage.jsx, QuizResultPage.jsx
    Contrato.jsx, ContractPage.jsx, TermosPage.jsx
    DashboardPage.jsx, CertificadoPage.jsx
    BlogPage.jsx, BlogPostPage.jsx, BlogAdminPage.jsx
    DiretorioPage.jsx     → diretório nacional de especialistas
    AngelPage.jsx         → pitch investidores (estilo dark premium)
    GestaoPage.jsx        → painel gestão pública municipal
  hooks/useAuth.jsx       → contexto Supabase Auth
  lib/
    supabase.js, supabaseClient.js
  data/modulosContent.js  → conteúdo das aulas
  quiz/                   → perguntas e níveis
  instituto.css, portal.css, gestao.css, quiz.css, index.css, App.css

supabase/
  functions/
    criar-preferencia-mp/index.ts  → cria preferência MP (gate server-side)
    webhook-mp/index.ts            → libera módulo via webhook MP
                                     (inativos na UI, mantidos para legado)

public/
  livros/                 → PDFs gratuitos (O Luto, Jogo Online)
  imagens/                → imagens dos módulos
  logo-*.png/svg
```

## Tabelas Supabase relevantes

- **`modulos_liberados`** `(user_id, modulo_id, liberado_em, expira_em)` —
  usada hoje para marcar quem tem acesso a cada módulo. No programa
  gratuito, o acesso é liberado ao **concluir** o módulo anterior
  (ver seção "Regra de sequência" abaixo).
- **`progresso_usuario`** `(user_id, modulo_id)` — módulos que o usuário
  concluiu (chegou na última aula).
- **`pagamentos_mp`** — log de pagamentos legados.
- **`profissionais`** (ou similar) — base do diretório de especialistas.
- Tabelas da gestão municipal — métricas agregadas por cidade (consultadas
  em `GestaoPage.jsx` via supabase client).

## Regra de sequência dos módulos (atualizada)

> Para acessar o Módulo N, é preciso ter **concluído** o Módulo N-1.
> O Módulo 1 é o ponto de entrada. Nada de pagamento envolvido.

Essa regra é replicada em duas camadas:

1. **UI** (`Painel.calcularStatus` + `moduloDisponivel`) — esconde/libera
   os cards no painel.
2. **Roteamento** (`AulaPage` + `ModuloEntry`) — bloqueia URL direto a
   módulo não liberado, redirecionando para o painel.

A tabela `modulos_liberados` continua sendo a fonte da verdade sobre
"quem tem acesso". O que mudou: antes esse acesso vinha de pagamento;
hoje vem automaticamente ao concluir o módulo anterior (ou por sócios
antigos / cortesia manual via SQL).

As edge functions ainda têm o gate completo pago + concluído, mas estão
inativas no fluxo público (botões de compra foram removidos do Painel).

## Convenções

- **Line endings**: a maior parte dos arquivos usa LF, mas alguns (como
  `Painel.jsx`) estão em CRLF. Não converter em massa — preserva histórico.
- **Sem TypeScript** no frontend; tudo `.jsx`. Edge functions em `.ts` Deno.
- **Estilos inline** dominam. Páginas novas que exigem layout mais
  elaborado (Angel, Gestao) trazem seu CSS próprio (`gestao.css`,
  `portal.css` ou `<style>` dentro do componente — ver `AngelPage`).
- **Mensagens de UI em PT-BR** com acentuação. Edge functions escrevem
  mensagens sem acento por precaução com encoding Deno.
- **Commits**: prefixos `feat:`, `fix:`, `chore:`, `style:`. Mensagens em PT.
  Escopo entre parênteses — ex: `feat(gestao):`, `fix(modulos):`.
- **Branch única**: `main`. Push direto, Vercel deploya.

## Como rodar local

```bash
npm install
npm run dev      # vite dev em http://localhost:5173
npm run build    # build produção em dist/
npm run lint     # eslint
```

Edge Functions (Supabase CLI):

```bash
supabase login
supabase link --project-ref gybzuhopxhlbewhjihnd
supabase functions serve criar-preferencia-mp --no-verify-jwt
supabase functions deploy criar-preferencia-mp
```

## Como deployar

- **Frontend**: `git push origin main` → Vercel deploya em ~1 min.
- **Edge functions**: `supabase functions deploy <nome>` OU colar o código
  no dashboard em `supabase.com/dashboard/project/gybzuhopxhlbewhjihnd/functions/<nome>/code`.
  **Não há deploy automático** das edge functions ao fazer push git —
  esquecer disso é a pegadinha mais comum.

## Secrets (edge functions, via `Deno.env.get`)

- `MP_ACCESS_TOKEN` — token de produção do Mercado Pago (ainda configurado
  para compatibilidade com acessos legados).
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` — para autenticar requisições de
  usuário em `criar-preferencia-mp`.
- `SUPABASE_SERVICE_ROLE_KEY` — usado em `webhook-mp` pra ignorar RLS.
- `SITE_URL` (opcional) — default: `https://www.paredejogar.com`.
- `MP_WEBHOOK_URL` (opcional) — default:
  `https://gybzuhopxhlbewhjihnd.supabase.co/functions/v1/webhook-mp`.

## Painel de Gestão Pública (`/gestao/:slug`)

Produto B2G voltado a prefeituras. Características:

- Rota pública por slug da cidade, ex: `/gestao/sao-borja`,
  `/gestao/uruguaiana`, `/gestao/itaara`.
- Protegido por **senha local** armazenada em `sessionStorage`
  (`pdj_gestao_<slug>`). Não é auth Supabase — é uma barreira simples
  por cidade.
- Exibe 5 métricas agregadas e anônimas: Acessos, Termômetros, Cadastros,
  Módulos concluídos, Certificados.
- Dados vêm de queries agregadas no Supabase — usa `supabaseClient`
  diretamente.
- Mapas de nomes:
  ```js
  NOMES_CIDADE = {
    'sao-borja': 'São Borja (RS)',
    'uruguaiana': 'Uruguaiana (RS)',
    'itaara': 'Itaara (RS)',
  }
  ```
- Gráfico mensal responsivo próprio (sem biblioteca externa).

Para adicionar cidade nova: inserir entrada em `NOMES_CIDADE`, cadastrar
a senha correspondente (ver `GestaoPage.jsx` — provavelmente hardcoded ou
via Supabase), e garantir que as queries por `cidade = slug` retornem dados.

## Histórico — correções críticas de 13/mai/2026 (commit f83e3b9)

Antes de o programa virar gratuito, foi corrigido um bug grave de
sequência:

- `calcularStatus` permitia comprar M(n) se M(n-1) estivesse concluído
  **OU** pago (era OR, deveria ser AND).
- `AulaPage` não checava pagamento — qualquer logado podia percorrer
  aulas e marcar módulos como concluídos sem pagar.
- `back_urls` do Mercado Pago eram enviadas pelo cliente e usavam
  `paredejogar.com` (sem www) — quebrava no Safari.

Correções aplicadas (ainda presentes no código):

- `calcularStatus` com AND estrito.
- `AulaPage` e `ModuloEntry` consultam `modulos_liberados` antes de
  renderizar.
- `criar-preferencia-mp` monta `back_urls` canônicas em
  `https://www.paredejogar.com` e aplica gate server-side.

Depois disso, entre 13/mai e 13/nov/2026, vieram:
- `dade83e` tutorial de compra passo a passo no painel
- `2e0563b` checkout MP abrindo em aba nova com instruções de retorno
- `ef09465` info clara de sequência obrigatória
- `5bebaee` auto-polling pra liberar módulo após Pix sem reload
- **`733d167` programa 100% gratuito — remove pagamento MP** ⚠️
- `d70096c` nova home portal em visual glass (iOS)
- `ecae029` remove corpo docente e CVV do rodapé
- `48fe300` vídeo do Marcelo (YouTube Short) na home
- `f3a4274` emergência em 3 etapas com áudio e legenda
- `0e69926` pitch deck investidores (`/angel`) + subdomínio
- `b38d95e` diretório nacional de especialistas
- `909740c`, `71f802b`, `73711ac` painel gestão pública + Itaara (RS)

## Riscos e pendências conhecidas

- **Bundle grande** (~704 KB / 192 KB gzip). Vite alerta. Code-splitting
  via `React.lazy` ajudaria mas não é urgente.
- **Webhook MP não valida assinatura `x-signature`** — baixo impacto
  porque o webhook confere o status via API do MP antes de liberar, mas
  ainda vale adicionar.
- **`/blog/admin`** aparentemente sem gate dedicado — revisar se deveria
  exigir role específico em vez de só sessão.
- **Edge functions MP mantidas no repo** apesar de inativas — ocupam
  espaço mental ao navegar. Decidir se removem ou se ficam dormentes.
- **`BotaoEmergencia`** aparece em rotas públicas com
  `modulosLiberados={[]}` no `App.jsx`, enquanto o Painel passa a lista
  real — duplicação que ganharia com um Context.
- **Senhas da gestão municipal** — confirmar onde estão (hardcoded no
  cliente? em env? no banco?) e se a lógica resiste a reverse engineering.

## SQL útil

```sql
-- Resetar um usuário de teste:
DELETE FROM modulos_liberados WHERE user_id = '<uuid>';
DELETE FROM progresso_usuario WHERE user_id = '<uuid>';
DELETE FROM pagamentos_mp WHERE user_id = '<uuid>';

-- Ver progresso de um usuário:
SELECT
  ml.modulo_id AS liberado,
  pu.modulo_id AS concluido
FROM modulos_liberados ml
FULL OUTER JOIN progresso_usuario pu
  ON ml.user_id = pu.user_id AND ml.modulo_id = pu.modulo_id
WHERE COALESCE(ml.user_id, pu.user_id) = '<uuid>'
ORDER BY COALESCE(ml.modulo_id, pu.modulo_id);

-- Cortesia / liberação manual de módulo:
INSERT INTO modulos_liberados (user_id, modulo_id, liberado_em)
VALUES ('<uuid>', <N>, NOW())
ON CONFLICT (user_id, modulo_id) DO NOTHING;
```
