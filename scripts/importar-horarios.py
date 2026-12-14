"""Gera os dados de turmas do Rumo a partir dos documentos oficiais da PUC Minas.

Entradas
  --lourdes   PDFs "Grade de Horários" de Engenharia de Software, campus Lourdes (manhã e noite)
  --outros    pasta com os PDFs de "Grade de Horários" dos demais cursos e campi
  --planilha  planilha de Culturas, Filosofias e Cálculos (.xlsx)

Saídas (em grade-inteligente-next/src/data/)
  turmas.json          turmas de Engenharia de Software em Lourdes
  outras-turmas.json   turmas da mesma disciplina em outros cursos e campi

Uso
  pip install pymupdf openpyxl
  python scripts/importar-horarios.py --lourdes manha.pdf noite.pdf --outros pasta --planilha grade.xlsx

O texto extraído desses PDFs sai com as colunas fora de ordem. Por isso cada aula é
localizada pela posição na página: o dia vem da coluna e o horário, da linha.
"""
import argparse
import json
import re
from collections import defaultdict
from pathlib import Path

import openpyxl
import pymupdf

DATA = Path(__file__).resolve().parent.parent / "grade-inteligente-next" / "src" / "data"
DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
SHIFT = {"MANHÃ": "manha", "NOITE": "noite"}
CODE = re.compile(r"^(\d{4})\.(\d)\.(\d{2})-([\dX])-(.*)$")
TIME = re.compile(r"^\d{2}:\d{2}$")

