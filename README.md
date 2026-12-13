# diagram-kit

Clean box-and-arrow diagrams from a small JSON spec. Layout comes from ELK (layered), text is measured before layout, type is Inter, icons are Lucide. Colours are read from the host page's CSS variables, so light and dark themes both work.

![walkthrough](examples/walkthrough.png)

## Load it

```html
<div id="m"></div>
<script src="https://cdn.jsdelivr.net/gh/akashrstn/diagram-kit@ebdd38fe07f8794dac64951114870a9beb78cf91/dk.min.js"></script>
<script>
  DK.render(document.getElementById("m"), SPEC);          // one picture
  // DK.frames(document.getElementById("m"), SPEC, FRAMES); // step-by-step walkthrough
</script>
```

Pin to a commit (as above) so the code you load never changes under you. The script loads ELK, the icons and the font from jsDelivr by itself. To use other copies, set `window.DK_CDN = { elk, icon: name => url, font }` first.

Theme variables it reads: `--text-primary`, `--text-secondary`, `--text-muted`, `--text-accent`, `--text-danger`, `--border` and `--surface-1`. You can override the accent and the warning colour with `--dk-accent` and `--dk-warn`.

## Spec

```json
{ "title": "Review loop", "direction": "RIGHT",
  "groups": [{ "id": "g", "label": "Inputs" }],
  "nodes": [{ "id": "a", "title": "Learn it", "sub": "first session", "icon": "book-open",
              "group": "g", "focus": true, "tone": "warn" }],
  "edges": [{ "from": "a", "to": "b", "label": "1 day", "dashed": true,
              "toSide": "WEST", "back": true, "focus": true, "warn": true }] }
```

- `direction` is `RIGHT` or `DOWN`. If you leave it out, the kit uses `RIGHT` and switches to `DOWN` when the diagram is too wide.
- `icon` takes any [Lucide](https://lucide.dev) icon name.
- `focus` highlights a node or edge in the accent colour.
- `tone: "warn"` and `warn: true` show a problem in red. Keep red for real problems only.
- `toSide` marks a side input (for example "You" asking a question). The node is placed level with its target and joined by one short, straight arrow.
- Loops are found automatically (or you can mark the edge `back: true`). The return edge is drawn as a U-shape under the row.

### Frames (walkthrough)
`DK.frames(el, spec, frames)` takes a list of frames, each `{ title, text, add: [ids], focus?: [ids], final?: true }`.

Each frame shows the parts it adds in the accent colour, with their neighbours as quiet context. A frame marked `final` shows the whole diagram.

![loop](examples/loop.png)

## Design rules it follows

1. **Layout.** No hand-placed coordinates, and everything sits on a 4pt grid.
2. **Type.**
   - Titles are 13/600 with tracking -0.08.
   - Subtitles are 12.
   - Edge labels are 11.
3. **Colour.**
   - There is one accent colour, used for the focus.
   - Red is used only for warnings.
   - Dimmed context stays at full opacity with secondary ink, so all text meets 4.5:1 contrast.
4. **Cards and groups.**
   - Cards have a radius of 12, a hairline border and a soft two-layer shadow.
   - Groups have a radius of 14, a 4% tint and an uppercase tag.
5. **Edges.**
   - Edges are orthogonal with radius 8 corners.
   - Where edges merge or split, the joins are square T-joins.
   - Each target gets one arrowhead.
   - Edge labels are pills that sit on the longest straight run and are kept clear of group borders.

## Files
- `dk.js` is the readable source.
- `dk.min.js` is the minified build (`esbuild dk.js --minify`, with the hex fallbacks removed).
- `examples/` holds the example specs and screenshots.
