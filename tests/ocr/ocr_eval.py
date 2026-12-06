import sys, json, time, re
from playwright.sync_api import sync_playwright
URL = "http://localhost:4173/"   # run `npm run build && npm run preview` first; label = sys.argv[1] if len(sys.argv) > 1 else "run"
cases = json.load(open('images/cases.json'))
norm = lambda s: re.sub(r'\s+', ' ', s.lower())
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1100, "height": 1500})
    page.add_init_script("localStorage.setItem('medvani_language','en'); localStorage.setItem('medvani_disclaimer_seen','1')")
    page.goto(URL); time.sleep(2); page.click(".tab-btn:nth-child(3)"); time.sleep(1.5)
    for c in cases:
        t0 = time.time()
        page.set_input_files("input.file-input", f"images/{c['file']}")
        try:
            page.wait_for_selector(".parsed-card, .ocr-error-box", timeout=150000)
        except Exception:
            rows.append((c, None, None, time.time() - t0)); continue
        time.sleep(0.4)
        err = page.query_selector(".ocr-error-box")
        if err:
            rows.append((c, "", "", time.time() - t0)); page.reload(); time.sleep(1.5); page.click(".tab-btn:nth-child(3)"); time.sleep(1); continue
        raw = page.evaluate("() => { const pre = document.querySelector('.parsed-card pre'); return pre ? pre.textContent : '' }")
        card = page.evaluate("""() => { const c = document.querySelector('.parsed-card').cloneNode(true);
              c.querySelectorAll('details, pre').forEach(n => n.remove()); return c.textContent }""")
        rows.append((c, norm(raw), norm(card), time.time() - t0))
        # fresh state for next image
        page.reload(); time.sleep(1.5); page.click(".tab-btn:nth-child(3)"); time.sleep(1)
    b.close()

tot_raw = tot_card = tot = 0
print(f"\n=== {label} ===")
for c, raw, card, secs in rows:
    exp = c['expect']; n = len(exp)
    if raw is None: print(f"{c['file']:18s} TIMEOUT"); tot += n; continue
    r_ok = [e for e in exp if norm(e) in raw]; p_ok = [e for e in exp if norm(e) in card]
    tot += n; tot_raw += len(r_ok); tot_card += len(p_ok)
    print(f"{c['file']:18s} OCR text {len(r_ok)}/{n} | parsed {len(p_ok)}/{n} | {secs:4.1f}s | missing in parsed: {[e for e in exp if e not in p_ok]}")
print(f"TOTAL  OCR text found {tot_raw}/{tot} ({tot_raw/tot:.0%})   |   shown by parser {tot_card}/{tot} ({tot_card/tot:.0%})")
json.dump([{'file': c['file'], 'raw': raw} for c, raw, card, s in rows], open(f'ocr_raw_{label}.json', 'w'), indent=1)
