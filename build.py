import time
"""Builds the static pages of resalta.co from partials. Run: python3 build.py"""
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"

HEAD = r"""<!doctype html>
<html lang="es-MX">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="p:domain_verify" content="e08fbd722a048a9a01b25868d21afbb3"/>
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://resalta.co{og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:type" content="{og_type}">
<meta property="og:site_name" content="Resalta">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="https://resalta.co{og}">
<meta property="og:url" content="https://resalta.co/{path}">
<link rel="canonical" href="https://resalta.co/{path}">
<meta name="theme-color" content="#6E7E8E">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/assets/img/favicon-32.png" sizes="32x32">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,300..600&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/site.css?v=__V__">
<script>try{{var _q=new URLSearchParams(location.search),_u={{}};["utm_source","utm_medium","utm_campaign","utm_content"].forEach(function(k){{if(_q.get(k))_u[k]=_q.get(k).slice(0,80)}});if(!_u.utm_source&&_q.get("fbclid")){{_u.utm_source="facebook";_u.utm_medium=_u.utm_medium||"paid"}}if(!_u.utm_source&&_q.get("gclid")){{_u.utm_source="google";_u.utm_medium=_u.utm_medium||"cpc"}}if(!_u.utm_source&&_q.get("ttclid")){{_u.utm_source="tiktok";_u.utm_medium=_u.utm_medium||"paid"}}if(_u.utm_source||_u.utm_campaign)sessionStorage.setItem("rs_utm",JSON.stringify(_u))}}catch(e){{}}</script>
<script>try{{var _p=location.pathname;if(/\.html$/.test(_p))history.replaceState(null,"",((/\/index\.html$/.test(_p)?_p.slice(0,-10):_p.slice(0,-5))||"/")+location.search+location.hash)}}catch(e){{}}</script>
<script>try{{var _d=document.documentElement;if(document.fonts&&document.fonts.load){{_d.classList.add("fload");var _ok=function(){{_d.classList.remove("fload")}};Promise.all([document.fonts.load("300 40px Inter"),document.fonts.load("400 16px Inter"),document.fonts.load("600 16px Inter")]).then(_ok,_ok);setTimeout(_ok,900)}}}}catch(e){{}}</script>
<script>try{{if(localStorage.getItem("sb-jxluabbugwdonqchbaxm-auth-token"))document.documentElement.classList.add("authed")}}catch(e){{}}</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-F5L2THEVH0"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments)}}gtag("js",new Date());gtag("config","G-F5L2THEVH0");</script>
<script>!function(f,b,e,v,n,t,s){{if(f.fbq)return;n=f.fbq=function(){{n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)}};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");fbq("init","3159447567559166");fbq("track","PageView");</script>
{extra_head}
</head>
<body data-page="{page}">
"""

HEADER = """<header class="site-header">
  <div class="wrap nav">
    <a class="brand" href="/" aria-label="Resalta, inicio"><img src="/assets/img/mark-ink.svg" alt=""><span>resalta</span></a>
    <nav class="nav-links" id="navLinks">
      <a href="/#como-funciona">Cómo funciona</a>
      <a href="/#por-que">Por qué Resalta</a>
      <a href="/calificacion">Calificación gratis</a>
      <a href="/#preguntas">Preguntas</a>
      <a href="/blog">Blog</a>
      <a href="/cuenta" class="menu-only" data-auth="out">Entrar</a>
      <a href="/panel" class="menu-only" data-auth="in">Mi cuenta</a>
      <a href="/" class="menu-only menu-salir" data-auth="in" id="navSalir">Cerrar sesión</a>
    </nav>
    <div class="nav-cta">
      <a class="btn btn-ghost" href="/cuenta" data-auth="out">Entrar</a>
      <a class="btn btn-ghost" href="/panel" data-auth="in">Mi cuenta</a>
      <a class="btn btn-primary" href="/analisis" data-auth="out">Empieza tu plan</a>
      <a class="btn btn-primary" href="/analisis" data-auth="in">Nuevo análisis</a>
      <button class="menu-btn" id="menuBtn" type="button" aria-label="Abrir menú" aria-controls="navLinks" aria-expanded="false"><span class="burger" aria-hidden="true"><i></i><i></i></span></button>
    </div>
  </div>
</header>
"""