# Nome abreviado no SGA (Coração Eucarístico) -> id da disciplina no Rumo.
# Currículo 04 = 1º ao 3º período; currículo 03 = 4º ao 8º.
ES_04 = {
    "FILOSOFIA: LÓGICA": "filosofia-logica-e-pensamento-critico",
    "INT. ALGORITMOS": "introducao-a-algoritmos",
    "DIW": "desenvolvimento-de-interfaces-web",
    "INT. COMPUTAÇÃO": "introducao-a-computacao",
    "COMPUTABILIDADE": "computabilidade",
    "FUNDAMENTOS ES": "fundamentos-de-engenharia-de-software",
    "TI: DAW": "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web",
    "INT.PESQUISA INF.": "introducao-a-pesquisa-em-informatica",
    "CÁLCULO I": "calculo-i",
    "PROG. MODULAR": "programacao-modular",
    "DES. INT.APL.WEB": "desenvolvimento-de-aplicacoes-integradas",
    "INT.HUMANO COMP.": "interacao-humano-computador",
    "TI: DES. CENTRADO": "trabalho-interdisciplinar-desenvolvimento-centrado-no-usuario",
    "ARQ. COMPUTADORES": "arquitetura-de-computadores",
    "CÁLCULO II": "calculo-ii",
    "ESTRUTURA DE DADOS": "estruturas-de-dados",
    "FUND. SIST. OPERACIONAIS": "fundamentos-de-sistemas-operacionais",
    "BANCOS DE DADOS": "banco-de-dados",
    "TI: DES. SUSTENTABILIDADE": "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-para-sustentabilidade",
    "ENG REQUISITOS SOFTWARE": "engenharia-de-requisitos-de-software",
}
# Nomes usados na grade de Lourdes, quando diferem dos acima.
LOURDES_04 = {
    "DESENV DE INTERF WEB": "desenvolvimento-de-interfaces-web",
    "FUNDAMENTOS DE ENGENHARIA": "fundamentos-de-engenharia-de-software",
    "INTRODUÇÃO À ALGORITMOS": "introducao-a-algoritmos",
    "INTRODUÇÃO À COMPUTAÇÃO": "introducao-a-computacao",
    "TI: DESENV DE APLIC WEB": "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-web",
    "ARQUITETURA DE COMPUTADOR": "arquitetura-de-computadores",
    "DESENV E INT DE APLIC WEB": "desenvolvimento-de-aplicacoes-integradas",
    "INTERAÇÃO HUMANO-COMPUTAD": "interacao-humano-computador",
    "INTRODUÇÃO À PESQ EM INFO": "introducao-a-pesquisa-em-informatica",
    "MET DE EXTENSÃO UNIVER": "metodologias-de-extensao-universitaria",
    "PROGRAMAÇÃO MODULAR": "programacao-modular",
    "TI: DESENV CENTRADO": "trabalho-interdisciplinar-desenvolvimento-centrado-no-usuario",
    "ENG DE REQ DE SOFTWARE": "engenharia-de-requisitos-de-software",
    "ESTRUTURAS DE DADOS": "estruturas-de-dados",
    "FUNDAMENTOS DE SIST OPER": "fundamentos-de-sistemas-operacionais",
    "TI: DESENV DE APLIC SUST": "trabalho-interdisciplinar-desenvolvimento-de-aplicacoes-para-sustentabilidade",
}
ES_03 = {
    "Teoria dos Grafos": "c03-teoria-dos-grafos-e-computabilidade",
    "Redes Computadores": "c03-redes-de-computadores",
    "Projeto de Software": "c03-projeto-de-software",
    "Interação Humano computad": "c03-interacao-humano-computador",
    "Lab Des Software": "c03-laboratorio-de-desenvolvimento-de-software",
    "TI Aplicações Sustentabil": "c03-ti-aplicacoes-para-sustentabilidade",
    "Lab Des Aplicações": "c03-laboratorio-de-aplicacoes-moveis-e-distribuidas",
    "Arquitetura de Software": "c03-arquitetura-de-software",
    "TI Aplicações Distribuída": "c03-ti-aplicacoes-distribuidas",
    "Desenvolvimento Aplicaçõe": "c03-desenvolvimento-de-aplicacoes-moveis-e-distribuidas",
    "Fundamentos de Projeto": "c03-fundamentos-de-projeto-e-analise-de-algoritmos",
    "Gerência de Projetos": "c03-gerencia-de-projetos-de-software",
    "CR Pessoa Sociedade": "c03-cultura-religiosa-pessoa-e-sociedade",
    "Estatística": "c03-estatistica-e-probabilidade",
    "Lab Experimentação": "c03-laboratorio-de-experimentacao-de-software",
    "Medição e Experimento": "c03-medicao-e-experimentacao",
    "Teste de Software": "c03-teste-de-software",
    "Gerência de Configuração": "c03-gerencia-de-configuracao-e-evolucao",
    "Engenharia Econômica": "c03-engenharia-economica-para-software",
    "TI Pesquisa Eng": "c03-ti-pesquisa-em-engenharia-de-software",
    "Tecnologias Informação": "c03-tecnologias-da-informacao-e-do-conhecimento",
    "Filosofia Antr. Ética": "c03-filosofia-antropologia-e-etica",
    "Eng Processos Qualidad": "c03-engenharia-de-processos-e-qualidade",
    "Computadores Sociedade": "c03-computadores-e-sociedade",
    "Gestão da Produção": "c03-gestao-da-producao-de-software",
    "TCC I": "c03-tcc-i",
    "TCC II": "c03-tcc-ii",
    "Segurança Auditorias": "c03-seguranca-e-auditoria-de-sistemas",
    "Modellagem Avaliação": "c03-modelagem-e-avaliacao-de-desempenho",
}
# Sistemas de Informação oferta as equivalentes indicadas pela coordenação de ES.
SI_PROCESSOS = re.compile(r"^MOD.*(PROC|PORC).*(NEG|NGC)")
SI_TI_PROCESSOS = re.compile(r"^T(\.?I|RAB).*PROC.*(NEG|NGC)")

# (disciplina, carga horária) na planilha -> (id no Rumo, campus considerado; None = todos).
PLANILHA = {
    ("CULTURA RELIGIOSA: FENÔMENO RELIGIOSO", 40): ("c03-cultura-religiosa-fenomeno-religioso", None),
    ("CULTURA RELIGIOSA: PESSOA E SOCIEDADE", 40): ("c03-cultura-religiosa-pessoa-e-sociedade", "LOURDES"),
    ("FILOSOFIA: ANTROPOLOGIA E ÉTICA", 80): ("c03-filosofia-antropologia-e-etica", "LOURDES"),
    ("FILOSOFIA: LÓGICA E PENSAMENTO CRÍTICO", 36): ("filosofia-logica-e-pensamento-critico", "LOURDES"),
    ("CÁLCULO I", 108): ("calculo-i", "LOURDES"),
    ("CÁLCULO II", 108): ("calculo-ii", "LOURDES"),
    ("ESTATÍSTICA E PROBABILIDADE", 80): ("c03-estatistica-e-probabilidade", "LOURDES"),
}


