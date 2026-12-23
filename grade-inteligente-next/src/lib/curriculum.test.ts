import { describe, expect, it } from "vitest";
import {
  CURRICULA,
  SUBJECT_MAP,
  canEnroll,
  chainSet,
  classify,
  coreqBundle,
  effortInfo,
  graduationForecast,
  missingPrereqs,
  nextPeriod,
  nextUnlocks,
  progress,
  pruneBasket,
  suggestSemester,
  sumHours,
  type StatusMap,
} from "@/lib/curriculum";
import { buildGitGraph, jobCounts, pipelineStages, stageState } from "@/lib/pipeline";

const GRADE = CURRICULA["04"];
const SUBJECTS = GRADE.subjects;

const subject = (id: string) => {
  const s = SUBJECT_MAP.get(id);
  if (!s) throw new Error(`disciplina desconhecida: ${id}`);
  return s;
};

/** Progresso de quem fechou todos os períodos até `period`. */
const doneUntil = (period: number): StatusMap =>
  Object.fromEntries(SUBJECTS.filter((s) => s.period <= period).map((s) => [s.id, "done"]));

describe("dados da matriz", () => {
  it("toda referência de pré/correquisito aponta para uma disciplina existente", () => {
    for (const s of SUBJECTS) {
      for (const ref of [...s.prerequisites, ...s.corequisites]) {
        expect(SUBJECT_MAP.has(ref), `${s.id} -> ${ref}`).toBe(true);
      }
    }
  });

  it("a carga total bate com a soma das disciplinas", () => {
    expect(sumHours(SUBJECTS.map((s) => s.id))).toBe(GRADE.totalHours);
  });
});

describe("classify", () => {
  it("respeita o que o aluno marcou", () => {
    const st: StatusMap = { "introducao-a-algoritmos": "done" };
    expect(classify(subject("introducao-a-algoritmos"), st, false, []).kind).toBe("done");
  });

  it("trava quando falta pré-requisito", () => {
    const info = classify(subject("arquitetura-de-software"), {}, false, []);
    expect(info.kind).toBe("blocked");
    expect(info.missing?.length).toBeGreaterThan(0);
  });

  it("modo matrícula conta 'cursando' como aprovado", () => {
    const s = subject("arquitetura-de-software");
    const st: StatusMap = {};
    for (const p of s.prerequisites) st[p] = "studying";
    // Os pré-requisitos dos pré-requisitos também precisam estar ok.
    for (const p of s.prerequisites) for (const pp of subject(p).prerequisites) st[pp] ??= "done";
    expect(classify(s, st, false, []).kind).toBe("blocked");
    const info = classify(s, st, true, []);
    expect(canEnroll(info.kind)).toBe(true);
    expect(info.assumed).toEqual(expect.arrayContaining(s.prerequisites));
  });

  it("pede para cursar junto quando o correquisito está liberado", () => {
    const info = classify(
      subject("trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web"),
      {},
      false,
      []
    );
    expect(info.kind).toBe("together");
    expect(info.missingCo).toContain("introducao-a-algoritmos");
  });

  it("trava quando o correquisito ainda depende de pré-requisito", () => {
    // Gerência de Projetos não tem pré-requisito, mas precisa de Eng. de Requisitos junto,
    // e Eng. de Requisitos depende de Fundamentos de ES.
    const info = classify(subject("gerencia-de-projetos-de-software"), {}, false, []);
    expect(info.kind).toBe("blocked");
    expect(info.blockedCo).toEqual(["engenharia-de-requisitos-de-software"]);
    expect(info.missing).toEqual(["fundamentos-de-engenharia-de-software"]);
  });

  it("libera de novo quando o pré-requisito do correquisito é cumprido", () => {
    const st: StatusMap = { "fundamentos-de-engenharia-de-software": "done" };
    for (const p of missingPrereqs(subject("engenharia-de-requisitos-de-software"), st, false)) st[p] = "done";
    const info = classify(subject("gerencia-de-projetos-de-software"), st, false, []);
    expect(info.kind).toBe("together");
  });

  it("nenhuma disciplina cursável pode puxar correquisito travado", () => {
    for (const period of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const st = doneUntil(period);
      for (const s of SUBJECTS) {
        const info = classify(s, st, false, []);
        if (!canEnroll(info.kind) || info.kind === "failed") continue;
        for (const id of coreqBundle(s.id, st, new Set())) {
          expect(missingPrereqs(subject(id), st, false), `${s.id} puxa ${id}`).toEqual([]);
        }
      }
    }
  });
});

