# Deep Spark

[Deep Spark](https://stoleckipawel.dev/) is Paweł Lisowski’s graphics engineering blog. The four-part [Frame Graph series](https://stoleckipawel.dev/posts/series/frame-graph/) covers scheduling, a runnable C++17 model, async compute, and Unreal Engine’s Render Dependency Graph.

## Run locally

Install Hugo **0.172.3 extended**, the version used by GitHub Pages and the upper version supported by Blowfish **3.13.0**. After cloning, from the repository root run

```sh
git submodule update --init --recursive
hugo server
```

On Windows, `preview-local.bat` runs the server in the current terminal. Open the URL printed by Hugo in a browser. The launchers use a local executable at `.tools/hugo/hugo.exe` when present, then fall back to `hugo` on your PATH.

In Rider, open the `DeepSparkBlog` directory as its own project. Its Git mapping points to this project root. On Windows, run `.\preview-local.bat` from the blog’s terminal.

Build the production site with `hugo --minify --panicOnWarning`. GitHub Pages serves the build from `main` via the deployment workflow. The live hostname is configured in Hugo, in `static/CNAME`, and in the GitHub Pages settings.

## Source

Articles and their downloadable C++ examples live under `content/posts`. The site’s templates and assets live in `layouts` and `assets`. Blowfish is pinned as a Git submodule and retains its upstream license.

See the [editorial style guide](notes/editorial-style.md) for typography, icons, and color. Run `python scripts/check-editorial-style.py` before publishing.
