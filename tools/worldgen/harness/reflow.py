#!/usr/bin/env python3
"""Cleanup task 12: make JS files readable without changing what they do.
- A `//` comment after code becomes `/* ... */`.
- A line over LIMIT characters is broken at safe points in code (after "; " or ", ", or before " && " / " || "),
  never inside a string, template text, regex or comment.
Usage: reflow.py [--max-file-lines N] file.js ...   (prints what it changed; files that would grow past N lines are skipped)
"""
import sys, re

LIMIT = 190
KW_BEFORE_REGEX = {'return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await'}


def states(src):
    """One state per character: 'c' code, 's' string, 't' template text, 'r' regex, 'l' line comment, 'b' block comment."""
    st = ['c'] * len(src)
    i, n = 0, len(src)
    stack = []  # template nesting: each entry is the brace depth at which the ${ opened
    depth = 0
    last = ''  # last significant code token (for regex detection)
    while i < n:
        ch = src[i]
        two = src[i:i + 2]
        if two == '//':
            j = src.find('\n', i); j = n if j < 0 else j
            for k in range(i, j): st[k] = 'l'
            i = j; continue
        if two == '/*':
            j = src.find('*/', i + 2); j = n if j < 0 else j + 2
            for k in range(i, j): st[k] = 'b'
            i = j; continue
        if ch in '\'"':
            j = i + 1
            while j < n and src[j] != ch:
                if src[j] == '\\': j += 1
                if j < n and src[j] == '\n': break
                j += 1
            for k in range(i, min(j + 1, n)): st[k] = 's'
            i = j + 1; last = 'str'; continue
        if ch == '`':
            i = template(src, st, i + 1, stack, depth); last = 'str'; continue
        if ch == '/':
            if last == '' or last in KW_BEFORE_REGEX or (len(last) == 1 and last in '(,=:[!&|?{};+-*%<>~^'):
                j = i + 1; cls = False
                while j < n:
                    c = src[j]
                    if c == '\\': j += 2; continue
                    if c == '[': cls = True
                    elif c == ']': cls = False
                    elif c == '/' and not cls: break
                    elif c == '\n': break
                    j += 1
                j += 1
                while j < n and src[j].isalpha(): j += 1
                for k in range(i, j): st[k] = 'r'
                i = j; last = 'rx'; continue
        if ch == '{': depth += 1
        if ch == '}':
            if stack and stack[-1] == depth:
                stack.pop(); st[i] = 'c'
                i = template(src, st, i + 1, stack, depth); last = 'str'; continue
            depth -= 1
        if not ch.isspace():
            if ch.isalnum() or ch in '_$':
                m = re.match(r'[\w$]+', src[i:])
                last = m.group(0); i += len(last); continue
            last = ch
        i += 1
    return st


def template(src, st, i, stack, depth):
    """Mark template text from i until the closing ` or a ${ (then push and return to code)."""
    n = len(src)
    while i < n:
        c = src[i]
        if c == '\\': st[i] = 't'; i += 1
        elif c == '`': st[i] = 't'; return i + 1
        elif src[i:i + 2] == '${':
            st[i] = st[i + 1] = 't'; stack.append(depth + 1)
            return i + 2 if not _bump(stack) else i + 2
        if i < n: st[i] = 't'
        i += 1
    return n


def _bump(stack):
    return False


def reflow(src):
    # the template tracker needs real brace depth: recompute with a small fix-up pass
    st = states2(src)
    lines, out, pos, changed = src.split('\n'), [], 0, 0
    for line in lines:
        s = st[pos:pos + len(line)]
        new = fix_comment(line, s)
        if new != line: changed += 1; line = new; s = None
        if len(line) > 200:
            if s is None:
                # re-run states on this single line in the context of the file: cheap approximation, only used for code lines
                s = None
            parts = split_line(line, s)
            if len(parts) > 1: changed += 1
            out.extend(parts)
        else:
            out.append(line)
        pos += len(lines[0]) if False else 0
        pos = pos  # placeholder, real position kept below
    return out, changed


