# Auditoria de usabilidade e design: Plato (17/12/2026)

Duas lentes:
- `ux-audit`, rodado no app de verdade: web local na :5173, API local e banco de teste Docker na :15433.
- `apple-design`, com as diretrizes de interface da Apple (HIG) aplicadas a um app web mobile.

```
═══════════════════════════════════════════════════════════
VEREDITO: Fail (2 barreiras automáticas) · cobertura parcial

Persona: frequentador de academia, celular numa mão, registrando entre séries;
         mais a lente de usuário de primeira viagem (cadastro no dia)
Superfícies: 10 de 22 rotas
  login, cadastro, treinos, editor de treino, sessão ativa, resumo,
  histórico, análise de exercício, perfil, programas
Manifesto de interação: completo nas 10 rotas
  digitação real, ação principal, sheet aberto, console e captura antes/depois

Barreiras automáticas:
  erros de console 0 (1 era um 401 de uma sonda minha, descontado)
  avisos de console 1 ✗
  5xx 0 · 403/404 autenticado 0 · colapso de layout 0
  axe Critical 0 · axe Serious 1 ✗
Desempenho (/active-workout, servidor de dev do Vite):
  LCP 1,2 s · CLS 0,076 · INP < 16 ms → dentro do orçamento

Achados: Critical 0 · High 3 · Medium 4 · Low 4
Revisão independente (subagente): 17 rascunhados, 8 mantidos, 9 genéricos, 0 duplicados.
  Os 2 achados de barreira continuam (a skill não deixa rebaixar).
  Os genéricos de design foram para a seção da Apple.

TOP 5 (impacto × facilidade):
  1. H1 Sequência zera para quem começa no meio da semana: quebra a motivação no dia 1
  2. M1 Reps não acompanham a recomendação depois de corrigir uma série
  3. M2 Resumo diz "3 × 12" para 10/11/12: o número do fim do treino está errado
  4. H2 Contraste de 2,87:1 no seletor de exercícios: uma linha de CSS
  5. M3 Ações só com ícone: o aquecimento que a Ellen pediu fica escondido atrás de um termômetro
═══════════════════════════════════════════════════════════
```

**Fora da cobertura (por isso "parcial"):**
- Cenários não rodados:
  - dados pesados (500+ sessões)
  - segundo papel (admin)
  - ciclo de vida (jam com convidados)
  - offline, i18n, impressão, alto contraste
  - 3G simulado
- Testes destrutivos não rodados: apagar série, excluir conta.
- Larguras: só 375 e 1280 (faltou a matriz completa).
- Programas sugeridos não apareceram porque o banco de teste não tem nenhum.
- Uma sessão aberta há 143 h no banco de teste não é bug: o fechamento automático (`jobs/session-auto-close.ts`) só roda com `SCHEDULER_ENABLED=true`, que existe só na VPS.

---

## Achados de usabilidade (ux-audit)

### H1 · Sequência zera para quem começa no meio da semana
- **Camada:** Arquitetura · **Severidade:** High · **Onde:** `/workouts` e `/profile`, 375 px · **Persona:** primeira viagem
- **Reproduzir:**
  1. Criar uma conta numa quinta-feira.
  2. Criar um treino e concluir uma sessão.
  3. Voltar para Treinos.
- **Visto:**
  - A tela mostra "0 dias seguidos", com a bolinha de quinta acesa.
  - A API devolve `currentStreak: 0` e marca segunda a quarta como `rest_used`, dias em que a conta nem existia.
- **Esperado:** "1 dia seguido". Dias antes do cadastro não contam como descanso.
- **Evidência:** `GET /api/users/streak` → `{"currentStreak":0,...,"2026-12-14":"rest_used","2026-12-15":"rest_used","2026-12-16":"rest_used","2026-12-17":"trained"}`
- **Local:** `apps/api/src/modules/user/user.service.ts:231-247`
  - A semana corrente conta 3 dias não treinados, passa do limite de 2 e cai no `break` antes de somar o treino de hoje.
