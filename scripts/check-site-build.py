"""Check local links, assets, and heading anchors in Hugo's output."""

import argparse
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = Counter()
        self.references = []
        self.canonical = None
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if fields.get("id"):
            self.ids[fields["id"]] += 1
        if tag == "link" and fields.get("rel") == "canonical":
            self.canonical = fields.get("href")
        for attribute in ("href", "src", "data-src", "data-animation"):
            if fields.get(attribute):
                self.references.append(fields[attribute])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="Hugo output directory")
    args = parser.parse_args()
    root = args.destination.resolve()
    pages = {path: Page(path) for path in sorted(root.rglob("*.html"))}
    home = pages.get(root / "index.html")
    if not home or not home.canonical:
        parser.error("The output directory must contain a homepage with a canonical URL.")
    base = urlsplit(home.canonical)
    base_path = unquote(base.path).rstrip("/") + "/"
    errors = []
    checked = 0

    for path, page in pages.items():
        relative = path.relative_to(root).as_posix()
        url = urljoin(home.canonical, relative.removesuffix("index.html"))
        errors.extend(f"{relative}: duplicate id {name!r}" for name, count in page.ids.items() if count > 1)
        for reference in page.references:
            target = urlsplit(urljoin(url, reference))
            if target.scheme not in {"http", "https"} or target.netloc != base.netloc:
                continue
            checked += 1
            location = unquote(target.path)
            if not location.startswith(base_path):
                errors.append(f"{relative}: {reference!r} points outside the site path")
                continue
            destination = root / location.removeprefix(base_path)
            if destination.is_dir():
                destination /= "index.html"
            if not destination.is_file():
                errors.append(f"{relative}: {reference!r} has no generated target")
            elif destination in pages and target.fragment and unquote(target.fragment) not in pages[destination].ids:
                errors.append(f"{relative}: {reference!r} has no matching anchor")

    if errors:
        print("\n".join(sorted(set(errors))))
        return 1
    print(f"Checked {checked} local references across {len(pages)} generated HTML pages.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
