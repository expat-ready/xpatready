"""FormCalc tokenizer and recursive-descent parser for the XFA feature census (B170j-0). Read-only analysis, not app code.

Grammar: XFA Specification 3.3, chapter 25 "FormCalc Specification" (lexical grammar 25.2, syntactic grammar 25.3):
expression lists, if/elseif/else/endif, while/do/endwhile, for/upto/downto/step/do/endfor, foreach/in/do/endfor,
do/end blocks, var and func declarations, break/continue/return, assignments, and SOM accessors with `.`, `..`, `.#`
and `[n | * | expr]` selectors. `parse(text)` returns a summary: ok, error, the built-in functions called, the method
calls on accessors, user functions, and whether the whole script is one bare SOM reference (the only FormCalc the
engine runs today, gate.ts / bare-som.ts).
"""
import re

KEYWORDS = {
    "and", "break", "continue", "do", "downto", "else", "elseif", "end", "endfor", "endfunc", "endif", "endwhile",
    "eq", "exit", "for", "foreach", "func", "ge", "gt", "if", "in", "infinity", "le", "lt", "nan", "ne", "not",
    "null", "or", "return", "step", "then", "this", "throw", "upto", "var", "while",
}
TOKEN = re.compile(
    r"""(?P<ws>[ \t\r\n\f\v   ]+)
       |(?P<comment>(?://|;)[^\n]*)
       |(?P<string>"(?:[^"]|"")*")
       |(?P<number>(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)
       |(?P<ident>[A-Za-z_$!À-￿][A-Za-z0-9_$À-￿]*)
       |(?P<op>\.\.|\.\#|\.\*|<=|>=|==|<>|[-+*/=<>&|().,\[\]\{\}\#])""",
    re.X,
)


class FcError(Exception):
    pass


def tokenize(text):
    out, pos = [], 0
    while pos < len(text):
        m = TOKEN.match(text, pos)
        if not m:
            raise FcError(f"unexpected character {text[pos]!r} at {pos}")
        pos = m.end()
        kind = m.lastgroup
        if kind in ("ws", "comment"):
            continue
        val = m.group(kind)
        if kind == "ident" and val.lower() in KEYWORDS:
            kind, val = "kw", val.lower()
        out.append((kind, val))
    out.append(("eof", ""))
    return out