FOOTER = """<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div style="max-width:320px">
        <a class="brand" href="/"><img src="/assets/img/mark-ink.svg" alt=""><span>resalta</span></a>
        <p class="hint" style="margin-top:14px">Análisis facial con método. Un plan claro para mejorar tu apariencia.</p>
      </div>
      <div>
        <p class="label" style="margin-bottom:10px">Resalta</p>
        <a href="/#como-funciona">Cómo funciona</a>
        <a href="/#precio">Planes</a>
        <a href="/#preguntas">Preguntas frecuentes</a>
        <a href="/blog">Blog</a>
        <a href="/cuenta">Entrar</a>
        <a href="https://afiliados.resalta.co">Programa de afiliados</a>
      </div>
      <div>
        <p class="label" style="margin-bottom:10px">Síguenos</p>
        <a href="https://www.instagram.com/resalta.co/" rel="noopener">Instagram</a>
        <a href="https://www.tiktok.com/@resalta.co" rel="noopener">TikTok</a>
        <a href="https://www.youtube.com/@resalta_co" rel="noopener">YouTube</a>
        <a href="https://www.facebook.com/resalta.co" rel="noopener">Facebook</a>
      </div>
      <div>
        <p class="label" style="margin-bottom:10px">Legal</p>
        <a href="/privacidad">Aviso de privacidad</a>
        <a href="/terminos">Términos y condiciones</a>
        <a href="mailto:contacto@resalta.co">contacto@resalta.co</a>
      </div>
    </div>
    <p class="copy">© <span id="year"></span> Resalta. Resalta no ofrece diagnósticos ni tratamientos médicos.</p>
  </div>
</footer>
"""

SCRIPTS = """<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
<script src="/assets/js/config.js?v=__V__"></script>
<script src="/assets/js/app.js?v=__V__"></script>
{extra_scripts}
</body>
</html>
"""

PAGES = [
    # file, title, description, extra scripts
    ("index.html", "Resalta · Análisis facial con método", "Medimos tu rostro de frente y de perfil, con más de 110 evaluaciones, y te damos un plan personalizado para mejorar tu apariencia.", ""),
    ("cuenta.html", "Entrar · Resalta", "Crea tu cuenta o entra a Resalta.", ""),
    ("analisis.html", "Tu análisis · Resalta", "Sube tus fotos y recibe tu análisis facial completo.", ""),
    ("panel.html", "Mi cuenta · Resalta", "Tus análisis y reportes.", ""),
    ("gracias.html", "Pago recibido · Resalta", "Recibimos tu pago.", ""),
    ("privacidad.html", "Aviso de privacidad · Resalta", "Aviso de privacidad integral de Resalta.", ""),
    ("terminos.html", "Términos y condiciones · Resalta", "Términos y condiciones de Resalta.", ""),
    ("calificacion.html", "Calificación facial gratis · Resalta", "Descubre qué tan atractiva es tu cara, del 1 al 10 y en una escala real donde 5 es el promedio. Gratis y en 30 segundos.", ""),
    ("reporte.html", "Tu reporte · Resalta", "Tu análisis facial para leer y descargar.", '<script src="/assets/js/reporte.js?v=__V__"></script>'),
    ("plan.html", "Tu plan del mes · Resalta", "Tu plan de nutrición y ejercicio para leer y descargar.", '<script src="/assets/js/plan.js?v=__V__"></script>'),
    ("visor.html", "Tu cara, medida · Resalta", "Vista previa del visor de medidas de Resalta.", ""),
    ("404.html", "Página no encontrada · Resalta", "Esta página no existe.", ""),
    ("creadores.html", "Programa de creadores · Resalta", "Gana 50% de cada análisis de Resalta que recomiendes. Tu audiencia recibe 10% de descuento y tú cobras cada mes.", ""),
    ("herramientas/index.html", "Herramientas gratis para tu cara · Resalta", "Forma de cara, simetría, colorimetría, edad visual y test de belleza con una foto. Herramientas gratis y sin registro.", ""),
    ("herramientas/test-de-belleza.html", "Test de belleza facial gratis: tu calificación del 1 al 10 · Resalta", "Haz el test de belleza facial gratis con una foto. Te damos tu calificación del 1 al 10, en una escala real donde 5 es el promedio, y tu puntaje en cada zona de tu cara.", ""),
    ("herramientas/forma-de-cara.html", "Qué forma de cara tengo: descúbrelo con tu foto gratis · Resalta", "Descubre qué forma de cara tienes con una foto: ovalada, redonda, cuadrada, alargada, corazón o diamante. Gratis, con medidas reales y qué corte, lentes y cejas te favorecen.", ""),
    ("herramientas/simetria-facial.html", "Test de simetría facial gratis: mide qué tan simétrica es tu cara · Resalta", "Mide tu simetría facial con una foto. Comparamos cejas, ojos, nariz, boca, pómulos y mandíbula de cada lado y te enseñamos tu cara con dos lados iguales.", ""),
    ("herramientas/test-de-colorimetria.html", "Test de colorimetría gratis con foto: descubre tu estación · Resalta", "Haz el test de colorimetría gratis con una foto. Medimos el tono de tu piel, tus ojos y tu cabello y te decimos tu estación, tu subtono y tu paleta de colores.", ""),
    ("herramientas/que-edad-aparento.html", "¿Qué edad aparento? Calcula tu edad visual con una foto · Resalta", "Descubre qué edad aparentas con una foto. Un modelo entrenado con miles de caras estima tu edad visual y la compara con tu edad real. Gratis.", ""),
    ("herramientas/tipo-de-cuerpo.html", "Qué tipo de cuerpo tengo: calculadora con tus medidas · Resalta", "Calcula tu tipo de cuerpo con tus medidas de busto o pecho, cintura y cadera. Reloj de arena, triángulo, rectángulo y más, con qué ropa te favorece. Para mujer y hombre.", ""),
    ("blog.html", "Blog · Resalta", "Simetría, proporciones, mandíbula y procedimientos: lo que hay que saber de tu cara, explicado claro y con medidas.", ""),
]

