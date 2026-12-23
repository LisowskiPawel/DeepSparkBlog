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

Build the production site with `hugo --minify --panicOnWarning`, then run `python scripts/check-site-build.py public` to verify local links and anchors. GitHub Pages serves the build from `main` via the deployment workflow. The live hostname is configured in Hugo, in `static/CNAME`, and in the GitHub Pages settings.

The deployment workflow also checks the generated site in Chromium, Firefox, and WebKit at phone, landscape, tablet, laptop, 16:9 desktop, and ultrawide viewport sizes. To run the same check locally, install the Playwright version pinned in the workflow, run `python -m playwright install chromium firefox webkit`, then run `python scripts/check-responsive.py public`.

## Source

Articles and their downloadable C++ examples live under `content/posts`. The site’s templates and assets live in `layouts` and `assets`. Blowfish is pinned as a Git submodule and retains its upstream license.

## Write an article

```sh
hugo new content --kind posts posts/my-article
hugo server --buildDrafts
```

Edit `content/posts/my-article/index.md` and give it a description. Put images and downloadable examples in the same folder. An optional image named `cover.webp`, `cover.png`, or `cover.jpg` becomes the article’s card artwork. Use one cover per bundle. Use the `include-code` shortcode to display and link to a source file in the bundle.

Use the existing Frame Graph shortcodes when they fit the article’s explanation. For example, `{{< interactive-aliasing >}}` inserts the memory reuse demo. Each copy has its own controls and state. For a permanent link to a demo, set a unique `id` in the shortcode, such as `id="memory-reuse"`.

Leave `series` out for a standalone article. For a series, use `series: ["Series Name"]` and a unique positive `weight` in reading order. An optional `seriesLinkTitle` supplies a shorter title for navigation. Add `content/series/series-name/_index.md` to give the series its title and description. Hugo builds its landing page, archive group, and adjacent-article links from the article metadata. Set `featured: true` on articles to feature them on the homepage. When no articles are selected, the homepage uses the series named by `featuredSeries` in the site configuration, then falls back to recent articles.

See the [editorial style guide](notes/editorial-style.md) for chapter and subsection markup, typography, and colors. Run `python scripts/check-editorial-style.py` before publishing. Set `draft: false` when the article is ready for the production build.
