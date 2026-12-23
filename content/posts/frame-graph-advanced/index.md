---
title: "Frame Graph: Beyond MVP"
date: 2026-02-10T12:00:00
lastmod: 2026-02-23
draft: false
authors: ["Paweł Lisowski"]
description: "Async compute and split barriers: how the frame graph compiler squeezes more performance from the same DAG."
tags: ["rendering", "frame-graph", "gpu", "architecture"]
categories: ["analysis"]
series: ["Frame Graph"]
weight: 3
seriesLinkTitle: "Beyond MVP"
coverArt: {template: "frame-graph-advanced", label: "Beyond MVP", color: "#F59E0B"}
summary: "How the frame graph compiler schedules async compute across GPU queues and splits barrier transitions to hide cache-flush latency."
listImage: "images/thumbnails/frame-graph-advanced.svg"
showTableOfContents: true
keywords: ["async compute", "split barriers", "GPU queue", "fence minimization", "render graph optimization", "Vulkan", "D3D12"]
---

[Part I]({{< relref "posts/frame-graph-theory" >}}) covered the core (sorting, culling, barriers, aliasing) and [Part II]({{< relref "posts/frame-graph-build-it" >}}) built it in C++. The same DAG enables the compiler to go further. It can schedule independent work across GPU queues and split barrier transitions to hide cache-flush latency.

<section class="article-band">

## Async Compute

Barriers optimize work on a single GPU queue. But modern GPUs expose at least two: a **graphics queue** and a **compute queue**. If two passes have **no dependency path between them** in the DAG, the compiler can schedule them on different queues simultaneously.

<section class="article-subsection">

### Finding parallelism

The compiler needs to answer one question for every pair of passes: **can these run at the same time?** Two passes can overlap only if neither depends on the other, directly or indirectly. A pass that writes the GBuffer can't overlap with lighting (which reads it), but it can overlap a pass that has no dependency path to or from it.

The algorithm is called **reachability analysis**: for each pass, the compiler figures out every other pass it can eventually reach by following edges forward through the DAG. If pass A can reach pass B (or B can reach A), they're dependent. If neither can reach the other, they're **independent** and safe to run on separate queues.

{{< interactive-async id="async-widget" >}}

</section>

<section class="article-subsection">

### Minimizing fences

Cross-queue work needs **GPU fences**: one queue signals, the other waits. Queue waits can offset the overlap they enable. The cost depends on the workload and hardware. Dependency analysis can remove redundant synchronization:

Suppose graphics runs A, C, then D, and C and D both read B’s output from the compute queue. Graphics waits for B before C. D follows C on the same queue, so it can use B’s output without a second queue wait.

</section>

<section class="article-subsection">

### What makes overlap good or bad

Solving fences is the easy part. The compiler handles that. The harder question is whether overlapping two specific passes actually helps:

<div class="fg-grid-stagger ds-grid-2col">
  <div class="article-panel" style="overflow:hidden;">
    <div class="ds-card-header ds-card-header--success">Complementary workloads</div>
    <div style="padding:.8em .9em;font-size:.88em;line-height:1.6;">
      Graphics is <strong>ROP/rasterizer-bound</strong> (shadow rasterization, geometry-dense passes) while compute runs <strong>ALU-heavy</strong> shaders (SSAO, volumetrics). Different hardware units stay busy: real parallelism, measurable frame time reduction.
    </div>
  </div>
  <div class="article-panel" style="overflow:hidden;">
    <div class="ds-card-header ds-card-header--danger">Competing workloads</div>
    <div style="padding:.8em .9em;font-size:.88em;line-height:1.6;">
      Both passes are <strong>bandwidth-bound</strong> or both <strong>ALU-heavy</strong>: they thrash each other's L2 cache and fight for CU time. The frame gets <em>slower</em> than running them sequentially. Common trap: overlapping two fullscreen post-effects.
    </div>
  </div>
</div>

</section>

<section class="article-subsection">

### Should this pass go async?

<div class="decision-flow" role="group" aria-label="Async compute decision diagram">
  <div class="decision-step">
    <div class="article-panel decision-question">Is Compute Shader?</div>
    <div class="decision-reason">No: requires rasterization</div>
  </div>
  <span class="decision-arrow" aria-hidden="true">→</span>
  <div class="decision-step">
    <div class="article-panel decision-question">Zero Resource Contention with Graphics?</div>
    <div class="decision-reason">No: data hazard with graphics</div>
  </div>
  <span class="decision-arrow" aria-hidden="true">→</span>
  <div class="decision-step">
    <div class="article-panel decision-question">Has Complementary Resource Usage?</div>
    <div class="decision-reason">No: competes for the same hardware</div>
  </div>
  <span class="decision-arrow" aria-hidden="true">→</span>
  <div class="decision-step">
    <div class="article-panel decision-question">Has Enough Work Between Fences?</div>
    <div class="decision-reason">No: sync cost exceeds the gain</div>
  </div>
  <span class="decision-arrow" aria-hidden="true">→</span>
  <div class="decision-step">
    <div class="article-panel decision-question decision-result">Async compute</div>
  </div>
</div>
<div class="ds-muted" style="font-size:.82em;margin-top:-.2em;text-align:center">Good candidates: SSAO alongside ROP-bound geometry, volumetrics during shadow rasterization, particle sim during UI.</div>

</section>

</section>

<section class="article-band">

## Split Barriers