# Blog posts are discovered from src/blog/*.html. Each starts with a one-line comment:
# <!--post {"titulo": ..., "descripcion": ..., "pilar": ..., "resumen": ..., "minutos": 6, "fecha": "YYYY-MM-DD", "imagen": "/assets/img/..."} -->
# They get their own page, a card on /blog (newest first) and a line in sitemap.xml.
import json, html as _html, re as _re
POSTS = []
for f in sorted((SRC / "blog").glob("*.html")):
    m = _re.match(r"<!--post (\{.*?\}) -->\n?", f.read_text(encoding="utf-8"), _re.S)
    if not m:
        continue
    meta = json.loads(m.group(1)); meta["slug"] = f.stem
    POSTS.append(meta)
# Posts can be written ahead: a post only goes live once its date arrives (Mexico City time).
import datetime as _dt
_HOY_MX = (_dt.datetime.now(_dt.timezone.utc) - _dt.timedelta(hours=6)).strftime("%Y-%m-%d")
POSTS = [p for p in POSTS if p["fecha"] <= _HOY_MX]
POSTS.sort(key=lambda x: x["fecha"], reverse=True)
for meta in POSTS:
    PAGES.append((f"blog/{meta['slug']}.html", f"{meta['titulo']} · Resalta", meta["descripcion"], ""))
CARDS = "\n".join(
    f"""    <a class="blog-card" href="/blog/{p['slug']}">
      <span class="blog-img"><img src="{_html.escape(p.get('imagen') or '/assets/img/analysis-face.jpg')}" alt="" loading="lazy"></span>
      <span class="tag">{_html.escape(p['pilar'])}</span>
      <h2>{_html.escape(p['titulo'])}</h2>
      <p>{_html.escape(p['resumen'])}</p>
      <span class="blog-meta">{int(p.get('minutos') or 5)} min de lectura</span>
    </a>""" for p in POSTS)