def states2(src):
    """Same as states() but with correct brace depth for ${ } inside templates."""
    st = ['c'] * len(src)
    n = len(src)
    i = 0
    tstack = []  # brace depth at which each ${ was opened
    depth = 0
    last = ''

    def tpl(i):
        nonlocal depth
        while i < n:
            c = src[i]
            if c == '\\':
                st[i] = 't'
                if i + 1 < n: st[i + 1] = 't'
                i += 2; continue
            if c == '`':
                st[i] = 't'; return i + 1, False
            if src[i:i + 2] == '${':
                st[i] = st[i + 1] = 't'; depth += 1; tstack.append(depth); return i + 2, True
            st[i] = 't'; i += 1
        return n, False

    while i < n:
        ch = src[i]; two = src[i:i + 2]
        if two == '//':
            j = src.find('\n', i); j = n if j < 0 else j
            for k in range(i, j): st[k] = 'l'
            i = j; continue
        if two == '/*':
            j = src.find('*/', i + 2); j = n if j < 0 else j + 2
            for k in range(i, j): st[k] = 'b'
            i = j; continue
        if ch in '\'"':
            j = i + 1
            while j < n and src[j] != ch and src[j] != '\n':
                j += 2 if src[j] == '\\' else 1
            for k in range(i, min(j + 1, n)): st[k] = 's'
            i = j + 1; last = 'str'; continue
        if ch == '`':
            st[i] = 't'; i, _ = tpl(i + 1); last = 'str'; continue
        if ch == '/' and (last == '' or last in KW_BEFORE_REGEX or (len(last) == 1 and last in '(,=:[!&|?{};+-*%<>~^')):
            j = i + 1; cls = False
            while j < n:
                c = src[j]
                if c == '\\': j += 2; continue
                if c == '\n': break
                if c == '[': cls = True
                elif c == ']': cls = False
                elif c == '/' and not cls: break
                j += 1
            j += 1
            while j < n and src[j].isalpha(): j += 1
            for k in range(i, min(j, n)): st[k] = 'r'
            i = j; last = 'rx'; continue
        if ch == '{': depth += 1; last = '{'; i += 1; continue
        if ch == '}':
            if tstack and tstack[-1] == depth:
                tstack.pop(); depth -= 1; st[i] = 't'
                i, _ = tpl(i + 1); last = 'str'; continue
            depth -= 1; last = '}'; i += 1; continue
        if ch.isalnum() or ch in '_$':
            m = re.match(r'[\w$]+', src[i:]); last = m.group(0); i += len(last); continue
        if not ch.isspace(): last = ch
        i += 1
    return st


def fix_comment(line, s):
    """`code // text` -> `code /* text */` when the // starts a real line comment after code."""
    if s is None: return line
    for k in range(len(line) - 1):
        if line[k:k + 2] == '//' and s[k] == 'l':
            before = line[:k]
            if not any(s[j] == 'c' and not line[j].isspace() for j in range(k)): return line
            text = line[k + 2:].strip().replace('*/', '* /')
            return before.rstrip() + ' /* ' + text + ' */'
    return line


SPLITS = [(re.compile(r'; '), 1), (re.compile(r', '), 1), (re.compile(r' (?:&&|\|\|) '), 0)]


def split_line(line, s):
    if s is None: return [line]
    ind = re.match(r'\s*', line).group(0) + '  '
    parts, cur, cs = [], line, s
    first = True
    while len(cur) > 200:
        best = None
        for rx, after in SPLITS:
            for m in rx.finditer(cur):
                k = m.start()
                if not all(cs[j] == 'c' for j in range(m.start(), m.end())): continue
                cut = m.start() + after if after else m.start()
                if 40 < cut <= LIMIT and (best is None or cut > best[0]): best = (cut, after)
            if best: break
        if not best: break
        cut, after = best
        head = cur[:cut].rstrip()
        rest_start = cut + (1 if after else 1)  # drop the one space at the cut
        parts.append(head)
        cur = ind + cur[rest_start:]
        cs = ['c'] * len(ind) + cs[rest_start:]
        first = False
    parts.append(cur)
    return parts


def process(path, maxlines):
    src = open(path, encoding='utf-8').read()
    st = states2(src)
    lines = src.split('\n'); out = []; pos = 0; nc = ns = 0
    for line in lines:
        s = st[pos:pos + len(line)]; pos += len(line) + 1
        new = fix_comment(line, s)
        if new != line:
            nc += 1
            # comment text became block-comment text: rebuild states for this line only
            s = s[:len(new)] if len(new) <= len(s) else s + ['b'] * (len(new) - len(s))
            k = new.find(' /* ', len(line[:line.find('//')].rstrip()) - 1)
            for j in range(max(0, k), len(new)): s[j] = 'b'
            line = new
        if len(line) > 200:
            parts = split_line(line, s)
            if len(parts) > 1: ns += 1
            out.extend(parts)
        else:
            out.append(line)
    if maxlines and len(out) > maxlines and len(lines) <= maxlines:
        out = []; pos = 0; nc2 = 0
        for line in lines:  # comments only: don't push the file past the line limit
            s = st[pos:pos + len(line)]; pos += len(line) + 1
            out.append(fix_comment(line, s))
        ns = 0
    new_src = '\n'.join(out)
    if new_src != src:
        open(path, 'w', encoding='utf-8').write(new_src)
    print(f'{path}: comments {nc}, lines split {ns}, lines {len(lines)} -> {len(out)}')


if __name__ == '__main__':
    args = sys.argv[1:]; maxl = 0
    if args and args[0] == '--max-file-lines': maxl = int(args[1]); args = args[2:]
    for p in args: process(p, maxl)
