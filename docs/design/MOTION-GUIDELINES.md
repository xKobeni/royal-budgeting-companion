# Motion and animated assets

Use motion to explain changes, not delay money entry. Reanimated + Gesture Handler for native interactions; SVG and locally bundled Lottie assets for custom illustrations. Expo Haptics optional for meaningful feedback. Do not add overlapping animation libraries without need.

| Motion | Trigger / suggested duration |
|---|---|
| Press feedback | Press/release; 90–150 ms |
| Tab selection | Active change; 120–200 ms, subtle |
| Sheet/dialog | Native or library transition; roughly 200–350 ms |
| Balance update | After successful ledger commit; 180–350 ms |
| Budget progress/chart | New committed data/filter; 250–500 ms |
| Income wallet / coin drop | Successful income; brief 400–800 ms |
| Receipt/check | Successful expense; 350–650 ms |
| Piggy bank | Contribution; 400–800 ms |
| Goal completion | One-time short celebration, dismissible |
| Onboarding | Wallet, receipt, savings illustration; user can skip |
| Empty states | Gentle limited illustration, no perpetual distracting animation |

Proposed timings, not hard acceptance measurements. Provide reduced-motion alternatives using system settings and local override. Do not disable accessibility font scaling. Avoid continuous animation on all list rows, expensive layout animations and unnecessary looping. Animate only after data commits, not before confirmation. Never block navigation on decorative motion. Keep Lottie JSON and associated assets local; document source, license, recoloring and usage in asset manifest during 04C. No remote assets, unauthorized school logo redraw or paid icons required. 04A requires one working animation only; full asset library is 04C.