- **Patch:**
  - Buscar `user.createdAt` e calcular `firstDay = toLocalDateStr(createdAt, timezone)`.
  - Em `getStreak`, filtrar `days` para `d >= firstDay` antes de separar treinados e não treinados.
  - Em `weekDays`, usar o status `'future'` (ou um novo `'before_signup'`) para `dateStr < firstDay`.
  - O mesmo vale para quem volta de uma pausa no meio da semana. Vale decidir se a regra deve zerar mesmo quem treinou hoje.

### H2 · Seletor de exercícios: títulos de grupo com contraste de 2,87:1
- **Camada:** Visual · **Severidade:** High (axe Serious, barreira) · **Onde:** `/workout-editor/new`, sheet "Adicionar Exercícios"
- **Visto:**
  - "QUADRÍCEPS" e "POSTERIOR DE COXA" em 10 px, cor #55585e sobre #040406, contraste 2,87:1.
  - O mínimo é 4,5:1.
- **Local:** `apps/web/src/features/workouts/components/workout-editor/exercise-list/new-exercise-sheet/SheetExerciseList.tsx:96`
- **Patch:** trocar `text-muted-foreground/60` por `text-muted-foreground` (#8a8f99, 6,31:1, medido) e `text-[10px]` por `text-[11px]`.

### H3 · Aviso no console: sheets sem descrição para leitor de tela
- **Camada:** Interação · **Severidade:** High (aviso de console, barreira)
- **Visto:** `Warning: Missing Description or aria-describedby={undefined} for {DialogContent}`, ao abrir o sheet de adicionar exercício.
- **Local:** 4 arquivos com `SheetContent` e sem `SheetDescription`:
  - `ExercisePickerSheet.tsx`
  - `records/ExerciseNotes.tsx`
  - `workout-editor/AlternativesSheet.tsx`
  - `new-exercise-sheet/NewExerciseSheet.tsx`
- **Patch:** em cada um, colocar `<SheetDescription className="sr-only">…</SheetDescription>` com uma frase do que o sheet faz, ou `aria-describedby={undefined}` quando não houver o que dizer.

### M1 · Reps não acompanham a recomendação depois de corrigir uma série
- **Camada:** Interação · **Severidade:** Medium · **Onde:** `/active-workout/:id`
- **Reproduzir:**
  1. Confirmar o set 1 com 11 reps; o set 2 sugere 12.
  2. Tocar no set 1, corrigir para 10 e salvar.
- **Visto:**
  - O texto muda para "repita 60 kg e busque 11 reps".
  - O campo continua com **12**, e só se acerta ao recarregar a página.
- **Local:** `apps/web/src/features/workouts/hooks/useActiveSetInput.ts:62-71`
  - O reset só roda quando o `pairKey` muda, e corrigir uma série não muda o par.
- **Patch:**
  - Separar o reset de reps num efeito com as dependências `[pairKey, seed.reps]`.
  - Esse efeito pula só quando `dirtyPairRef.current === pairKey`, ou seja, quando a pessoa já digitou.

### M2 · Resumo mostra "3 × 12" quando as séries foram 10/11/12
- **Camada:** Feedback · **Severidade:** Medium · **Onde:** `/workout-summary/:id`
- **Visto:**
  - "Agachamento Livre com Barra · 3 × 12", com as reps da última série como se fossem de todas.
  - O Histórico mostra o mesmo exercício como "3 × 60 kg", e a análise como "3 × 60 kg · 10 · 11 · 12 reps".
- **Local:** `apps/web/src/features/workouts/hooks/useWorkoutSummaryStats.ts:97`
- **Patch:** usar o formato do Histórico (`{sets} × {maior carga} kg`) e, abaixo, as reps de cada série, como já faz `exercise-analytics`.

### M3 · Ações do exercício só com ícone
- **Camada:** Arquitetura · **Severidade:** Medium · **Onde:** card ativo da sessão
- **Visto:**
  - 5 botões de 40×40 (termômetro, nota, barra, trocar, pular), só com rótulo para leitor de tela.
  - Na primeira sessão, nada diz que o termômetro é o aquecimento.
  - 40 pt fica abaixo dos 44 pt padrão para toque (`accessibility.md`), o que pesa com a mão suada.
- **Local:** `apps/web/src/features/workouts/components/active-workout/exercise-stack/records/ExerciseActionBar.tsx`
- **Patch:**
  - Botões `size-11` com um rótulo de 11 px embaixo de cada ícone (`flex-col gap-1`), na mesma linha.
  - Ou manter só ícone e mostrar o rótulo nas 3 primeiras sessões.

### M4 · Histórico de quem acabou de chegar
- **Camada:** Feedback · **Severidade:** Medium (rebaixado para Low se H1 for corrigido junto)
- **Visto:**
  - "1 treino em 4 semanas · 0,3 por semana" no primeiro dia.
  - O mapa de calor mostra agosto a dezembro, todos vazios.
- **Local:** cabeçalho do Histórico (`features/history`)
- **Patch:**
  - Limitar a janela a `max(4 semanas atrás, createdAt)`.
  - Com menos de 7 dias de conta, mostrar "1 treino desde 17/12" e esconder a média semanal.

### L1 · "Curva de força em 2 sessões" lê como passado
- **Local:** `apps/web/src/features/workouts/components/exercise-analytics/AnalyticsChart.tsx:45`
- **Patch:** `{label} aparece depois de mais {remaining} {sessão|sessões}`.

### L2 · Diálogo de finalizar não diz o que falta
- **Local:** `apps/web/src/features/workouts/components/active-workout/components/dialogs/FinishWorkoutDialog.tsx:38`
- **Patch:**
  - Corpo: "Faltam 2 séries de Cadeira Extensora."
  - Botões: "Finalizar agora" e "Continuar treino", no lugar de "Sim, Finalizar".

### L3 · "Testar novidades" com nada em teste
- **Local:** Perfil, card de beta
- **Patch:** esconder a linha quando a lista de recursos em teste estiver vazia, a não ser que a pessoa já tenha o toggle ligado.

### L4 · Detalhes que a revisão marcou como genéricos, mas que valem registro
- O sheet de adicionar exercícios muda de altura conforme o resultado da busca, e o campo pula enquanto se digita. Patch: fixar a altura do sheet em `h-[85dvh]`.
- A lista de treinos fica vazia por cerca de 1 s depois de salvar. Patch: inserir o treino novo no cache do React Query no `onSuccess`, antes de navegar.
- No cadastro, o Voltar fica à direita do título; nas outras telas fica à esquerda (`SignupCard.tsx:29`).

### O que passou (com prova)
- **Rascunho do editor sobrevive a trocar de aba:** fui ao Histórico e voltei, e nome, exercícios e reps editadas estavam lá.
- **Sessão sobrevive a recarregar:** séries, correção e o timer de descanso (1:11) voltaram iguais.
- **Vírgula decimal funciona:** "45,5" foi registrado como 45,5 kg.
- **Validação do cadastro:** os erros por campo só aparecem ao enviar e somem ao corrigir.
- **Foco visível no teclado:** o Tab mostra contorno azul em "Corrigir set 2".
- **Movimento reduzido respeitado:** `MotionConfig reducedMotion="user"` e uma media query no CSS.
- **Espaço para a barra flutuante:** no fim do Histórico, o último card fica acima da cápsula da sessão.
- **axe sem violações** em treinos, resumo, histórico, análise, perfil e programas.

---

## Revisão de design (apple-design)

**Resumo: Bom.**
- **Tese da tela principal:** "registrar a série com um toque, sem perder o fio do treino". A tela de exercício cumpre isso.
- **Assinatura:** o card ativo com contorno azul sobre o fundo quase preto, com a barra de vidro flutuando embaixo.
- **Avaliação:** não há nada Critical. Os pontos abaixo são de convenção e de texto.

Como é um app web, valem os princípios e os fundamentos (acessibilidade, cor, tipo, layout, escrita), não as convenções nativas do iOS.

### Melhorias
- **High · Vocabulário misto.** "set" (Confirmar set, Corrigir set, Apagar set, "4 sets") convive com "séries" (editor: "3 séries", "6 séries"), e "PRs" com "recordes".
  - `writing.md › Best practices`: "use consistent language throughout processes".
  - **Fix:** escolher "série" em toda a interface ("Confirmar série 2", "Corrigir série 1", "4 séries") e "recordes" no lugar de "PRs".
- **Medium · Caixa de título misturada.** "Novo Treino", "Salvar Treino", "Novo Exercício", "Sim, Finalizar" e "Finalizar Treino" convivem com "Criar conta", "Adicionar exercício" e "Crie seu primeiro treino".
  - `writing.md`: "adopt capitalization rules… then apply them consistently."
  - **Fix:** usar caixa de frase em todo lugar ("Novo treino", "Salvar treino", "Finalizar treino"), que é o padrão do português.
- **Medium · Aparência.** O app abre sempre escuro (`main.tsx:9`, `defaultTheme="dark"`) e tem um alternador próprio no Perfil.
  - `dark-mode.md › Best practices`: "Avoid offering an app-specific appearance setting."
  - **Fix:** `defaultTheme="system"` e trocar o alternador por "Automático / Claro / Escuro", com automático como padrão.
  - **Trade-off:** se o escuro é parte da identidade (academia, tela à noite), manter o padrão escuro é defensável, mas então o alternador precisa ter "Automático".
- **Medium · Largura em tablet e desktop.** A 1280 px, cada campo da série tem 600 px, e as barras flutuantes param em 480 px.
  - `layout.md`: o layout segue o espaço disponível.
  - **Fix:** `max-w-[560px] mx-auto w-full` no contêiner de `core/layout/Layout.tsx:28`.
- **Low · Vidro sem alternativa.** `.glass-bar` usa blur sem resposta a `prefers-reduced-transparency`. O que o vidro está fazendo está certo: só a navegação e os rodapés flutuam, e o conteúdo é sólido, como pede `liquid-glass.md`.
  - **Fix:** em `index.css`, dentro de `@media (prefers-reduced-transparency: reduce)`, usar `.glass-bar { background: var(--card); backdrop-filter: none }`.

### Craft
- **Ponto de vista claro:** um app de anotação de treino que não parece planilha. A cor da marca (o azul) está guardada para a ação principal e para o card ativo.
- **O que dá para tirar:** a linha "Organize seus treinos numa rotação" e o link "Ver treinos arquivados", que ocupam a tela de quem tem um treino só. Ficam melhor depois que a pessoa tiver 3 treinos ou mais.

### O que funciona (manter)
- **Tab bar de 3 abas só de navegação** (`tab-bars.md`: "support navigation, not to provide actions"). A sessão ativa é uma cápsula à parte, não uma aba.
- **Editor sem teclado:** séries e reps com botões −/+ (`entering-data.md`: "offer choices instead of requiring text entry"), RPE em chips e sugestão de rampa no aquecimento.
- **Correção de série em sheet com saída clara** (X, deslizar para baixo, "Salvar correção").
- **Escolha de modo (Completo ou Simples) feita uma vez, no contexto, explicando cada opção.**

---

## Roteiro
- **Rápido (24–48 h):**
  - H2 (uma classe)
  - H3 (4 descrições)
  - L1 e L2 (texto)
  - vocabulário série/recordes e caixa de frase
  - fallback do vidro
  - largura máxima
- **Estrutural (1–2 semanas):**
  - H1 (sequência considerando a data de cadastro)
  - M1 (reseed de reps)
  - M2 (formato do resumo)
  - M4 (janela do histórico)
  - aparência "Automático"
- **Polimento:**
  - M3 (rótulos nas ações, ou rótulos só nas primeiras sessões)
  - altura fixa do sheet
  - lista otimista ao salvar

## Para segurar na mão
Se o Plato fosse um objeto, seria um cronômetro de academia bem feito. É escuro, pesa pouco, o botão grande fica onde o polegar cai e não tem enfeite. A tela de exercício já passa a sensação de ferramenta e não de formulário. O que tira o encanto são pequenas desconfianças: a sequência que zera no primeiro dia, o resumo que arredonda as reps para cima, o campo que não acompanha a correção. Para quem treina, o app só vale se os números estiverem certos, então é por esses três consertos que eu começaria.

---

## Correções nesta sessão (fase 7, mesmo dia)

Cada item foi verificado de novo no browser, com o mesmo fluxo que revelou o problema.

| Achado | Estado | Verificação |
|---|---|---|
| H1 Sequência | ✓ corrigido (API e MCP) | A Ellen passou a ter `currentStreak: 1`, com seg–qua em `before_start`. Treinos mostra "1 dia seguido" e o resumo, "Sequência de 1 dia" |
| H2 Contraste do seletor | ✓ corrigido | axe sem violações com o sheet aberto (#8a8f99 sobre #040406, 6,31:1) |
| H3 Sheets sem descrição | ✓ corrigido | O aviso não aparece mais ao abrir o seletor (o que fica no log é de antes do reload) |
| M1 Reps após correção | ✓ corrigido | Corrigi a série 1 de 11 para 9. A recomendação diz "busque 11" e o campo foi de 12 para 11 sozinho |
| M2 Formato do resumo | ✓ corrigido | "Agachamento · 2 × 60 kg", com "9 · 11 reps" embaixo |
| M3 Ações só com ícone | ✓ corrigido | Rótulos embaixo: Aquecer, Nota, Barra, Trocar, Pular |
| M4 Histórico de novato | ✓ corrigido | "2 treinos desde 17/12", sem média até completar uma semana |
| L1 Texto da análise | ✓ corrigido | "Curva de força aparece depois de mais N sessões" |
| L2 Diálogo de finalizar | ✓ corrigido | "Faltam 4 séries deste treino. O que você já registrou fica salvo." · Finalizar agora / Continuar treino |
| Apple: série/recordes | ✓ corrigido | Em `units.ts`, `SetTiles`, cartão do histórico, resumo e na recomendação do `@plato/shared` ("Série 1: …") |
| Apple: caixa de frase | ✓ corrigido | Novo treino, Nome do treino, Salvar treino, Novo exercício, Adicionar exercícios, Finalizar treino |
| Apple: aparência | ✓ corrigido | Padrão "system", que acompanha a troca do sistema com o app aberto. O Perfil oferece Automático, Claro e Escuro. Testei o claro emulado |
| Apple: largura | ✓ corrigido | Conteúdo de 560 px centralizado a 1280 px |
| L3, L4, vidro sem fallback | — não mexido | Fora do escopo desta rodada (Low) |

**Checagens:**
- `tsc -b` (web) e `tsc` (api, mcp) limpos.
- Testes: 317 no shared e 34 na API passando.
- ESLint só com os 2 erros antigos de `useAppMutation.ts`.

**Quem já usa o app:** quem tem `plato-theme` salvo como "dark" continua no escuro. O automático vale para instalações novas, ou para quem escolher no Perfil.

---

## Rodada 2: as 12 rotas que faltavam (mesmo dia)

**Por que não entraram antes:** foi decisão minha. Priorizei o treino do dia a dia, e ninguém me impediu de seguir. Para esta rodada preparei, só no banco de teste:
- um link compartilhado, marcado como sugerido;
- uma preferência de e-mail, para ter token de descadastro;
- `ADMIN_USER_IDS=9` na API de teste;
- a conta nova `fran@teste.local`, criada pelo próprio fluxo de cadastro a partir do link;
- um jam iniciado pela Ellen, em que a Fran entrou.

**Cobertura:** agora são 22 de 22 rotas.
- **Rotas públicas, sem login:**
  - `/s/:token`, com cadastro a partir do link
  - `/terms`, `/privacy`
  - `/forgot-password` e `/reset-password`, com link válido, sem token e já usado
  - `/email/unsubscribe/:token`
  - `/jam/:token`
- **Rotas logadas:**
  - `/suggested`
  - `/admin`, como admin e como não admin
  - `/workout-editor/:id` (editar)
  - `/program-editor/new` e `/program-editor/:id`
  - `/jam/:id/qr`

**Gates nesta rodada:**
- Console: 0 erros e 0 avisos.
- Rede: 0 erros 5xx.
- Layout: nenhum colapso a 375 px.
- axe: 0 Critical e **1 Serious**, no editor de treino (achado A1). O resto são só Moderate, por falta de `<main>` em esqueci a senha e em redefinir senha.

### Achados

| ID | Sev. | Rota | Achado | Onde | Menor patch |
|---|---|---|---|---|---|
| A1 | **High (gate)** | `/workout-editor/:id` | As 4 alças de arrastar são `role=button` sem nome (axe `aria-command-name`, serious). O leitor de tela diz só "botão" | `workout-editor/exercise-list/ExerciseItem.tsx:138` (e a alça de reordenar da sessão em `ExerciseRecord.tsx:46`) | `aria-label={\`Reordenar ${exercise.name}\`}` no div que recebe `attributes` |
| A2 | Medium | `/signup` | Tocar em "Termos de Uso" navega na mesma aba. Ao voltar, nome e e-mail somem. Reproduzi: digitei os dois, abri os Termos, voltei e os campos estavam vazios | `auth/components/signup/SignupForm.tsx:142` | Abrir os termos num Sheet, ou guardar o rascunho em `sessionStorage` |
| A3 | Medium | `/signup?next=/s/…` | Quem chega pelo link compartilhado vê "Crie uma conta para treinar conosco": o treino que a pessoa veio buscar some da tela. O fluxo funciona (a conta é criada e o treino entra com o aviso "Treino adicionado."), mas a pessoa só descobre isso no fim | `SignupForm` / página de cadastro | Quando houver `next=/s/…`, subtítulo "Crie sua conta para adicionar *Treino A - Peito*" |
| A4 | Low | `/reset-password` | Sem botão de mostrar senha. Com "As senhas não são iguais.", não dá para ver qual das duas está errada. O cadastro e o login têm esse botão | `auth/pages/ResetPasswordPage.tsx:64,76` | Reusar o toggle do `SignupForm.tsx:74` |
| A5 | Low | `/reset-password?token=<usado>` | O link já usado mostra o formulário como se valesse. O erro ("Este link é inválido ou expirou") só aparece depois de digitar a senha duas vezes | `ResetPasswordPage` | Validar o token ao abrir, ou pelo menos dizer "Links valem uma vez" no subtítulo |
| A6 | Low | `/program-editor/new` | "Criar programa" fica desativado sem dizer o que falta (nome e pelo menos um treino) | `pages/ProgramEditorPage.tsx:120` | Uma linha abaixo do botão: "Dê um nome e adicione um treino" |
| A7 | Low | `/workout-editor/:id` | "Salvar treino" volta para Treinos sem nenhuma confirmação. O cadastro via link confirma com aviso | hook de salvar do editor | Aviso "Treino salvo." |
| A8 | Low | `/workout-editor/:id` | O modo de edição não tem "<" de voltar. A saída é a barra de abas, e a lixeira fica sozinha no cabeçalho | `workout-editor/WorkoutInfo.tsx:39` | Mesmo cabeçalho do editor de programa ("<" + título) |
| A9 | Low | `/jam/:token` | O único botão é "Ativar novidades e entrar". Quem não quer entrar não tem saída | `jam/components/JamJoinActions.tsx` | Link "Agora não", que leva a `/workouts` ou ao login |
| A10 | Low | `/workouts` (conta nova) | O aviso "Treino adicionado." cobre o título "Treinos", e quem nunca treinou vê "0 dias seguidos" | sonner (posição) / `StreakDayMarker` | Aviso abaixo da área segura do cabeçalho. Esconder a sequência enquanto for 0 sem nenhum treino |

**O que passou, com prova:**
- **Link compartilhado:** a página mostra exercícios, bi-set e volume por grupo. O cadastro a partir dele adiciona o treino. No admin, a conta aparece como "Copiou treino de link".
- **Redefinir senha:** dá erro claro quando as senhas diferem. Na troca, encerra as outras sessões e avisa disso. Sem token, mostra "Este link está incompleto" e oferece "Pedir novo link".
- **Descadastro:** é uma confirmação de um toque, com texto honesto ("Suas notificações no aparelho continuam") e caminho para religar.
- **Admin:**
  - Não admin vê "Página não encontrada", sem revelar que a rota existe.
  - Admin vê as métricas, o gráfico com abas e a busca, que filtra e mostra "1 de 10 pessoas".
- **Programa:** criação e edição sem violações no axe.
- **Jam:**
  - O QR funciona e "Copiar link" está lá.
  - Quem entra escolhe o modo de registro na primeira vez e cai na sessão vendo a Ellen ("0/3 séries").
  - A lista de participantes fica acessível rolando, mesmo com três camadas flutuantes.

**Não são bugs (ambiente):** o e-mail de redefinição "sumido" foi parar no log de um processo antigo da API de teste. No Windows, encerrar o shell não matou o `node` filho, e ele continuou dono da porta 8080. Com a API reiniciada, o e-mail aparece no console como esperado.

**Nova funcionalidade nesta rodada: pular série.** Depois da primeira série, o botão "Pular" do card vira "Pular série", que tira uma série do alvo desta sessão. Verificado:
- O contador vai de 2/3 para 2/2.
- Pular de novo fecha o exercício em 1/1 e passa para o próximo.
- O estado sobrevive ao reload.
- "+ Série extra" desfaz.
- O diálogo de finalizar passa a contar "Faltam 3 séries" (só a cadeira).

### Correções da rodada 2

Reverificado no browser a 375 px.

| Achado | Estado | Verificação |
|---|---|---|
| A1 Alças sem nome | ✓ | "Reordenar Supino Reto com Barra"… (4 no editor, e a alça da sessão também). axe sem violações |
| A2 Termos apagam o cadastro | ✓ | Rascunho de nome e e-mail em `sessionStorage` (`useSignupDraft`), nunca a senha. Fui aos Termos e voltei: os campos continuam preenchidos. O rascunho é apagado ao cadastrar |
| A3 Cadastro sem contexto do link | ✓ | "Crie sua conta para adicionar o treino “Treino A - Peito” aos seus." Usa a mesma query do link, que já está em cache |
| A4 Sem mostrar senha | ✓ | Um botão "Mostrar senhas" revela os dois campos juntos |
| A5 Link usado | ✓ | Novo `POST /auth/reset-password/check`, com o mesmo limitador. Ao abrir um link usado, a tela já diz "Este link já foi usado ou expirou…" e mostra "Pedir novo link" |
| A6 Programa: o que falta | ✓ | A linha acima do botão muda com o que falta: "Dê um nome e adicione pelo menos um treino.", "Falta dar um nome…" ou "Adicione…" |
| A7 Salvar sem confirmação | ✗ retirado | **Alarme falso meu**: o botão fica verde com "Salvo!" por 1,5 s antes de voltar. Minha espera de 2 s perdeu o momento |
| A8 Editar sem voltar | ✓ | "<" à esquerda de "Editar treino", com a lixeira à direita |
| A9 Jam sem saída | ✓ | "Agora não" abaixo do botão principal (só logado; deslogado, a tela já tinha criar conta e entrar) |
| A10 Aviso e sequência zerada | ✓ / ~ | A sequência fica escondida para conta nova sem treino (`isStreakWorthShowing`): a Fran não vê mais "0 dias seguidos". O aviso agora aparece 64 px abaixo do topo, mas não disparei um aviso para ver na tela |

**Checagens:**
- `tsc` limpo na web e na API.
- 34 testes da API passando.
- ESLint só com os 2 erros antigos.

Na primeira tentativa, o editor de programa apareceu "em branco" porque o painel do browser estava oculto e o navegador pausa animações em aba de fundo. Com o painel visível, renderiza normal.
