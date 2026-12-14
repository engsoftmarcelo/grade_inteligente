// Trilhas de carreira: curadoria do Rumo, iguais nos dois currículos.
import type { TrailDefinition, TrailId } from "@/lib/types";

export const TRAIL_DEFS: Record<TrailId, TrailDefinition> = {
  "frontend": {
    "label": "Front-end",
    "description": "Interfaces web e mobile, UX na prática e a cara do produto."
  },
  "backend": {
    "label": "Back-end",
    "description": "APIs, algoritmos, arquitetura, dados e a lógica por trás dos sistemas."
  },
  "dados-ia": {
    "label": "Dados/IA",
    "description": "Matemática, estatística, bancos e inteligência artificial."
  },
  "devops-sre": {
    "label": "DevOps/SRE",
    "description": "Infra, nuvem, redes, segurança operacional e manter tudo no ar."
  },
  "produto-ux": {
    "label": "Produto/UX",
    "description": "Requisitos, gestão, processos e transformar necessidade em produto."
  },
  "pesquisa-tcc": {
    "label": "Pesquisa/TCC",
    "description": "Método científico, experimentação e o caminho até o TCC."
  },
  "portfolio": {
    "label": "Projetos/Portfólio",
    "description": "Os projetos interdisciplinares que viram portfólio de verdade."
  }
};
