(() => {
  const origin = "https://godbolt.org";
  const compiler = "g141";
  const options = "-std=c++17 -O2";

  async function request(url, data) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) throw new Error(`Compiler Explorer returned HTTP ${response.status}.`);
    return response.json();
  }

  for (const example of document.querySelectorAll(".source-example")) {
    const sourceLink = example.querySelector(".source-standalone");
    if (!sourceLink) continue;

    const run = example.querySelector(".source-run");
    const open = example.querySelector(".source-open");
    const status = example.querySelector(".source-status");
    const output = example.querySelector(".source-output");
    run.hidden = false;
    open.hidden = false;

    async function readSource() {
      const response = await fetch(sourceLink.href);
      if (!response.ok) throw new Error("The downloadable source could not be loaded.");
      return response.text();
    }

    async function runAction(button, message, action) {
      button.disabled = true;
      status.textContent = message;
      try {
        await action();
      } catch (error) {
        status.textContent = `${error.message} You can download the standalone C++ and run it locally.`;
      } finally {
        button.disabled = false;
      }
    }

    run.addEventListener("click", () => {
      output.hidden = true;
      runAction(run, "Compiling with Compiler Explorer…", async () => {
        const source = await readSource();
        const result = await request(`${origin}/api/compiler/${compiler}/compile`, {
          source,
          options: {
            userArguments: options,
            executeParameters: { args: [], stdin: "" },
            compilerOptions: { executorRequest: true },
            filters: { execute: true },
          },
        });

        const execution = result.execResult ?? result;
        const lines = [
          ...(execution.buildResult?.stderr ?? []),
          ...(execution.stdout ?? []),
          ...(execution.stderr ?? []),
        ];
        output.textContent = lines.map((line) => line.text).join("\n");
        output.hidden = lines.length === 0;
        if (execution.timedOut) status.textContent = "The example timed out.";
        else if (execution.didExecute === false) status.textContent = "Compilation failed.";
        else status.textContent = `Exit code: ${execution.code ?? "unavailable"}`;
      });
    });

    open.addEventListener("click", () => {
      runAction(open, "Preparing the Compiler Explorer link…", async () => {
        const source = await readSource();
        const result = await request(`${origin}/api/shortener`, {
          sessions: [{
            id: 1,
            language: "c++",
            source,
            compilers: [],
            executors: [{ compiler: { id: compiler, options }, arguments: "", stdin: "" }],
          }],
        });

        const destination = new URL(result.url, origin);
        if (destination.origin !== origin || !result.url) throw new Error("Compiler Explorer returned an unexpected link.");
        const link = document.createElement("a");
        link.href = destination.href;
        link.textContent = "Continue to Compiler Explorer";
        status.replaceChildren(link);
        link.focus();
      });
    });
  }
})();
