"""Run from the project root after adding Material Symbols. Requires fonttools and brotli."""
import re
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

font = TTFont("public/fonts/material-symbols-outlined.woff2", recalcTimestamp=False)
source = " ".join(p.read_text() for p in Path("src").rglob("*")
                  if p.suffix in {".js", ".jsx", ".ts", ".tsx", ".mjs", ".css", ".json"})
tokens = set(re.findall(r"[a-z0-9_]+", source))
reverse = {g:chr(cp) for cp,g in font.getBestCmap().items() if cp < 128}
kept = set()
for lookup in font["GSUB"].table.LookupList.Lookup:
    for sub in lookup.SubTable:
        table = getattr(sub, "ExtSubTable", sub)
        if not hasattr(table, "ligatures"):
            continue
        for key, group in list(table.ligatures.items()):
            matches = []
            for lig in group:
                name = "".join(reverse.get(g, "?") for g in [key]+lig.Component)
                if name in tokens:
                    matches.append(lig)
                    kept.add(name)
            if matches:
                table.ligatures[key] = matches
            else:
                del table.ligatures[key]
assert {"favorite", "search", "notifications", "home_work"}.issubset(kept)
settings = subset.Options()
settings.layout_features = ["*"]
settings.name_IDs = ["*"]
subsetter = subset.Subsetter(options=settings)
subsetter.populate(unicodes=range(128))
subsetter.subset(font)
font.flavor = "woff2"
font.save("public/fonts/nestme-symbols-v1.woff2")
print("Retained",len(kept),"icon names")
