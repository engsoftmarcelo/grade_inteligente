# Grade Inteligente Next

PWA em Next.js App Router para alunos de Engenharia de Software planejarem a matriz 37204.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Framer Motion
- Zustand com persistencia em `localStorage`
- Serwist/Turbopack para PWA e fallback offline
- Lucide React para icones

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
    AppShell.tsx            # shell, navegacao desktop/mobile e abas
    Dashboard.tsx           # tela Meu Caminho
    CourseCard.tsx          # card animado de disciplina
    CourseSheet.tsx         # ficha expandida
    MapView.tsx             # grade/mapa filtravel
    TrailsView.tsx          # trilhas de carreira
    SemesterPlanner.tsx     # plano de semestre explicavel
  data/
    curriculum.ts           # matriz migrada do data.js
  lib/
    curriculum.ts           # grafo, prerequisitos, sugestao e metricas
    types.ts                # contratos do dominio
    ui.ts                   # metadados visuais por status/trilha
  store/
    useGradeStore.ts        # progresso persistido do aluno
    useUiStore.ts           # estado efemero de UI
```

## Rodando

```bash
npm install
npm run dev
```

Abra `http://localhost:3000`.

## Build de producao

```bash
npm run build
npm run start
```

O service worker e o manifesto PWA sao ativados no build/start de producao. Em desenvolvimento, use o app normalmente sem cache agressivo.