describe("suggestSemester", () => {
  it("respeita a carga escolhida", () => {
    for (const load of [420, 565, 700]) {
      const picked = suggestSemester(GRADE, doneUntil(2), false, [], load);
      expect(sumHours(picked)).toBeLessThanOrEqual(load);
      expect(picked.length).toBeGreaterThan(0);
    }
  });

  it("só sugere disciplinas cursáveis e sem pré-requisito pendente", () => {
    for (const period of [0, 1, 3, 5, 7]) {
      const st = doneUntil(period);
      for (const id of suggestSemester(GRADE, st, false, [], 565)) {
        expect(missingPrereqs(subject(id), st, false), id).toEqual([]);
      }
    }
  });

  it("prioriza reprovadas", () => {
    const st: StatusMap = { ...doneUntil(2), "introducao-a-algoritmos": "failed" };
    expect(suggestSemester(GRADE, st, false, [], 565)[0]).toBe("introducao-a-algoritmos");
  });

  it("mantém o que já está no plano", () => {
    const st = doneUntil(1);
    const ready = SUBJECTS.find((s) => classify(s, st, false, []).kind === "ready")!;
    expect(suggestSemester(GRADE, st, false, [ready.id], 565)).toContain(ready.id);
  });

  it("seguir a sugestão sempre forma (sem travar)", () => {
    const st: StatusMap = {};
    let semesters = 0;
    while (Object.keys(st).length < SUBJECTS.length && semesters < 20) {
      const picked = suggestSemester(GRADE, st, false, [], 565);
      expect(picked.length, `semestre ${semesters + 1}`).toBeGreaterThan(0);
      for (const id of picked) st[id] = "done";
      semesters++;
    }
    expect(Object.keys(st).length).toBe(SUBJECTS.length);
  });
});

describe("graduationForecast", () => {
  const march = new Date("2026-03-15");

  it("no ritmo Normal, a grade completa leva 8 semestres", () => {
    expect(graduationForecast(GRADE, {}, 565, march)?.semesters).toBe(8);
  });

  it("acompanha o avanço período a período no ritmo Normal", () => {
    for (const period of [1, 2, 3, 4, 5, 6, 7]) {
      expect(graduationForecast(GRADE, doneUntil(period), 565, march)?.semesters, `após ${period}º`).toBe(
        8 - period
      );
    }
  });

  it("ritmo acelerado não fura a cadeia de pré-requisitos", () => {
    expect(graduationForecast(GRADE, {}, 700, march)?.semesters).toBe(8);
  });

  it("ritmo leve leva mais tempo", () => {
    expect(graduationForecast(GRADE, {}, 420, march)!.semesters).toBeGreaterThan(8);
  });

  it("conta o semestre atual quando há disciplinas em curso", () => {
    const st: StatusMap = Object.fromEntries(
      SUBJECTS.filter((s) => s.period === 1).map((s) => [s.id, "studying"])
    );
    expect(graduationForecast(GRADE, st, 565, march)?.semesters).toBe(8);
  });

  it("calcula o rótulo do semestre", () => {
    expect(graduationForecast(GRADE, doneUntil(7), 565, march)?.label).toBe("2026/1");
    expect(graduationForecast(GRADE, doneUntil(6), 565, march)?.label).toBe("2026/2");
    expect(graduationForecast(GRADE, doneUntil(6), 565, new Date("2026-09-01"))?.label).toBe("2027/1");
  });

  it("retorna null quando o curso acabou", () => {
    expect(graduationForecast(GRADE, doneUntil(8), 565, march)).toBeNull();
  });
});

