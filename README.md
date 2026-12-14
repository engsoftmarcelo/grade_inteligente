# Rumo

Planejador de grade para quem cursa **Engenharia de Software na PUC Minas** (campus Lourdes).
Mostra o que já está liberado, monta o próximo semestre respeitando pré e correquisitos, encaixa
as turmas sem choque de horário e projeta quando você se forma.

O app fica em [`grade-inteligente-next/`](grade-inteligente-next/): um PWA em Next.js que
guarda o progresso só no navegador (nada vai para servidor).

> Projeto independente, sem vínculo com a PUC Minas. Na matrícula, vale o que estiver no SGA.

## Dados de 2027/1

O curso tem dois currículos ativos, e o app atende os dois:

| Currículo | Quem está nele em 2027/1 | Semestre | Disciplinas |
| --- | --- | --- | --- |
| 04 | 1º ao 3º período | 18 semanas | 62 · 4.522h |
| 03 (matriz 37203) | 4º ao 8º período | 20 semanas | 57 · 3.720h + 100h complementares |

| Dado | Fonte oficial | Arquivo em `grade-inteligente-next/src/data/` |
| --- | --- | --- |
| Matriz do currículo 04 | Site do curso | `curriculum-04.ts` |
| Matriz do currículo 03 | Matriz 37203 e lista de disciplinas em oferta | `curriculum-03.ts` |
| Equivalências do 1º ao 3º período do 03 | Página da coordenação no Canvas | `equivalences.ts` |
| Turmas de Lourdes | Grade de horários (manhã e noite) | `turmas.json` (gerado) |
| Turmas de outros cursos e campi | Grades dos demais cursos e planilha de Culturas, Filosofias e Cálculos | `outras-turmas.json` (gerado) |
| Datas do semestre | Calendário acadêmico 2027 | `calendar.ts` |

O que **não** é oficial aparece marcado no app: requisitos do currículo 04 a partir do 4º período
(estimados) e equivalências por nome que a coordenação não lista.

## Atualizar para um novo semestre

1. Baixe os PDFs de horário e gere as turmas:

   ```bash
   pip install pymupdf openpyxl
   python scripts/importar-horarios.py --lourdes manha.pdf noite.pdf --outros pasta --planilha grade.xlsx
   ```

2. Atualize as datas em `calendar.ts` e as turmas sem horário publicado (`UNSCHEDULED`) em `schedule.ts`.
3. Ajuste `LAST_PERIOD_OF_04` em `curriculum.ts`: o currículo 04 avança um período por semestre.
4. Revise `equivalences.ts` com a página da coordenação.
5. Rode `npm test`. Os testes acusam disciplina desconhecida, horário fora da grade e choque dentro
   de um período. Os que conferem horários de 2027/1 precisam ser atualizados com a nova grade.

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
| `npm test` | Testes da lógica (Vitest) |
| `npm run typecheck` | Checagem de tipos |
| `npm run lint` | ESLint |
| `npm run build` | Build de produção |

O CI (`.github/workflows/ci.yml`) roda lint, typecheck, testes e build em todo PR.

## Deploy

Publicado no Vercel a partir da `main`. O **Root Directory** do projeto no Vercel é
`grade-inteligente-next`, por isso a pasta mantém o nome antigo.
