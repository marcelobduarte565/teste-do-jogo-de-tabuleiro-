#!/usr/bin/env python3
"""Gera data/banco-imagens.json a partir da planilha "Banco de imagens de Geografia - BNCC".

Uso:
    python3 scripts/build-image-bank.py caminho/para/export.csv

O arquivo de entrada pode ser:
  - o CSV da aba "Banco de imagens" (Arquivo > Fazer download > CSV), ou
  - um export com várias abas separadas por linhas "## Sheet name: <nome>".

Só entram no gerador imagens com licença aberta (Creative Commons BY/BY-SA, CC0,
domínio público e equivalentes) em formato que o PDF aceita (JPG, PNG ou SVG
convertido em PNG pela Wikimedia). Imagens com direitos reservados, GFDL, PDF/TIFF
ou marcadas como baixa resolução/"conferir" ficam de fora.
"""
import csv
import io
import json
import re
import sys
from collections import Counter
from pathlib import Path

OPEN_LICENSE = re.compile(
    r"^(CC BY|CC0|Public domain|No restrictions|Attribution|Uso livre com crédito|OGL)", re.I
)
EXCLUDE_OBS = re.compile(r"^(Baixa resolução|Conferir)", re.I)
FOREIGN_TEXT_OBS = re.compile(r"^Texto em ", re.I)
WIKIMEDIA = re.compile(r"^https://upload\.wikimedia\.org/wikipedia/commons/([0-9a-f])/([0-9a-f]{2})/([^/?#]+)$")
THUMB_WIDTH = 1280


def read_bank_rows(path: Path) -> list[dict]:
    text = path.read_text(encoding="utf-8")
    if text.lstrip().startswith("## Sheet name:"):
        parts = re.split(r"^## Sheet name: (.*)$", text, flags=re.M)
        sheets = {parts[i].strip(): parts[i + 1].strip() for i in range(1, len(parts), 2)}
        if "Banco de imagens" not in sheets:
            sys.exit('Aba "Banco de imagens" não encontrada no arquivo.')
        text = sheets["Banco de imagens"]
    return list(csv.DictReader(io.StringIO(text)))


def extension(url: str) -> str:
    name = url.split("?")[0].rsplit("/", 1)[-1]
    return name.rsplit(".", 1)[-1].lower() if "." in name else ""


def thumb_url(url: str) -> str | None:
    m = WIKIMEDIA.match(url)
    if not m:
        return None
    a, ab, name = m.groups()
    suffix = ".png" if name.lower().endswith(".svg") else ""
    return f"https://upload.wikimedia.org/wikipedia/commons/thumb/{a}/{ab}/{name}/{THUMB_WIDTH}px-{name}{suffix}"


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    rows = read_bank_rows(Path(sys.argv[1]))
    out, skipped = [], Counter()

    for r in rows:
        get = lambda k: (r.get(k) or "").strip()
        url, lic, obs = get("Link da imagem"), get("Licença"), get("Observação")
        if not url.startswith("https://"):
            skipped["sem link"] += 1
            continue
        if not OPEN_LICENSE.match(lic):
            skipped["licença não aberta"] += 1
            continue
        if EXCLUDE_OBS.match(obs):
            skipped["baixa resolução/conferir"] += 1
            continue
        ext = extension(url)
        thumb = thumb_url(url)
        if ext == "svg" and not thumb:
            skipped["svg fora da Wikimedia"] += 1
            continue
        if ext not in ("jpg", "jpeg", "png", "svg"):
            skipped[f"formato {ext or '?'}"] += 1
            continue
        skills = [c.strip().upper() for c in get("Habilidades da BNCC").split(",") if c.strip()]
        out.append({
            "id": get("ID"),
            "title": get("Título"),
            "keywords": [k.strip() for k in get("Palavras-chave").split(";") if k.strip()],
            "theme": get("Tema"),
            "content": get("Conteúdo"),
            "type": get("Tipo"),
            "place": get("Local"),
            "skills": skills,
            "source": get("Fonte"),
            "author": get("Autor"),
            "license": lic,
            "sourceUrl": get("Link da fonte"),
            "imageUrl": url,
            **({"thumbUrl": thumb} if thumb else {}),
            **({"foreignText": True} if FOREIGN_TEXT_OBS.match(obs) else {}),
        })

    dest = Path(__file__).resolve().parent.parent / "data" / "banco-imagens.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(out)} imagens gravadas em {dest} (de {len(rows)} linhas)")
    for reason, n in skipped.most_common():
        print(f"  fora: {n:4d}  {reason}")


if __name__ == "__main__":
    main()
