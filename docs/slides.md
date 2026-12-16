# Slide deck

`slides/index.html` is a self-contained, static HTML deck on automating SDLC stages with agents and how
this repository implements it: an example story, both agent paths (GitHub Copilot cloud agent and
GitHub Agentic Workflows) with their pros and cons, and the engineer approval gate. Known gaps and setup
items are in [repository-setup.md](repository-setup.md). It needs no build step and has no external dependencies, so it works offline. The diagrams
are inline SVG.

* **Navigate:** `←` / `→` (or Space, Page Up/Down), the on-screen buttons, or swipe. `Home` / `End`,
  `O` for the slide overview, `F` for fullscreen. `#<n>` in the URL opens slide *n*.
* **Interactive:** click the six requirement steps, the diagram boxes and the comparison tabs; play the
  lifecycle and gate flows; tick the engineer checklist.
* **Any screen size:** slides are laid out on a fixed 1600×900 stage that scales to fit the window or
  fullscreen, so the layout is the same on every display.
* **Screenshots:** the two approach slides show real GitHub pages from this repository (`slides/img/`,
  captured logged out; the issue bodies are abbreviated). Click one to enlarge it; `Esc` closes it.
* **Present locally:** open `slides/index.html` in a browser, or run `python3 -m http.server -d slides 8000`.

## Publish with GitHub Pages

`.github/workflows/pages.yml` deploys the `slides/` folder when it changes on `main`, or on demand.

1. Merge the deck and the workflow into `main`.
2. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**. With the GitHub
   CLI: `gh api -X POST repos/<owner>/<repo>/pages -f build_type=workflow`.
3. Run the workflow, either from **Actions → Slides (GitHub Pages) → Run workflow** or with
   `gh workflow run pages.yml`. A later push that changes `slides/**` also triggers it.
4. The URL is shown on the run and under **Settings → Pages**. For this repository it is
   `https://yortch.github.io/equity-research-demo/`.

The `github-pages` environment, created on the first deployment, allows only `main` by default. The deploy
job needs `pages: write` and `id-token: write`; every other job stays read-only. Pages sites are public
for public repositories.
