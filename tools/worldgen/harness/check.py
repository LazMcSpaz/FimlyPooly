#!/usr/bin/env python3
"""Harness check. Run from anywhere: python3 harness/check.py  (exit 1 on any failure).
Every failure message says how to fix it."""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
R = json.loads((ROOT / "harness" / "rules.json").read_text(encoding="utf-8"))
SKIP = set(R.get("ignore_dirs", [])) | {".git", "node_modules", "target", "build", "dist", "__pycache__", "archive", "harness"}
EXTS = tuple(R.get("source_extensions", []))
fails = []

def walk(pattern="*", base=ROOT):
    for p in base.rglob(pattern):
        if p.is_file() and not any(part in SKIP for part in p.relative_to(ROOT).parts):
            yield p

def rel(p):
    return p.relative_to(ROOT).as_posix()

# 1. Guidance files stay short
lim = R.get("doc_line_limits", {"root": 120, "folder": 60})
for p in walk("CLAUDE.md"):
    n = len(p.read_text(encoding="utf-8").splitlines())
    cap = lim["root"] if p.parent == ROOT else lim["folder"]
    if n > cap:
        fails.append(f"{rel(p)} is {n} lines (limit {cap}). Move detail into docs/ and link to it.")

# 2. Doc links point at real files
for p in walk("*.md"):
    text = re.sub(r"```.*?```", "", p.read_text(encoding="utf-8"), flags=re.S)
    for target in re.findall(r"\]\(([^)#\s]+)", text):
        if "://" in target or target.startswith("mailto:"):
            continue
        if not (p.parent / target).exists():
            fails.append(f"{rel(p)} links to missing '{target}'. Fix the link or restore the file.")

# 3. Every module has its own CLAUDE.md
for m in R.get("modules", []):
    if not (ROOT / m / "CLAUDE.md").exists():
        fails.append(f"Module '{m}' has no CLAUDE.md. Add one from the module template.")

# 4. Source files stay a manageable size
maxl = R.get("max_source_lines", 400)
for p in walk():
    if EXTS and p.suffix in EXTS:
        n = len(p.read_text(encoding="utf-8", errors="ignore").splitlines())
        if n > maxl:
            fails.append(f"{rel(p)} is {n} lines (limit {maxl}). Split it along one clear responsibility.")

# 5. Module boundaries
for b in R.get("boundaries", []):
    base = ROOT / b["from"]
    if not base.exists():
        fails.append(f"Boundary rule refers to missing folder '{b['from']}'. Update rules.json.")
        continue
    rx = re.compile(b["forbid_regex"])
    for p in walk(base=base):
        if p.suffix in EXTS:
            for i, line in enumerate(p.read_text(encoding="utf-8", errors="ignore").splitlines(), 1):
                if rx.search(line):
                    fails.append(f"{rel(p)}:{i} breaks a boundary ({b['why']}). Move the logic or route it through an allowed module.")

# 6. Only approved packages
allowed, found = set(R.get("allowed_dependencies", [])), set()
pj = ROOT / "package.json"
if pj.exists():
    d = json.loads(pj.read_text(encoding="utf-8"))
    for k in ("dependencies", "devDependencies"):
        found |= set(d.get(k, {}))
rq = ROOT / "requirements.txt"
if rq.exists():
    for line in rq.read_text(encoding="utf-8").splitlines():
        s = line.split("#")[0].strip()
        if s:
            found.add(re.split(r"[<>=!~\[; ]", s)[0])
for dep in sorted(found - allowed):
    fails.append(f"Package '{dep}' isn't approved. Remove it, or add a decision record and list it in rules.json.")

# 7. Code standards (this project): counted per file, so the ratchet catches any new case
pats = [(x, re.compile(x["regex"])) for x in R.get("patterns", [])]
words = R.get("forbid_words", [])
wrx = re.compile(r"\b(" + "|".join(map(re.escape, words)) + r")\b", re.I) if words else None
maxc = R.get("max_line_chars", 0)
for p in walk():
    if not (EXTS and p.suffix in EXTS):
        continue
    lines = p.read_text(encoding="utf-8", errors="ignore").splitlines()
    for x, rx in pats:
        if p.name in x.get("allow_files", []):
            continue
        n = sum(len(rx.findall(l)) for l in lines)
        if n:
            fails.append(f"{rel(p)} has {n} case(s) of {x['name']} ({x['why']}).")
    if wrx:
        wl = [l for l in lines if "canon-ok" not in l]  # a line marked canon-ok replaces real words with island ones
        hits = sorted({m.group(1).lower() for l in wl for m in wrx.finditer(l)})
        n = sum(len(wrx.findall(l)) for l in wl)
        if n:
            fails.append(f"{rel(p)} has {n} case(s) of real-world-word ({', '.join(hits)}). {R.get('forbid_words_why', '')} Use the island word.")
    if maxc:
        n = sum(1 for l in lines if len(l) > maxc)
        if n:
            fails.append(f"{rel(p)} has {n} case(s) of long-line (over {maxc} characters). Break the line up.")