describe("progress e nextUnlocks", () => {
  it("calcula percentual por horas", () => {
    const p = progress(GRADE, doneUntil(8), false, []);
    expect(p.pct).toBe(100);
    expect(p.hoursLeft).toBe(0);
    expect(progress(GRADE, {}, false, []).pct).toBe(0);
  });

  it("'quase lá' lista só pendentes com exatamente 1 pré-requisito faltando", () => {
    const st = doneUntil(1);
    for (const { subject: s, missingId } of nextUnlocks(GRADE, st, false, 10)) {
      expect(missingPrereqs(s, st, false)).toEqual([missingId]);
    }
  });
});

describe("pruneBasket", () => {
  it("tira do plano o que ficou travado", () => {
    const st = doneUntil(1);
    const plan = suggestSemester(GRADE, st, false, [], 565);
    expect(pruneBasket(st, false, plan)).toEqual(plan);
    // Desfazendo o 1º período, quase tudo do plano deixa de ser cursável.
    const pruned = pruneBasket({}, false, plan);
    for (const id of pruned) expect(classify(subject(id), {}, false, pruned).kind).toBe("ready");
    expect(pruned.length).toBeLessThan(plan.length);
  });

  it("tira o que já foi feito ou está em curso", () => {
    expect(pruneBasket({ "introducao-a-algoritmos": "done" }, false, ["introducao-a-algoritmos"])).toEqual([]);
    expect(pruneBasket({ "introducao-a-algoritmos": "studying" }, false, ["introducao-a-algoritmos"])).toEqual([]);
  });

  it("tira a disciplina que perdeu o correquisito do plano", () => {
    const ti = "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web";
    const bundle = coreqBundle(ti, {}, new Set());
    expect(pruneBasket({}, false, bundle).sort()).toEqual([...bundle].sort());
    expect(pruneBasket({}, false, bundle.filter((id) => id !== "introducao-a-algoritmos"))).not.toContain(ti);
  });

  it("ignora ids desconhecidos", () => {
    expect(pruneBasket({}, false, ["nao-existe"])).toEqual([]);
  });
});

describe("pipeline e git graph", () => {
  it("um estágio passa quando tudo foi aprovado e falha com reprovação", () => {
    const stages = pipelineStages(GRADE, doneUntil(2), false, []);
    expect(stages.slice(0, 2).every((s) => s.state === "passed")).toBe(true);
    expect(stages[2].state).toBe("ready");
    const st: StatusMap = { ...doneUntil(2), "banco-de-dados": "failed" };
    expect(pipelineStages(GRADE, st, false, []).find((s) => s.period === SUBJECT_MAP.get("banco-de-dados")!.period)!.state).toBe("failed");
    expect(stageState({ done: 0, studying: 0, failed: 0, ready: 0, together: 0, blocked: 3 }, 3)).toBe("blocked");
  });

  it("o git graph tem um commit por disciplina e pais sempre abaixo dos filhos", () => {
    for (const s of SUBJECTS) {
      const ids = chainSet(s.id);
      const graph = buildGitGraph(ids);
      expect(graph.rows.map((r) => r.id).sort()).toEqual([...ids].sort());
      const position = new Map(graph.rows.map((r, i) => [r.id, i]));
      for (const row of graph.rows) {
        for (const p of subject(row.id).prerequisites) {
          if (ids.has(p)) expect(position.get(p)!, `${p} abaixo de ${row.id}`).toBeGreaterThan(position.get(row.id)!);
        }
      }
      expect(graph.lanes).toBeLessThanOrEqual(8);
    }
  });

  it("uma cadeia linear usa uma lane só", () => {
    const graph = buildGitGraph(["introducao-a-algoritmos"]);
    expect(graph.lanes).toBe(1);
    expect(graph.rows[0]).toMatchObject({ lane: 0, incoming: false, continues: false });
  });

  it("toda lane aberta para baixo é consumida por um commit (sem linha solta)", () => {
    for (const s of SUBJECTS) {
      const graph = buildGitGraph(chainSet(s.id));
      const last = graph.rows[graph.rows.length - 1];
      expect(last.continues, s.id).toBe(false);
      expect(last.branchesTo, s.id).toEqual([]);
      expect(last.through, s.id).toEqual([]);
    }
  });
});