With a regular transition barrier, the GPU must finish changing a texture’s state before it can read that texture in the destination pass. A **split barrier** lets the GPU start the transition after the last access in the old state and finish it before the first access in the new state. Work on unrelated resources can run in between. [Direct3D 12 split barriers](https://learn.microsoft.com/windows/win32/direct3d12/using-resource-barriers-to-synchronize-resource-states-in-direct3d-12#split-barriers)

<figure class="split-barrier" aria-labelledby="split-barrier-caption">
  <figcaption id="split-barrier-caption" class="split-barrier-caption">
    <strong>Split transition on one graphics queue</strong>
    <span>Time <span class="split-time-arrow" aria-hidden="true"></span></span>
  </figcaption>
  <div class="article-panel split-timeline">
    <span class="split-lane-label split-queue-label">GPU work</span>
    <div class="split-cell split-source"><strong>Source pass</strong><span>Writes the texture</span></div>
    <div class="split-cell split-pass-c"><strong>Pass C</strong><span>Uses other resources</span></div>
    <div class="split-cell split-pass-d"><strong>Pass D</strong><span>Uses other resources</span></div>
    <div class="split-cell split-destination"><strong>Destination pass</strong><span>Reads the texture</span></div>
    <span class="split-lane-label split-texture-label">Texture</span>
    <div class="split-cell split-before">Render target</div>
    <div class="split-window">
      <strong class="split-begin">BEGIN</strong>
      <div class="split-cell"><strong>Transition pending</strong><span>No texture access</span></div>
      <strong class="split-end">END</strong>
    </div>
    <div class="split-cell split-after">Shader resource</div>
  </div>
</figure>

`BEGIN_ONLY` opens the transition after the source pass. Passes C and D can run while it’s pending because they don’t touch the texture. `END_ONLY` guarantees the transition has completed before the destination reads it. How much work overlaps depends on the GPU and workload. [Direct3D 12 documentation on split barriers](https://learn.microsoft.com/en-us/windows/win32/direct3d12/using-resource-barriers-to-synchronize-resource-states-in-direct3d-12#split-barriers)

<div class="ext-ref"><a href="https://github.com/microsoft/DirectX-Graphics-Samples/tree/master/MiniEngine">D3D12 MiniEngine — Microsoft DirectX Samples</a> — demonstrates split barrier patterns with <code>D3D12_RESOURCE_BARRIER_FLAG_BEGIN_ONLY</code> / <code>END_ONLY</code></div>

<section class="article-subsection">

### How much gap is enough?

<div class="barrier-gap-grid">
  <div class="article-panel" style="padding:.7em .8em;text-align:center;">
    <div style="font-weight:800;font-size:1.3em;color:var(--ds-danger);">0</div>
    <div style="font-size:.8em;font-weight:600;margin:.25em 0;">passes</div>
    <div class="ds-muted" style="font-size:.78em">No gap: degenerates into a regular barrier with extra API cost</div>
  </div>
  <div class="article-panel" style="padding:.7em .8em;text-align:center;">
    <div style="font-weight:800;font-size:1.3em;color:var(--ds-warn);">1</div>
    <div style="font-size:.8em;font-weight:600;margin:.25em 0;">pass</div>
    <div class="ds-muted" style="font-size:.78em">Marginal: might not cover the full flush latency</div>
  </div>
  <div class="article-panel" style="padding:.7em .8em;text-align:center;">
    <div style="font-weight:800;font-size:1.3em;color:var(--ds-success);">2+</div>
    <div style="font-size:.8em;font-weight:600;margin:.25em 0;">passes</div>
    <div class="ds-muted" style="font-size:.78em">More opportunity to overlap the transition</div>
  </div>
  <div class="article-panel" style="padding:.7em .8em;text-align:center;">
    <div style="font-weight:var(--site-emphasis-weight);font-size:1.02em;color:var(--ds-indigo);">Across queues</div>
    <div class="ds-muted" style="font-size:.78em">Can't split across queues: use an async fence instead</div>
  </div>
</div>

</section>

</section>

<section class="article-band section-surface section-surface--example">

## Putting It All Together

You've now seen every piece the compiler works with: topological sorting, pass culling, barrier computation, async compute scheduling, memory aliasing, split barriers. In a simple 5-pass pipeline these feel manageable. In a production renderer? You're looking at **15–25 passes, 30+ resource edges, and dozens of implicit dependencies**, all inferred from `read()` and `write()` calls that no human can hold in their head at once.

<p><strong>This is the trade-off at the heart of every render graph.</strong> Dependencies become <em>implicit</em>: the graph infers ordering from data flow, which means you never declare "pass A must run before pass B." That's powerful: the compiler can reorder, cull, and parallelize freely. But it also means <strong>dependencies are hidden</strong>. Miss a <code>read()</code> call and the graph silently reorders two passes that shouldn't overlap. Add an assert and you'll catch the <em>symptom</em>, but not the missing edge that caused it.</p>

Since the frame graph is a DAG, every dependency is explicitly encoded in the structure. That means you can build tools to **visualize** the entire pipeline: every pass, every resource edge, every implicit ordering decision, something that's impossible when barriers and ordering are scattered across hand-written render code.

In this deferred-rendering example, each edge represents a resource one pass writes and another reads.

{{< interactive-full-pipeline id="pipeline-widget" >}}

<section class="article-subsection">

### What's next

Async compute and split barriers are compiler features: they plug into the same DAG we built in Part II. But how do production engines actually ship all of this at scale? [Part IV: Production Engines](../frame-graph-production/) examines UE5's RDG and Frostbite's FrameGraph side by side, covering parallel command recording, legacy migration, and the engineering trade-offs that only matter in larger graphs.

</section>

</section>