def lines_of(page):
    """Linhas de texto como (x0, y0, x1, texto), de cima para baixo."""
    out = []
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            text = " ".join("".join(s["text"] for s in line["spans"]).split())
            if text:
                x0, y0, x1, _ = line["bbox"]
                out.append((x0, y0, x1, text))
    return sorted(out, key=lambda l: (l[1], l[0]))


def parse(path):
    """Turmas de um PDF, uma entrada por código + subturma, com todas as aulas de 50 min."""
    found = {}
    for page in pymupdf.open(path):
        lines = lines_of(page)
        heads = [l for l in lines if l[3].startswith("Ano:")]
        for i, head in enumerate(heads):
            top = head[1] - 3
            bottom = heads[i + 1][1] - 3 if i + 1 < len(heads) else page.rect.height - 25
            section = [l for l in lines if top <= l[1] < bottom]
            title = " ".join(l[3] for l in sorted((l for l in section if l[1] < top + 12), key=lambda l: l[0]))
            meta = re.search(r"Ano: (\d+) Semestre: (\d) Curso: (.+?) Turno: (\S+) Período: (\d+) Unidade: (.+)", title)
            if not meta:
                raise SystemExit(f"{path}: cabeçalho não reconhecido: {title!r}")
            _, _, course, shift, period, unit = meta.groups()
            centers = {l[3]: (l[0] + l[2]) / 2 for l in section if l[3] in DAYS}
            if len(centers) != 6:
                raise SystemExit(f"{path}: esperava 6 dias, achei {sorted(centers)}")
            hour_cols = sorted(l[0] for l in section if l[3] == "Horário")
            split = sum(hour_cols) / 2
            times = [l for l in section if TIME.match(l[3])]
            # Cada linha da grade tem início e fim: o início é o 1º rótulo de cada par.
            left = sorted((l for l in times if l[0] < split), key=lambda l: l[1])[::2]
            right = sorted((l for l in times if l[0] >= split), key=lambda l: l[1])[::2]
            body = [l for l in section if l not in times]
            for x0, y0, _, text in body:
                code = CODE.match(text)
                if not code:
                    continue
                # As aulas são alinhadas à esquerda da célula, ~55pt antes do centro da coluna.
                day = min(DAYS, key=lambda d: abs(centers[d] - (x0 + 55)))
                rows = right if day == "Sábado" else left
                start = [t[3] for t in rows if t[1] <= y0 + 4][-1]
                # O nome pode continuar na linha de baixo da mesma célula.
                tail = [l[3] for l in body if abs(l[0] - x0) < 1 and 0 < l[1] - y0 < 10.5 and not CODE.match(l[3])]
                item = found.setdefault((code[1], code[3]), {
                    "codigo": f"{code[1]}.{code[2]}.{code[3]}-{code[4]}",
                    "nome": " ".join([code[5].strip(), *tail[:1]]),
                    "curso": course.strip(), "turno": shift, "periodo": int(period),
                    "campus": unit, "aulas": set(),
                })
                item["aulas"].add((DAYS.index(day) + 1, start))
    return [{**t, "aulas": sorted(t["aulas"])} for t in found.values()]


def minutes(time):
    h, m = time.split(":")
    return int(h) * 60 + int(m)


def blocks(lessons):
    """Junta aulas seguidas de 50 min: (4, 08:50) e (4, 09:40) viram [4, 08:50, 10:30]."""
    out = []
    for day, start in sorted(lessons):
        end = minutes(start) + 50
        if out and out[-1][0] == day and out[-1][2] == minutes(start):
            out[-1][2] = end
        else:
            out.append([day, start, end])
    return [[d, s, f"{e // 60:02d}:{e % 60:02d}"] for d, s, e in out]