# 8. An EXT hook is defined once per file: a second definition silently replaces the first
#    (it once dropped spawnBeast's "from the zone" switch). Wrapping another file's hook is fine.
for p in walk(base=ROOT / "peoplesim"):
    if p.suffix == ".js":
        seen = {}
        for name in re.findall(r"\bEXT\.(\w+) = ", p.read_text(encoding="utf-8", errors="ignore")):
            seen[name] = seen.get(name, 0) + 1
        for name, n in seen.items():
            if n > 1:
                fails.append(f"{rel(p)} defines EXT.{name} {n} times. Keep one definition, or wrap the earlier one on purpose.")

# 9. Only sim.js rolls the engine's dice: a module that calls rnd() defines its own (decision 0003).
for p in walk(base=ROOT / "peoplesim"):
    if p.name.startswith("goals_") and p.suffix == ".js":
        t = p.read_text(encoding="utf-8", errors="ignore")
        if re.search(r"\brnd\(\)", t) and "const rnd = HELP.dice(" not in t:
            fails.append(f"{rel(p)} rolls the engine's dice. Add `const rnd = HELP.dice(<unused prime>, 1);` at its top.")

# 10. Every module is in peoplesim/order.js, and the list names no missing file (a module left out never runs).
od = ROOT / "peoplesim" / "order.js"
if od.exists():
    listed = re.findall(r"'(goals_[\w]+\.js)'", od.read_text(encoding="utf-8"))
    have = {p.name for p in (ROOT / "peoplesim").glob("goals_*.js")}
    for n in sorted(have - set(listed)):
        fails.append(f"peoplesim/{n} is not in peoplesim/order.js, so it never runs. Add it where it belongs in the order.")
    for n in sorted(set(listed) - have):
        fails.append(f"peoplesim/order.js lists {n}, which does not exist. Remove it or restore the file.")

# 11. Every fact verb has words (standard 7): a case in words.js or an entry in words_more.js.
NOT_FACTS = {"missed"}  # verb-shaped values that are never written as facts
ps = ROOT / "peoplesim"
if (ps / "words.js").exists():
    wt = (ps / "words.js").read_text(encoding="utf-8") + (ps / "words_more.js").read_text(encoding="utf-8")
    wt += "".join(q.read_text(encoding="utf-8") for q in sorted(ps.glob("wants_words*.js")))  # words_more.js takes these in
    have = set(re.findall(r"case '(\w+)'", wt)) | set(re.findall(r"\b(\w+): (?:f\b|\(f\b|\(\) =>)", wt)) | set(re.findall(r"\bM\.(\w+) = ", wt))
    for p in sorted(list(ps.glob("goals_*.js")) + [ps / "sim.js"]):
        for v in sorted(set(re.findall(r"verb: '(\w+)'", p.read_text(encoding="utf-8"))) - have - NOT_FACTS):
            fails.append(f"{rel(p)} writes the verb '{v}', which has no words. Add a plain line to words_more.js.")

# Ratchet: known old problems live in harness/baseline.json and are tolerated.
# New problems fail. Fixed problems drop out of the baseline automatically.
# A counted problem ("has N case(s) of X") is tolerated while N stays at or below the baseline's N.
def key(msg):
    msg = re.sub(r":\d+ breaks", " breaks", msg)
    return re.sub(r"is \d+ lines", "is too long", msg)

CNT = re.compile(r"^(.*) has (\d+) case\(s\) of ([\w-]+)")
def counted(msg):
    m = CNT.match(msg)
    return (m.group(1) + "|" + m.group(3), int(m.group(2))) if m else None

BL = ROOT / "harness" / "baseline.json"
current = sorted({key(f) for f in fails})
if "--write-baseline" in sys.argv:
    BL.write_text(json.dumps(current, indent=2) + "\n", encoding="utf-8")
    print(f"Baseline written with {len(current)} known problem(s).")
    sys.exit(0)
known = set(json.loads(BL.read_text(encoding="utf-8"))) if BL.exists() else set()
kcount = {c[0]: c[1] for c in map(counted, known) if c}
def tolerated(f):
    if key(f) in known:
        return True
    c = counted(f)
    return bool(c) and c[0] in kcount and c[1] <= kcount[c[0]]
new = [f for f in fails if not tolerated(f)]
cur_keys = set(current)
cur_count = {c[0]: c[1] for c in map(counted, current) if c}
keep = set()
for k in known:
    c = counted(k)
    if k in cur_keys:
        keep.add(k)
    elif c and c[0] in cur_count and cur_count[c[0]] <= c[1]:
        keep.add(next(x for x in current if counted(x) and counted(x)[0] == c[0]))
fixed = len(known) - len(keep & known)
if keep != known and not new:
    BL.write_text(json.dumps(sorted(keep), indent=2) + "\n", encoding="utf-8")
    print(f"Ratchet: baseline tightened ({fixed} entr(y/ies) fixed or reduced).")
for f in new:
    print("FAIL:", f)
if keep:
    print(f"({len(keep)} known old problem(s) tolerated; see harness/baseline.json)")
print(f"Harness check: {len(new)} new problem(s)" if new else "Harness check passed")
sys.exit(1 if new else 0)