describe("grade oficial (site PUC Minas, 23/12/2026)", () => {
  it("só marca como oficiais os requisitos publicados (até o 3º período e Sist. Distribuídos)", () => {
    for (const s of SUBJECTS) {
      const expected = s.period <= 3 || s.id === "sistemas-distribuidos-e-computacao-em-nuvem";
      expect(s.officialRequisites, s.id).toBe(expected);
    }
  });

  it("segue os requisitos publicados do 2º e 3º períodos", () => {
    const req = (id: string) => {
      const s = SUBJECT_MAP.get(id)!;
      return { pre: [...s.prerequisites].sort(), co: [...s.corequisites].sort() };
    };
    expect(req("interacao-humano-computador").pre).toEqual([
      "desenvolvimento-de-interfaces-web",
      "fundamentos-de-engenharia-de-software",
    ]);
    expect(req("desenvolvimento-de-aplicacoes-integradas")).toEqual({
      pre: ["desenvolvimento-de-interfaces-web"],
      co: ["programacao-modular"],
    });
    expect(req("trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-para-sustentabilidade")).toEqual({
      pre: ["desenvolvimento-de-aplicacoes-integradas"],
      co: ["banco-de-dados", "engenharia-de-requisitos-de-software"],
    });
  });

  it("usa os nomes oficiais e mantém os antigos como apelidos", () => {
    const s = SUBJECT_MAP.get("desenvolvimento-de-aplicacoes-integradas")!;
    expect(s.name).toBe("Desenvolvimento e Integração de Aplicações Web");
    expect(s.aliases).toContain("Desenvolvimento de Aplicações Integradas");
    expect(SUBJECT_MAP.get("banco-de-dados")!.name).toBe("Bancos de Dados");
  });
});

describe("esforço (effortInfo)", () => {
  const e = (id: string) => effortInfo(SUBJECT_MAP.get(id)!);

  it("vem da carga horária, com +1 para base matemática", () => {
    expect(e("filosofia-logica-e-pensamento-critico")).toMatchObject({ score: 1, label: "Leve" });
    expect(e("desenvolvimento-de-interfaces-web")).toMatchObject({ score: 2, label: "Leve" });
    expect(e("introducao-a-computacao")).toMatchObject({ score: 3, label: "Média" });
    expect(e("computabilidade")).toMatchObject({ score: 4, label: "Pesada" });
    expect(e("introducao-a-algoritmos")).toMatchObject({ score: 5, label: "Pesada" });
    expect(e("calculo-i")).toMatchObject({ score: 5, label: "Pesada" });
  });

  it("explica o porquê", () => {
    expect(e("introducao-a-algoritmos").reasons[0]).toBe("144h no semestre (~8 aulas por semana)");
    expect(e("computabilidade").reasons).toContain("base matemática/teórica (+1)");
  });

  it("fica sempre entre 1 e 5", () => {
    for (const s of SUBJECTS) {
      const { score } = effortInfo(s);
      expect(score).toBeGreaterThanOrEqual(1);
      expect(score).toBeLessThanOrEqual(5);
    }
  });
});

