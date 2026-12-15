# Motion audit

Reviewed all 14 repositories from the December 13, 2026 recommendation against this static portfolio. The existing Anime.js 5.0.1 engine, native HTML, real photographs, Supabase-backed photography, and project wordmarks remain the foundation.

| Repository | Decision | Reason |
| --- | --- | --- |
| [affectUI](https://github.com/flohoeller/affectui) | Reserve for agent applications | React agent traces and approvals are not part of this site. |
| [Motion](https://github.com/motiondivision/motion) | Apply its layout/transition principles using native CSS | Cross-document dissolve needs no second runtime. |
| [Anime.js](https://github.com/juliangarnier/anime) | Retain and refine | Already vendored, appropriate for editorial entrances. |
| [Remotion Skills](https://github.com/remotion-dev/skills) | Reserve for rendered video | Video workflow is not a navigation dependency. |
| [Lottie Web](https://github.com/airbnb/lottie-web) | Reserve for commissioned animation assets | No Lottie asset or meaningful loading illustration is necessary. |
| [Manim](https://github.com/ManimCommunity/manim) | Not applicable | No mathematical animation requirement. |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) | Reserve for explainers | Rendered video is distinct from interface motion. |
| [Konva](https://github.com/konvajs/konva) | Not applicable | No interactive drawing/editor surface. |
| [Two.js](https://github.com/jonobr1/two.js) | Not applicable | Current SVG logo artwork and semantic DOM already suffice. |
| [gifenc](https://github.com/mattdesl/gifenc) | Not applicable | No GIF export requirement; original photographs stay high-resolution. |
| [Shifty](https://github.com/jeremyckahn/shifty) | Not applicable | Duplicates ordinary tweening covered by Anime.js. |
| [LUME](https://github.com/lume/lume) | Not applicable | 3D rendering would add complexity without a useful portfolio interaction. |
| [TweenJS](https://github.com/CreateJS/TweenJS) | Not applicable | No CreateJS application and overlaps Anime.js. |
| [Ola](https://github.com/franciscop/ola) | Integrate on homepage only | Velocity-preserving interpolation replaces the custom pointer easing loop. |

## Implementation

- Existing Anime.js timeline: shorter opening, gentler opacity, restrained typography and button entrance.
- Ola 1.2.2: self-hosted ESM source from upstream file blob 0251b28368eb95c25e711c30d8d06ef14cb61ed5; MIT license retained alongside it. No CDN, install script, or runtime service required.
- Native same-origin view transitions: a brief document dissolve where supported. Normal browser navigation is the fallback; reduced motion opts out.
- Existing About carousel: pause while outside the viewport or when the tab is hidden, preserve the manual pause setting.
- Project banners: prevent active sequence from repeatedly restarting during incidental hover.
- Contact: modest sequential action reveal, no hidden visual heading added.
- Photography: only animate a loaded viewer image; preserve dialog keyboard behavior, access controls, actual imagery, API, and collection layout.
