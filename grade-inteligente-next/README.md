# Rumo (Next.js)

PWA em Next.js App Router para alunos de Engenharia de Software planejarem o curso da PUC Minas.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Framer Motion
- Zustand com persistência em `localStorage`
- Serwist/Turbopack para PWA e fallback offline
- Lucide React para ícones
- Vitest para os testes da lógica

## Estrutura

```txt
src/
  app/
    layout.tsx              # metadata, fontes, provider PWA
    page.tsx                # entrada da SPA
    manifest.ts             # Web App Manifest
    sw.ts                   # Service Worker Serwist
    serwist/[path]/route.ts # rota do service worker em Turbopack
    ~offline/page.tsx       # fallback offline
  components/
    AppShell.tsx            # shell, navegação desktop/mobile e abas
    Dashboard.tsx           # tela Meu Caminho
    CourseCard.tsx          # card animado de disciplina
    CourseSheet.tsx         # ficha expandida
    MapView.tsx             # grade/mapa filtrável
    TrailsView.tsx          # trilhas de carreira
    SemesterPlanner.tsx     # plano de semestre explicável
  data/
    curriculum.ts           # matriz migrada do data.js
  lib/
    curriculum.ts           # grafo, pré-requisitos, sugestão e métricas
    types.ts                # contratos do dominio
    ui.ts                   # metadados visuais por status/trilha
    theme.ts                # tema claro/escuro (preferência no localStorage)
    curriculum.test.ts      # testes da lógica da grade
  store/
    useGradeStore.ts        # progresso persistido do aluno
    useUiStore.ts           # estado efêmero de UI
```

## Rodando

```bash
npm ci
npm run dev
```

## Testes

```bash
npm test
```

Abra `http://localhost:3000`.

## Build de produção

```bash
npm run build
npm run start
```

O service worker e o manifesto PWA são ativados no build/start de produção. Em desenvolvimento, use o app normalmente sem cache agressivo.
