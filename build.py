#!/usr/bin/env python3
"""يبني dist/index.html من src/app.html مع حقن إعدادات Firebase والمشرفين."""
import json, pathlib, time
root = pathlib.Path(__file__).parent
cfg = json.loads((root / "config.json").read_text(encoding="utf-8"))
src = (root / "src" / "app.html").read_text(encoding="utf-8")
a = "const FB_CONFIG=null;"; b = "const FB_ADMINS=[];"
assert a in src and b in src, "FB placeholders missing in src/app.html"
src = src.replace(a, "const FB_CONFIG=" + json.dumps(cfg["firebase"], separators=(",", ":")) + ";")
src = src.replace(b, "const FB_ADMINS=" + json.dumps(cfg["admins"]) + ";")
VER = time.strftime('%Y%m%d%H%M%S', time.gmtime())  # رقم النسخة: الموقع يقارنه بـ version.json ويحدّث نفسه
head = ('<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>سجل العمل الطلابي</title><meta name="theme-color" content="#0b7a3e">'
        '<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon-192.png">'
        '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">'
        '<meta name="apple-mobile-web-app-title" content="العمل الطلابي">'
        '<meta name="app-ver" content="' + VER + '"></head><body>\n')
out = root / "dist"; out.mkdir(exist_ok=True)
(out / "index.html").write_text(head + src + "\n</body></html>", encoding="utf-8")
import shutil
for f in ("sw.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"):
    shutil.copy(root / "src" / f, out / f)
# موقع المالية: رابط منفصل /finance (نفس مشروع Firebase، بيانات منفصلة fin_*)
fin = (root / "finance" / "index.html").read_text(encoding="utf-8")
fa, fb = "  firebase:null,", "  heads:[],"
assert fa in fin and fb in fin, "finance CONFIG placeholders missing"
fin = fin.replace(fa, "  firebase:" + json.dumps(cfg["firebase"], separators=(",", ":")) + ",", 1)
fin = fin.replace(fb, "  heads:" + json.dumps(cfg["admins"]) + ",", 1)
fo = out / "finance"; (fo / "fonts").mkdir(parents=True, exist_ok=True)
(fo / "index.html").write_text(fin, encoding="utf-8")
shutil.copy(root / "finance" / "logo.jpg", fo / "logo.jpg")
shutil.copy(root / "finance" / "logo-clean.png", fo / "logo-clean.png")
shutil.copy(root / "src" / "logo.png", out / "logo.png")
shutil.copy(root / "finance" / "manifest.webmanifest", fo / "manifest.webmanifest")
for f in (root / "finance" / "fonts").glob("*.ttf"):
    shutil.copy(f, fo / "fonts" / f.name)
(out / "version.json").write_text(json.dumps({"v": VER}), encoding="utf-8")
print("built", out / "index.html", VER)