_hoy = _HOY_MX
_urls = [("", "1.0", _hoy), ("blog", "0.7", POSTS[0]["fecha"] if POSTS else _hoy)] + [(f"blog/{p['slug']}", "0.7", p["fecha"]) for p in POSTS] + [("calificacion", "0.9", _hoy), ("herramientas/", "0.8", _hoy)] + [(f"herramientas/{_t}", "0.8", _hoy) for _t in ("test-de-belleza", "forma-de-cara", "simetria-facial", "test-de-colorimetria", "que-edad-aparento", "tipo-de-cuerpo")] + [ ("creadores", "0.6", _hoy), ("privacidad", "0.2", _hoy), ("terminos", "0.2", _hoy)]
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"  <url><loc>https://resalta.co/{u}</loc><lastmod>{d}</lastmod><priority>{pr}</priority></url>\n" for u, pr, d in _urls) + "</urlset>\n", encoding="utf-8")

# Runs before the page paints, so signed-out visitors go straight to sign-in (and signed-in ones skip it)
# instead of seeing the wrong page flash for a moment. Links coming back from Google or email are left alone.
_KEY = "sb-jxluabbugwdonqchbaxm-auth-token"
_GATE = '<script>(function(){{try{{var t=localStorage.getItem("' + _KEY + '"),back=/[?&#](code|access_token|error|type)=/.test(location.href);{body}}}catch(e){{}}}})()</script>'
GATES = {
    "reporte": _GATE.format(body='if(!t&&!back)location.replace("/cuenta?modo=entrar&next="+encodeURIComponent(location.pathname+location.search));'),
    "plan": _GATE.format(body='if(!t&&!back)location.replace("/cuenta?modo=entrar&next="+encodeURIComponent(location.pathname+location.search));'),
    "panel": _GATE.format(body='if(!t&&!back)location.replace("/cuenta?modo=entrar&next=/panel");'),
    "cuenta": _GATE.format(body='var an=false;try{an=!!JSON.parse(t).user.is_anonymous}catch(e){}if(t&&!an&&!back&&!/[?&]modo=(nueva|recuperar)/.test(location.search)){var n=new URLSearchParams(location.search).get("next")||"/panel";if(!/^\\/(?!\\/)/.test(n))n="/panel";location.replace(n);}'),
}

for fname, title, desc, extra in PAGES:
    body = (SRC / fname).read_text(encoding="utf-8")
    body = _re.sub(r"^<!--post .*? -->\n?", "", body, flags=_re.S)
    if fname == "blog.html":
        body = body.replace("<!--POSTS-->", CARDS)
    page = fname.replace(".html", "").replace("/", "-")
    # Open Graph image: assets/img/og/<page>.jpg when it exists. Blog posts fall back to their own photo.
    og = f"/assets/img/og/{page}.jpg"
    if not (ROOT / og.lstrip("/")).exists():
        _post = next((p for p in POSTS if f"blog/{p['slug']}.html" == fname), None)
        og = (_post.get("imagen") if _post else None) or "/assets/img/og.png"
    html = HEAD.format(title=title, desc=desc, path="" if fname == "index.html" else (fname[:-10] if fname.endswith("/index.html") else fname[:-5]), page=page, extra_head=GATES.get(page, ""), og=og, og_type="article" if fname.startswith("blog/") else "website")
    html += HEADER + body + FOOTER + SCRIPTS.format(extra_scripts=extra)
    if fname == "analisis.html":
        html = html.replace('<meta name="theme-color" content="#6E7E8E">', '<meta name="theme-color" content="#56636E">')
    if fname == "index.html":  # these used to live only in the published page and a rebuild erased them
        html = html.replace('</title>', '</title>\n  <meta name="facebook-domain-verification" content="2a9ktk78g7la0d2l8ff4rxe8g8bhv9" />', 1)
        html = html.replace('src="/assets/img/mark-ink.svg" alt="">', 'src="/assets/img/mark-ink.svg" alt="" loading="lazy" decoding="async">')
    html = html.replace("__V__", str(int(time.time())))
    (ROOT / fname).write_text(html, encoding="utf-8")
    print("built", fname)