describe("janela de período", () => {
  it("o próximo período é o seguinte ao maior período aprovado ou em curso", () => {
    expect(nextPeriod({})).toBe(1);
    expect(nextPeriod(doneUntil(2))).toBe(3);
    expect(nextPeriod({ ...doneUntil(1), "estruturas-de-dados": "studying" })).toBe(4);
    expect(nextPeriod(doneUntil(8))).toBe(8);
  });

  it("calouro não recebe sugestão de períodos à frente", () => {
    for (const id of suggestSemester(GRADE, {}, false, [], 565)) {
      expect(subject(id).period, id).toBe(1);
    }
    for (const id of suggestSemester(GRADE, doneUntil(2), false, [], 700)) {
      expect(subject(id).period, id).toBeLessThanOrEqual(3);
    }
  });

  it("o pipeline só marca como próxima a etapa da janela", () => {
    const stages = pipelineStages(GRADE, {}, false, []);
    expect(stages[0].state).toBe("ready");
    expect(stages.slice(1).every((s) => s.state === "blocked")).toBe(true);
    const jobs = jobCounts(GRADE, {}, false, []);
    expect(jobs.ready).toBeGreaterThan(0);
    expect(jobs.ready + jobs.later).toBe(SUBJECTS.length);
  });

  it("a trilha escolhida entra antes na sugestão", () => {
    const st = doneUntil(4);
    const withTrail = suggestSemester(GRADE, st, false, [], 120, "dados-ia");
    expect(withTrail.some((id) => subject(id).trails.includes("dados-ia"))).toBe(true);
  });
});

describe("currículo 03 (matriz 37203)", () => {
  const C03 = CURRICULA["03"];
  const until = (period: number): StatusMap =>
    Object.fromEntries(C03.subjects.filter((s) => s.period <= period).map((s) => [s.id, "done"]));

  it("bate com a carga da matriz, no total e por período", () => {
    expect(sumHours(C03.subjects.map((s) => s.id))).toBe(C03.totalHours);
    const byPeriod = C03.periods.map((p) => sumHours(C03.subjects.filter((s) => s.period === p).map((s) => s.id)));
    expect(byPeriod).toEqual([480, 470, 405, 540, 545, 485, 420, 375]);
  });

  it("os requisitos existem, são do mesmo currículo e nunca de um período posterior", () => {
    for (const s of C03.subjects) {
      for (const ref of [...s.prerequisites, ...s.corequisites]) {
        expect(SUBJECT_MAP.get(ref)?.curriculum, `${s.id} -> ${ref}`).toBe("03");
        expect(SUBJECT_MAP.get(ref)!.period, `${s.id} -> ${ref}`).toBeLessThanOrEqual(s.period);
      }
    }
  });

  it("os ids não se repetem entre os currículos", () => {
    expect(SUBJECT_MAP.size).toBe(CURRICULA["04"].subjects.length + C03.subjects.length);
  });

  it("no ritmo Normal, forma em 8 semestres e acompanha o avanço", () => {
    const march = new Date("2027-03-15T12:00:00");
    for (const period of [0, 1, 2, 3, 4, 5, 6, 7]) {
      expect(graduationForecast(C03, until(period), C03.loads[1], march)?.semesters, `após ${period}º`).toBe(8 - period);
    }
  });

  it("trava a disciplina que exige carga mínima até o aluno chegar lá", () => {
    const s = subject("c03-topicos-em-sistemas-de-software");
    expect(classify(s, until(3), false, [])).toMatchObject({ kind: "blocked", missingHours: 445 });
    expect(classify(s, until(4), false, []).kind).toBe("ready");
  });

  it("seguir a sugestão sempre forma", () => {
    const st: StatusMap = {};
    let semesters = 0;
    while (Object.keys(st).length < C03.subjects.length && semesters < 20) {
      const picked = suggestSemester(C03, st, false, [], C03.loads[1]);
      expect(picked.length, `semestre ${semesters + 1}`).toBeGreaterThan(0);
      for (const id of picked) st[id] = "done";
      semesters++;
    }
    expect(Object.keys(st).length).toBe(C03.subjects.length);
  });
});

describe("início da projeção", () => {
  const dec = new Date("2026-12-14T12:00:00");

  it("em dezembro, sem nada em curso, conta a partir do semestre seguinte", () => {
    expect(graduationForecast(GRADE, doneUntil(7), 565, dec)?.label).toBe("2027/1");
  });

  it("com matérias em curso, o semestre atual ainda conta", () => {
    const st = { ...doneUntil(6) };
    for (const s of SUBJECTS) if (s.period === 7) st[s.id] = "studying";
    expect(graduationForecast(GRADE, st, 565, dec)).toEqual({ semesters: 2, label: "2027/1" });
  });
});
