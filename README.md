# Rumo

Planejador de grade para quem cursa **Engenharia de Software na PUC Minas** (campus Lourdes).
Mostra o que já está liberado, monta o próximo semestre respeitando pré e correquisitos e
projeta quando você se forma.

O app fica em [`grade-inteligente-next/`](grade-inteligente-next/): um PWA em Next.js que
guarda o progresso só no navegador (nada vai para servidor).

## Rodando localmente

```bash
cd grade-inteligente-next
npm ci
npm run dev
```

Abra http://localhost:3000.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes da lógica da grade (Vitest) |
| `npm run typecheck` | Checagem de tipos |
| `npm run lint` | ESLint |
| `npm run build` | Build de produção |

O CI (`.github/workflows/ci.yml`) roda lint, typecheck, testes e build em todo PR.

## Deploy

Publicado no Vercel a partir da `main`. O **Root Directory** do projeto no Vercel é
`grade-inteligente-next`, por isso a pasta mantém o nome antigo.
