# Rumo (Next.js)

PWA para alunos de Engenharia de Software da PUC Minas planejarem o curso. A visão geral, as fontes
dos dados e o passo a passo para um novo semestre estão no [README da raiz](../README.md).

## Stack

- Next.js 16 (App Router), React 19 e TypeScript
- Tailwind CSS v4 e Framer Motion
- Zustand com persistência em `localStorage`
- Serwist (Turbopack) para o service worker e o modo offline
- Vitest para os testes da lógica

## Estrutura

```txt
src/
  app/                  # layout, página única, manifesto, service worker e fallback offline
  components/
    AppShell.tsx        # casca: navegação desktop/mobile e abas
    Dashboard.tsx       # caminho.ts: progresso, datas do semestre e próximos passos
    MapView.tsx         # grade.json: disciplinas por período, com filtros e foco de cadeia
    TrailsView.tsx      # trilhas.md: trilhas de carreira
    PlanView.tsx        # plano.md: planejador do próximo semestre
    TimetableView.tsx   # horario.ics: turmas, choques e exportação para a agenda
    ProfileView.tsx     # perfil.env: currículo, aparência e backup
    CourseSheet.tsx     # ficha da disciplina
    Onboarding.tsx      # período, currículo, turno e ritmo na primeira visita
  data/                 # currículos, equivalências, turmas, trilhas e calendário
  lib/
    curriculum.ts       # requisitos, sugestão de semestre e previsão de formatura
    timetable.ts        # opções de turma, choques e arranjo automático
    ics.ts              # exportação para calendário
    pipeline.ts         # etapas do curso no Início
  store/
    useGradeStore.ts    # progresso do aluno, por currículo (persistido)
    useUiStore.ts       # estado de interface (só na sessão)
```

A lógica em `lib/` não depende de React. As funções que percorrem o curso inteiro recebem o
currículo como primeiro parâmetro; na interface ele vem de `useGrade()`.

## Comandos

```bash
npm ci
npm run dev        # http://localhost:3000
npm test
npm run lint
npm run typecheck
npm run build && npm run start
```

O service worker só é ativado no build de produção.
