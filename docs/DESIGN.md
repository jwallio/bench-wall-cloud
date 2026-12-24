# Design

- Lead with the answer in plain words, then the ranking, then the detail. Explain a score where it is used.
- Class tabs are Single, Ensemble, Station, All. Pages are Overview, Explore, Experiments, Methodology.
- Use the `--wc-*` colors in `site/theme.css` and the Archivo font, so Bench matches the other wall.cloud sites.
  In production the shared site shell supplies the colors; the values in `theme.css` are the fallback.
- Model colors belong to the data. Keep a model's color the same everywhere, in both themes.
- Light and dark both work, at phone width (390 px) and desktop, with no sideways scrolling and readable labels on colored tiles.