def campus_name(raw):
    names = {
        "LOURDES": "Lourdes", "CORA": "Coração Eucarístico", "GABRIEL": "São Gabriel", "BARREIRO": "Barreiro",
        "BETIM": "Betim", "CONTAGEM": "Contagem", "CALDAS": "Poços de Caldas", "SERRO": "Serro", "ARCOS": "Arcos",
    }
    return next((name for key, name in names.items() if key in raw.upper()), raw.title())


def es_subject(turma):
    """Id da disciplina de Engenharia de Software: currículo 04 até o 3º período, 03 depois."""
    names = {**ES_04, **LOURDES_04} if turma["periodo"] <= 3 else ES_03
    return names.get(turma["nome"])


def write(name, value):
    rows = ",\n".join("  " + json.dumps(v, ensure_ascii=False) for v in value)
    (DATA / name).write_text(f"[\n{rows}\n]\n", encoding="utf-8", newline="\n")
    print(f"{name}: {len(value)} turmas")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--lourdes", nargs="+", required=True, type=Path)
    ap.add_argument("--outros", required=True, type=Path)
    ap.add_argument("--planilha", required=True, type=Path)
    args = ap.parse_args()

    own = [t for pdf in args.lourdes for t in parse(pdf)]
    unknown = {t["nome"] for t in own if not es_subject(t)}
    if unknown:
        raise SystemExit(f"Disciplinas de Lourdes sem correspondência: {sorted(unknown)}")
    write("turmas.json", [
        {"disciplina": es_subject(t), "codigo": t["codigo"], "turno": SHIFT[t["turno"]],
         "aulas": blocks(t["aulas"])}
        for t in sorted(own, key=lambda t: (t["turno"], t["periodo"], t["codigo"]))
    ])

    others = {}
    for pdf in sorted(args.outros.glob("*.pdf")):
        for t in parse(pdf):
            subject = None
            if t["curso"] == "Engenharia de Software":
                subject = es_subject(t)
                if not subject:
                    unknown.add(t["nome"])
            elif t["curso"] == "Sistemas de Informação":
                name = t["nome"].upper()
                if SI_TI_PROCESSOS.match(name):
                    subject = "c03-ti-aplicacoes-para-processos-de-negocios"
                elif SI_PROCESSOS.match(name):
                    subject = "c03-modelagem-de-processos-de-negocios"
            if subject and t["turno"] in SHIFT:
                others[(subject, t["codigo"][:9])] = {
                    "disciplina": subject, "codigo": t["codigo"], "curso": t["curso"],
                    "campus": campus_name(t["campus"]), "turno": SHIFT[t["turno"]], "aulas": blocks(t["aulas"]),
                }
    if unknown:
        raise SystemExit(f"Disciplinas de ES sem correspondência: {sorted(unknown)}")

    own_codes = {t["codigo"][:9] for t in own}
    sheet = openpyxl.load_workbook(args.planilha, data_only=True).worksheets[0]
    lessons, info = defaultdict(set), {}
    for row in list(sheet.iter_rows(values_only=True))[1:]:
        number, name, course, unit, hours, shift, day, time = (str(v).strip() if v is not None else "" for v in row[:8])
        if not (number and name and hours and time):
            continue
        digits = f"{int(float(number)):07d}"
        code = f"{digits[:4]}.{digits[4]}.{digits[5:]}"
        subject, only = PLANILHA.get((name, int(float(hours))), (None, None))
        weekday = next((i + 1 for i, d in enumerate(DAYS) if d.lower()[:3] == day.lower()[:3]), None)
        if not subject or not weekday or shift not in SHIFT or code in own_codes or (only and only not in unit):
            continue
        info[(subject, code)] = (course, campus_name(unit), SHIFT[shift])
        lessons[(subject, code)].add((weekday, time[:5]))
    for key, (course, campus, shift) in info.items():
        others.setdefault(key, {
            "disciplina": key[0], "codigo": key[1], "curso": course, "campus": campus, "turno": shift,
            "aulas": blocks(lessons[key]),
        })
    write("outras-turmas.json",
          sorted(others.values(), key=lambda t: (t["disciplina"], t["campus"], t["turno"], t["codigo"])))


if __name__ == "__main__":
    main()
