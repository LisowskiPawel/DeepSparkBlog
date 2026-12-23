"""Check deterministic editorial rules in site-owned prose and templates."""

import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CODE_BLOCK = re.compile(
    r"(?ms)^ {0,3}(?P<fence>`{3,}|~{3,})[^\n]*\n.*?^(?: {0,3})(?P=fence)[`~]*[ \t]*$"
    r"|<(?P<element>pre|code|script|style|svg)\b[^>]*>.*?</(?P=element)\s*>"
)
INLINE_CODE = re.compile(r"(?P<ticks>`+)[^`\n]+(?P=ticks)")
EMOJI = re.compile(r"[\u2605\u2705\u274c\u274e\uFE0F\U0001F1E6-\U0001F1FF\U0001F300-\U0001FAFF]")
NUMBER_GLYPHS = re.compile(r"[\u2460-\u2473]")
STACKED_EMPHASIS = re.compile(
    r"(?<!\*)\*{3}(?![\s*]).+?(?<![\s*])\*{3}(?!\*)"
    r"|(?<!_)_{3}(?![\s_]).+?(?<![\s_])_{3}(?!_)"
    r"|\*\*_[^_\n]+_\*\*|__\*[^*\n]+\*__|\*__[^_\n]+__\*|_\*\*[^*\n]+\*\*_"
    r"|<strong\b[^>]*>\s*<em\b|<em\b[^>]*>\s*<strong\b"
)


def blank(match):
    return re.sub(r"[^\n]", " ", match.group())


def violations(source):
    prose = INLINE_CODE.sub(blank, CODE_BLOCK.sub(blank, source))
    for number, line in enumerate(prose.splitlines(), start=1):
        if EMOJI.search(line):
            yield number, "Use words or a labeled interface icon in place of decorative emoji."
        if NUMBER_GLYPHS.search(line):
            yield number, "Use an ordered list or ordinary numerals in place of circled numbers."
        if STACKED_EMPHASIS.search(line):
            yield number, "Use either bold or italic for a phrase."


def main():
    files = sorted((ROOT / "content").rglob("*.md"))
    files.extend(
        path for path in sorted((ROOT / "layouts").rglob("*.html"))
        if "thumbnails" not in path.relative_to(ROOT / "layouts").parts
    )
    errors = 0
    for path in files:
        for line, message in violations(path.read_text(encoding="utf-8-sig")):
            print(f"{path.relative_to(ROOT)}:{line}: {message}", file=sys.stderr)
            errors += 1
    if not errors:
        print(f"Editorial style checked in {len(files)} source files.")
    return bool(errors)


if __name__ == "__main__":
    raise SystemExit(main())