class Parser:
    def __init__(self, text):
        self.t = tokenize(text)
        self.i = 0
        self.calls = []        # built-in or user function calls: name
        self.methods = []      # accessor method calls: last segment name
        self.funcs = set()     # user-defined functions
        self.accessors = 0
        self.assignments = 0
        self.constructs = set()

    def peek(self, k=0):
        return self.t[self.i + k]

    def at(self, kind, val=None):
        tk = self.peek()
        return tk[0] == kind and (val is None or tk[1] == val)

    def eat(self, kind, val=None):
        if not self.at(kind, val):
            raise FcError(f"expected {val or kind}, got {self.peek()[1]!r} (token {self.i})")
        tk = self.t[self.i]
        self.i += 1
        return tk

    def program(self):
        self.exprlist(())
        self.eat("eof")

    def exprlist(self, stops):
        while not self.at("eof") and not (self.peek()[0] == "kw" and self.peek()[1] in stops):
            self.expression()

    def expression(self):
        k, v = self.peek()
        if k == "kw":
            if v == "if":
                return self.if_expr()
            if v == "while":
                self.constructs.add("while")
                self.eat("kw", "while"); self.paren(); self.eat("kw", "do"); self.exprlist(("endwhile",)); self.eat("kw", "endwhile")
                return
            if v == "for":
                self.constructs.add("for")
                self.eat("kw", "for")
                if self.at("kw", "var"):
                    self.eat("kw", "var")
                self.eat("ident"); self.eat("op", "="); self.simple()
                if self.at("kw", "upto"):
                    self.eat("kw", "upto")
                else:
                    self.eat("kw", "downto")
                self.simple()
                if self.at("kw", "step"):
                    self.eat("kw", "step"); self.simple()
                self.eat("kw", "do"); self.exprlist(("endfor",)); self.eat("kw", "endfor")
                return
            if v == "foreach":
                self.constructs.add("foreach")
                self.eat("kw", "foreach"); self.eat("ident"); self.eat("kw", "in"); self.eat("op", "(")
                self.arglist(")"); self.eat("kw", "do"); self.exprlist(("endfor",)); self.eat("kw", "endfor")
                return
            if v == "do":
                self.constructs.add("do-block")
                self.eat("kw", "do"); self.exprlist(("end",)); self.eat("kw", "end")
                return
            if v == "var":
                self.constructs.add("var")
                self.eat("kw", "var"); self.eat("ident")
                if self.at("op", "="):
                    self.eat("op", "="); self.simple()
                return
            if v == "func":
                self.constructs.add("func")
                self.eat("kw", "func"); name = self.eat("ident")[1]; self.funcs.add(name.lower()); self.eat("op", "(")
                if not self.at("op", ")"):
                    self.eat("ident")
                    while self.at("op", ","):
                        self.eat("op", ","); self.eat("ident")
                self.eat("op", ")"); self.eat("kw", "do"); self.exprlist(("endfunc",)); self.eat("kw", "endfunc")
                return
            if v in ("break", "continue"):
                self.constructs.add(v); self.eat("kw", v)
                return
            if v in ("return", "throw", "exit"):
                self.constructs.add(v); self.eat("kw", v)
                if not self.at("eof") and not (self.peek()[0] == "kw" and self.peek()[1] in ("endif", "endfunc", "endwhile", "endfor", "end", "else", "elseif")):
                    self.simple()
                return
        self.simple()
        if self.at("op", "="):
            self.assignments += 1
            self.constructs.add("assignment")
            self.eat("op", "="); self.simple()

    def if_expr(self):
        self.constructs.add("if")
        self.eat("kw", "if"); self.paren(); self.eat("kw", "then"); self.exprlist(("elseif", "else", "endif"))
        while self.at("kw", "elseif"):
            self.eat("kw", "elseif"); self.paren(); self.eat("kw", "then"); self.exprlist(("elseif", "else", "endif"))
        if self.at("kw", "else"):
            self.eat("kw", "else"); self.exprlist(("endif",))
        self.eat("kw", "endif")

    def paren(self):
        self.eat("op", "("); self.simple(); self.eat("op", ")")

    def arglist(self, close):
        if not self.at("op", close):
            self.simple()
            while self.at("op", ","):
                self.eat("op", ","); self.simple()
        self.eat("op", close)

    # simple expression: or > and > equality > relational > additive > multiplicative > unary > primary
    def simple(self):
        self.binary(0)

    LEVELS = [
        ({("op", "|"), ("kw", "or")}),
        ({("op", "&"), ("kw", "and")}),
        ({("op", "=="), ("op", "<>"), ("kw", "eq"), ("kw", "ne")}),
        ({("op", "<"), ("op", ">"), ("op", "<="), ("op", ">="), ("kw", "lt"), ("kw", "gt"), ("kw", "le"), ("kw", "ge")}),
        ({("op", "+"), ("op", "-")}),
        ({("op", "*"), ("op", "/")}),
    ]

    def binary(self, level):
        if level == len(self.LEVELS):
            return self.unary()
        self.binary(level + 1)
        while self.peek() in self.LEVELS[level]:
            self.i += 1
            self.binary(level + 1)

    def unary(self):
        if self.at("op", "-") or self.at("op", "+") or self.at("kw", "not"):
            self.i += 1
            return self.unary()
        self.primary()

    def primary(self):
        k, v = self.peek()
        if k in ("number", "string"):
            self.i += 1
            return
        if k == "kw" and v in ("null", "nan", "infinity"):
            self.i += 1
            return
        if self.at("op", "("):
            self.eat("op", "("); self.simple()
            while self.at("op", ","):  # a parenthesised list is a value list in some contexts
                self.eat("op", ","); self.simple()
            self.eat("op", ")")
            return
        if k == "ident" or (k == "kw" and v == "this"):
            return self.accessor()
        raise FcError(f"unexpected {v!r} (token {self.i})")

    def accessor(self):
        self.accessors += 1
        name = self.t[self.i][1]
        self.i += 1
        if self.at("op", "("):  # function call
            self.calls.append(name)
            self.eat("op", "("); self.arglist(")")
        self.selectors()
        while self.at("op", ".") or self.at("op", "..") or self.at("op", ".#") or self.at("op", ".*"):
            op = self.t[self.i][1]
            self.i += 1
            if op == ".*":
                self.constructs.add("all-children")
                self.selectors()
                continue
            if op == ".#":
                self.constructs.add("class-or-property")
            if op == "..":
                self.constructs.add("descendant")
            if self.at("op", "#"):
                self.i += 1
            seg = self.peek()
            if seg[0] not in ("ident", "kw"):
                raise FcError(f"expected a name after {op}, got {seg[1]!r}")
            self.i += 1
            if self.at("op", "("):
                self.methods.append(seg[1])
                self.eat("op", "("); self.arglist(")")
            self.selectors()

    def selectors(self):
        while self.at("op", "["):
            self.eat("op", "[")
            if self.at("op", "*"):
                self.constructs.add("all-occurrences [*]")
                self.eat("op", "*")
            else:
                self.constructs.add("index [n]")
                self.simple()
            self.eat("op", "]")


BARE_SOM = re.compile(r"^\$?[A-Za-z_][A-Za-z0-9_]*(\[\d+\])?(\.[A-Za-z_][A-Za-z0-9_]*(\[\d+\])?)*$")


def parse(text):
    """Summary of one FormCalc script. `ok` False carries `error` (the script does not parse under this grammar)."""
    p = Parser(text)
    try:
        p.program()
        ok, err = True, None
    except FcError as e:
        ok, err = False, str(e)
    builtins = sorted({c for c in p.calls if c.lower() not in p.funcs}, key=str.lower)
    return {
        "ok": ok,
        "error": err,
        "builtins": builtins,
        "methods": sorted(set(p.methods)),
        "user_functions": sorted(p.funcs),
        "constructs": sorted(p.constructs),
        "bare_som": bool(BARE_SOM.match(text.strip())) if text.strip() else True,
    }
