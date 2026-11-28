"""Runs the PDF importer's own fixture checks in a browser. python3 tests/importer.py"""
import subprocess,time,sys,re
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8797'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as pw:
    pg=pw.chromium.launch().new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8797/importer/test.html');pg.wait_for_timeout(500)
    pg.click('text=Run fixture checks');pg.wait_for_timeout(25000)
    t=pg.inner_text('body');m=re.findall(r'(\d+)\s*(?:of|/)\s*(\d+)',t)
    print(t[-400:].replace('\n',' | '));print(errs)
    bad=len(re.findall(r'(?m)^FAIL\b',t)); p=len(re.findall(r'(?m)^PASS\b',t)); print('pass',p,'fail',bad)
    if bad:errs.append('fixture failures')
finally: srv.kill()
sys.exit(1 if errs else 0)
