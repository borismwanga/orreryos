# Orrery stills

The orrery on each palette's ground: Sun, Mercury, Venus, Earth (+ Moon), Mars, Jupiter at their **heliocentric
mean longitudes for the build date** (written to `png/DATE`). Earth carries the accent colour.
The upper third stays empty because lock screens draw their own clock there.

```bash
node assets/wallpapers/build.mjs                    # today's positions
node assets/wallpapers/build.mjs --date 2027-03-20  # a chosen day
```

| File | Use |
|---|---|
| `png/orrery-{a,b,c}-3840x2160.png`, `-2560x1440`, `-1920x1080` | landscape screens: Windows lock screen, later macOS |
| `png/orrery-{a,b,c}-1080x1920.png` | portrait screens, later phone wallpapers |

Positions use mean orbital elements (J2000 epoch, circular orbits): accurate to a few degrees, which is what a
1-pixel-thin orbit can show. Rasterised with headless Edge/Chrome through `design-system/build/raster.mjs`.
