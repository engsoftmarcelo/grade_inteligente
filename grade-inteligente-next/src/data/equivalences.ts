// Equivalências do 1º ao 3º período do currículo 03, que não abre mais turma própria.
// `official: true` = publicada pela coordenação (página "Grades Curriculares e Ofertas de
// Disciplinas"). `official: false` = disciplina de mesmo nome no currículo 04 que a página não
// cita; o aluno precisa confirmar com a coordenação.

export interface Equivalence {
  /** Disciplina do currículo 04 que substitui esta; null = cursada em outro curso. */
  subjectId: string | null;
  official: boolean;
  note?: string;
}

const same = (subjectId: string, note?: string): Equivalence => ({ subjectId, official: false, note });

export const EQUIVALENCES: Record<string, Equivalence> = {
  // 1º período
  "c03-algoritmos-e-estruturas-de-dados-i": { subjectId: "introducao-a-algoritmos", official: true },
  "c03-desenvolvimento-de-interfaces-web": {
    subjectId: "desenvolvimento-de-interfaces-web",
    official: true,
    note: "A turma do currículo 04 tem 54h. É preciso complementar a carga horária.",
  },
  "c03-ti-aplicacoes-web": {
    subjectId: "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web",
    official: true,
  },
  "c03-calculo-i": same("calculo-i"),
  "c03-fundamentos-de-engenharia-de-software": same("fundamentos-de-engenharia-de-software"),
  "c03-introducao-a-computacao": same("introducao-a-computacao"),
  // 2º período
  "c03-laboratorio-de-programacao-modular": {
    subjectId: "programacao-modular",
    official: true,
    note: "É preciso cursar a Programação Modular de 144h, mesmo se você já passou na de 80h.",
  },
  "c03-filosofia-razao-e-modernidade": { subjectId: "filosofia-logica-e-pensamento-critico", official: true },
  "c03-modelagem-de-processos-de-negocios": {
    subjectId: null,
    official: true,
    note: "Cursada em Sistemas de Informação. No currículo 04 ela só abre em 2029/2.",
  },
  "c03-ti-aplicacoes-para-processos-de-negocios": {
    subjectId: null,
    official: true,
    note: "Cursada em Sistemas de Informação.",
  },
  "c03-arquitetura-de-computadores": same("arquitetura-de-computadores"),
  "c03-bancos-de-dados": same("banco-de-dados", "A turma do currículo 04 tem 72h, menos que as 80h deste currículo."),
  "c03-calculo-ii": same("calculo-ii"),
  "c03-programacao-modular": same("programacao-modular"),
  // 3º período
  "c03-algoritmos-e-estruturas-de-dados-ii": { subjectId: "estruturas-de-dados", official: true },
  "c03-sistemas-operacionais": { subjectId: "fundamentos-de-sistemas-operacionais", official: true },
  "c03-ti-aplicacoes-para-cenarios-reais": {
    subjectId: "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-para-sustentabilidade",
    official: true,
  },
  "c03-cultura-religiosa-fenomeno-religioso": {
    subjectId: null,
    official: true,
    note: "Cursada em outros cursos. No currículo 04 a equivalente só abre em 2029/1.",
  },
  "c03-engenharia-de-requisitos-de-software": same("engenharia-de-requisitos-de-software"),
  "c03-introducao-a-pesquisa": same(
    "introducao-a-pesquisa-em-informatica",
    "A turma do currículo 04 tem 36h, menos que as 40h deste currículo."
  ),
};
