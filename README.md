# PlayGround

<!-- omgithub:readme:start -->
## 🚀 Build, play, and remix with OMGithub

**Created using [OMGithub.com](https://go.ondev.store/).**

[![OMGithub](https://img.shields.io/badge/OMGithub-Open%20project-orange?style=for-the-badge)](https://go.ondev.store/Shoh96/PlayGround)
[![GitHub](https://img.shields.io/badge/GitHub-Source-181717?logo=github&style=for-the-badge)](https://github.com/Shoh96/PlayGround)

- 🎮 [Open the project](https://go.ondev.store/Shoh96/PlayGround).
- ✨ [Remix this project](https://go.ondev.store/Shoh96/PlayGround?remix=1).
- 💻 [Explore the source](https://github.com/Shoh96/PlayGround).
- 🛠️ [Check build runs](https://github.com/Shoh96/PlayGround/actions).
- 🐛 [Report an issue](https://github.com/Shoh96/PlayGround/issues).
- 👤 [Explore the creator's projects](https://go.ondev.store/Shoh96).
- 🌍 [Create with OMGithub](https://go.ondev.store/).
<!-- omgithub:readme:end -->

## Data Edge TMS — Driving School Tycoon

A playable 30-day management game set in Douala. Dispatch lessons, keep the fleet roadworthy, chase mobile-money fees, protect compliance, and hit all four targets before the month closes.

### Run locally

The game is a static site built from plain HTML, CSS and ES modules, so it needs to be served over HTTP (opening `index.html` directly will not load the modules).

```bash
python3 -m http.server 3002
```

Then open <http://localhost:3002>. Progress saves automatically in `localStorage` under `des-tms-tycoon-v3`.

### Controls

- **T** teach · **C** chase fees · **S** service · **M** ads · **K** compliance audit · **N** end day
- On touch screens, use the action cards and the fixed quick bar.
- All actions cost one action point; ending the day refreshes them.

