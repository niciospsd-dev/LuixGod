# Confere se o PDF gerado está completo antes de substituir o do site.
import sys
from pypdf import PdfReader

r = PdfReader(sys.argv[1])
erros = []
if len(r.pages) != 8:
    erros.append(f"o PDF saiu com {len(r.pages)} páginas (esperado 8)")
w, h = float(r.pages[0].mediabox.width), float(r.pages[0].mediabox.height)
if abs(w / h - 16 / 9) > 0.01:
    erros.append(f"o formato saiu {w:.0f}x{h:.0f} (esperado 16:9)")

fontes = set()
def nome(f):
    f = f.get_object()
    for k in ("/BaseFont",):
        if k in f: fontes.add(str(f[k]))
    d = f.get("/FontDescriptor")
    if d is not None and "/FontName" in d.get_object(): fontes.add(str(d.get_object()["/FontName"]))
    for df in f.get("/DescendantFonts", []) or []: nome(df)
for p in r.pages:
    res = p.get("/Resources")
    fs = res.get_object().get("/Font") if res is not None else None
    if fs is not None:
        for f in fs.get_object().values(): nome(f)
    # fontes dentro de XObjects (Chrome agrupa partes da página assim)
    xo = res.get_object().get("/XObject") if res is not None else None
    pilha = list(xo.get_object().values()) if xo is not None else []
    vistos = set()
    while pilha:
        x = pilha.pop().get_object()
        if id(x) in vistos: continue
        vistos.add(id(x))
        rr = x.get("/Resources")
        if rr is None: continue
        rr = rr.get_object()
        if rr.get("/Font") is not None:
            for f in rr["/Font"].get_object().values(): nome(f)
        if rr.get("/XObject") is not None: pilha += list(rr["/XObject"].get_object().values())

texto = " ".join(fontes).upper()
print("Páginas:", len(r.pages), "| Formato:", f"{w:.0f}x{h:.0f}", "| Fontes:", ", ".join(sorted(fontes)))
if "EPICPRO" not in texto.replace(" ", ""): erros.append("a fonte Epic Pro não entrou no PDF")
if "APOTEK" not in texto: erros.append("a fonte Apotek (Adobe Fonts) não carregou")
for e in erros: print("::error::" + e)
sys.exit(1 if erros else 0)
