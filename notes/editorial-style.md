# Deep Spark editorial style

## Emphasis

- Use headings for structure. Use **bold** for a term on first definition, a short lead-in, or a decision the reader needs to spot. Keep body text and link lists at their normal weight.
- Use *italics* for a short qualifier or a change in meaning. Write examples, captions, and full paragraphs in upright type.
- Use inline code for identifiers, flags, and literal resource states. Use code blocks for runnable examples. Keep syntax highlighting separate from the diagram palette.

## Icons and symbols

- Use words for headings, states, and outcomes. Keep decorative emoji out of the article and interface copy.
- Use the site’s monochrome icons for controls. Give icon-only buttons an accessible name. Mark an icon as decorative when adjacent text already names its action.
- Use arrows for direction, order, and transitions. Use mathematical symbols where they mean something. A status mark such as × can reinforce a graph state when nearby text names that state.
- Use an ordered list for steps and ordinary numerals for table rows.

## Color and surfaces

- Keep prose on the neutral text and surface tokens. Save copper for primary actions, links, focus, and the active reading position.
- Use the muted semantic palette in `assets/css/schemes/deepspark.css` for diagram categories and status. Pair every meaningful color with a label, shape, or position. Use a light tint for a panel or band and reserve the stronger color for the small mark or label carrying the meaning.
- Use green for a successful or favorable outcome, amber for caution, and red for an error or constraint. Use blue and violet to distinguish technical categories, such as a dependency and compute work. Keep each diagram’s mapping stable across its states.
- Keep prose and browsing lists on the reading background. Use `section-surface--chapter` for a title area that introduces separate content, such as the article index, the About page, or an article. A single-purpose page such as Contact can use one surface throughout.
- Use `section-surface--example` for a continuous walkthrough, case study, or explorer. Use the quieter `section-surface--reference` for material readers may consult independently, such as resources or talks. Let the previous and next links continue the closing background at the width of the prose. Use copper on the forward link to show the reading direction.
- Pair each modifier with `section-surface` for a solid edge-to-edge background. Wrap major topics in `section.article-band`. Wrap each third-level heading and its content in `section.article-subsection`. Leave blank lines around the section tags so Markdown renders normally. Subsections use the chapter tone and a slightly lifted variation. Deeper headings use type and spacing. The global header, home hero, and footer carry the strongest shifts.
- Preserve the original artwork and animation. Apply the interface palette to the surrounding layout and controls.

## Responsive layout

- Keep prose on the shared reading measure and let diagrams and code use the article column. Put horizontal scrolling on the individual table, code block, or diagram when it needs extra room.
- Use `section-surface` for a full-width color change. For an immersive section that needs a full-width layout as well, use the shared `--site-bleed-width` so it fits the visible width on browsers with classic scrollbars.
- Check new layouts in portrait and landscape, plus 16:9 and ultrawide. Keep the important controls visible at short heights and check what changes when the user resizes or rotates while interacting.

The editorial check runs during the site build workflow. It catches decorative emoji, circled numerals, and stacked bold and italic in authored copy. The choice of emphasis and color still needs a visual review in context.