# ---------- Affiliate portal (afiliados.resalta.co) ----------
# Built here so it shares the site's styles and code, then published from its own repo with CNAME afiliados.resalta.co.
# Assets load from resalta.co; its sign-in session is separate because it lives on another subdomain.
V = str(int(time.time()))
P_HEADER = """<header class="site-header">
  <div class="wrap nav">
    <a class="brand" href="/" aria-label="Resalta afiliados, inicio"><img src="https://resalta.co/assets/img/mark-ink.svg" alt=""><span>resalta</span><span class="hint" style="margin-left:8px;font-size:13px">afiliados</span></a>
    <div class="nav-cta">
      <a class="btn btn-ghost" href="https://resalta.co">Ir a resalta.co</a>
      <button class="btn btn-ghost" type="button" id="afSalir" hidden>Salir</button>
    </div>
  </div>
</header>
"""
P_FOOTER = """<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div style="max-width:320px">
        <a class="brand" href="/"><img src="https://resalta.co/assets/img/mark-ink.svg" alt=""><span>resalta</span></a>
        <p class="hint" style="margin-top:14px">Programa de afiliados de Resalta.</p>
      </div>
      <div>
        <p class="label" style="margin-bottom:10px">Resalta</p>
        <a href="https://resalta.co">Sitio principal</a>
        <a href="https://resalta.co/blog">Blog</a>
      </div>
      <div>
        <p class="label" style="margin-bottom:10px">Legal</p>
        <a href="https://resalta.co/privacidad">Aviso de privacidad</a>
        <a href="https://resalta.co/terminos">Términos y condiciones</a>
        <a href="mailto:contacto@resalta.co">contacto@resalta.co</a>
      </div>
    </div>
    <p class="copy">© <span id="year"></span> Resalta.</p>
  </div>
</footer>
"""
head = HEAD.format(title="Programa de afiliados · Resalta", desc="Gana 50% por cada análisis de Resalta que recomiendes con tu link.", path="", page="portal", extra_head="", og="/assets/img/og/creadores.jpg", og_type="website")
head = head.replace('href="https://resalta.co/"', 'href="https://afiliados.resalta.co/"').replace('content="https://resalta.co/"', 'content="https://afiliados.resalta.co/"')
head = head.replace('href="/assets/', 'href="https://resalta.co/assets/')
head = _re.sub(r'<script>try\{\{if\(localStorage.*?</script>\n', '', head)
head = head.replace('{{', '{').replace('}}', '}') if '{{' in head else head
scripts = SCRIPTS.format(extra_scripts="").replace('src="/assets/', 'src="https://resalta.co/assets/')
portal = head + P_HEADER + (SRC / "afiliados.html").read_text(encoding="utf-8") + P_FOOTER + scripts
portal = portal.replace("__V__", V)
out = ROOT.parent / "afiliados-site"; out.mkdir(exist_ok=True)
(out / "index.html").write_text(portal, encoding="utf-8")
(out / "404.html").write_text(portal, encoding="utf-8")
(out / "CNAME").write_text("afiliados.resalta.co\n", encoding="utf-8")
print("built portal", out)
# The old page on resalta.co now forwards to the portal (keeps any ?ref= or other query).
# Short links for bios and descriptions: resalta.co/ig, /tt, ... send people to the home page with
# campaign tags, so the admin panel can tell which link brought each visit, lead and sale.
CORTOS = {
    "ig": ("instagram", "bio", "perfil"), "tt": ("tiktok", "bio", "perfil"), "yt": ("youtube", "descripcion", "canal"),
    "fb": ("facebook", "bio", "perfil"), "x": ("x", "bio", "perfil"), "wa": ("whatsapp", "mensaje", "compartido"),
}
for _k, (_s, _m, _c) in CORTOS.items():
    _dest = f"/?utm_source={_s}&utm_medium={_m}&utm_campaign={_c}"
    (ROOT / f"{_k}.html").write_text(f'<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>Resalta</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={_dest}"><script>location.replace("{_dest}")</script></head><body><a href="{_dest}">Resalta</a></body></html>\n', encoding="utf-8")
(ROOT / "afiliados.html").write_text('<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>Programa de afiliados · Resalta</title><meta name="robots" content="noindex"><link rel="canonical" href="https://afiliados.resalta.co/"><meta http-equiv="refresh" content="0;url=https://afiliados.resalta.co/"><script>location.replace("https://afiliados.resalta.co/"+location.search)</script></head><body><a href="https://afiliados.resalta.co/">Programa de afiliados</a></body></html>\n', encoding="utf-8")
