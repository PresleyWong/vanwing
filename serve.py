#!/usr/bin/env python3
"""Open the game on this computer:  python3 serve.py [port] [--built]
--built serves dist/, the version made for publishing, in a subfolder as GitHub Pages does"""
import sys,os,functools,http.server,webbrowser
BUILT='--built' in sys.argv;SUB='/vanwing/';AT=SUB if BUILT else '/'
class H(http.server.SimpleHTTPRequestHandler):
  extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary'}
  def translate_path(self,p):
    if BUILT: p=p[len(SUB)-1:] if p.startswith(SUB) else '/nothing-here'
    return super().translate_path(p)
  def log_message(self,*a): pass
  def end_headers(self): self.send_header('Cache-Control','no-cache');super().end_headers()
a=[q for q in sys.argv[1:] if q[:2]!='--'];p=int(a[0]) if a else 8100
try: s=http.server.ThreadingHTTPServer(('127.0.0.1',p),functools.partial(H,directory=os.path.join(os.path.dirname(os.path.abspath(__file__)),'dist' if BUILT else '')))
except OSError: sys.exit(f'Port {p} is busy. Try: python3 serve.py {p+1}')
print(f'Vanwing: http://localhost:{p}{AT}\nPress Ctrl+C to stop.')
if '--no-open' not in sys.argv: webbrowser.open(f'http://localhost:{p}{AT}')
try: s.serve_forever()
except KeyboardInterrupt: print()
