// Orrery OS — moving orrery wallpaper for Plasma 6 (palette {{palette|upper}}). GENERATED from design-system tokens.
// Installed by setup.sh --moving, which sets the mode:
//   orrery  the ORBIT panel's drawing (conky/orbital.lua) at full size, like the Windows Backdrop
//   engine  the 3D orrery: the engine's still layer (orbits and the Sun, engine/wallpapers.mjs --moving) with the
//           planets, the Moon and Saturn's ring drawn live through the engine camera's projection (engine.js),
//           like the Windows skin Orrery\Moving3D
// Both start from today's real positions (mean longitudes) and run as a time-lapse, 1 year = 4 min; the caption
// shows the simulated date, so it never passes for live data. Earth carries the accent (D13: "you are here").
import QtQuick
import org.kde.plasma.plasmoid
import "engine.js" as Engine

WallpaperItem {
    id: root

    readonly property string mode: "__MODE__"
    readonly property color ground: "{{bg}}"
    readonly property color faint: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.faint}})
    readonly property color dim: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.dim}})
    readonly property color mid: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.mid}})
    readonly property color hi: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.hi}})
    readonly property color bright: "{{bright}}"
    readonly property color signal: "{{accent}}"
    readonly property color labelC: "{{orbitLabel}}"
    readonly property color labelB: "{{orbitLabelBright}}"

    // 2D: the system fills 92 % of the screen's short side (as the Windows Backdrop); rings are shares of R
    readonly property real orbitR: Math.min(width, height) * 0.46
    readonly property real u: Math.max(1, orbitR / 500)          // 1 at 1080p
    readonly property real cx: width / 2
    readonly property real cy: height / 2

    // name, mean longitude at J2000 (deg), period (days), ring, dot radius (at u = 1)
    readonly property var planets: [
        ["MERCURY", 252.25,   87.969, 0.20, 2.4],
        ["VENUS",   181.98,  224.701, 0.31, 3.2],
        ["EARTH",   100.46,  365.256, 0.44, 4.0],
        ["MARS",    355.43,  686.98,  0.60, 3.2],
        ["JUPITER",  34.40, 4332.59,  0.84, 5.6]
    ]
    readonly property real j2000: 946728000000            // 2000-01-01 12:00 UTC, ms
    readonly property real daysPerSecond: 365.256 / 240
    readonly property real t0: Date.now()
    property real days: (t0 - j2000) / 86400000

    function norm(d) { return (d % 360 + 360) % 360 }
    function at(p) {          // 2D position of planet p on screen
        const L = norm(p[1] + 360 / p[2] * days) * Math.PI / 180
        return Qt.point(cx + Math.cos(L) * orbitR * p[3], cy - Math.sin(L) * orbitR * p[3])
    }

    Rectangle { anchors.fill: parent; color: root.ground }

    // 10 fps is smooth at these speeds (Mercury moves ~1 px per frame on a 1080p screen); paused when hidden
    Timer {
        interval: 100; repeat: true; running: root.visible
        onTriggered: root.days = (root.t0 - root.j2000) / 86400000 + (Date.now() - root.t0) / 1000 * root.daysPerSecond
    }

    // ── 2D ──────────────────────────────────────────────────────────────────
    Item {
        anchors.fill: parent
        visible: root.mode !== "engine"

        // still parts: frame ring with ticks, dashed orbits, the Sun's rings
        Canvas {
            anchors.fill: parent
            onWidthChanged: requestPaint()
            onHeightChanged: requestPaint()
            onPaint: {
                const c = getContext("2d"), R = root.orbitR, u = root.u, x = root.cx, y = root.cy
                c.reset()
                function ring(r, w, col) { c.beginPath(); c.lineWidth = w; c.strokeStyle = col; c.arc(x, y, r, 0, 2 * Math.PI); c.stroke() }
                const outer = R * 1.12
                ring(outer, 0.6 * u, root.faint)
                c.strokeStyle = root.dim; c.lineWidth = 0.6 * u
                for (let i = 0; i < 72; i++) {
                    const a = i / 72 * 2 * Math.PI, l = (i % 6 == 0 ? 12 : 6) * u
                    c.beginPath()
                    c.moveTo(x + Math.cos(a) * (outer - l), y + Math.sin(a) * (outer - l))
                    c.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer)
                    c.stroke()
                }
                // dashed orbits, 2 on / 6 off (Canvas has no line dashes: short arcs)
                c.strokeStyle = root.dim; c.lineWidth = 0.8 * u
                for (const p of root.planets) {
                    const r = R * p[3], n = Math.round(2 * Math.PI * r / (8 * u)), on = 2 * u / r
                    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; c.beginPath(); c.arc(x, y, r, a, a + on); c.stroke() }
                }
                c.beginPath(); c.fillStyle = root.hi; c.arc(x, y, 7 * u, 0, 2 * Math.PI); c.fill()
                ring(13 * u, 0.6 * u, root.mid)
            }
        }

        Text {
            x: root.cx + 17 * root.u; y: root.cy - height / 2
            text: "SUN"; color: root.labelB
            font.family: "JetBrains Mono"; font.pixelSize: Math.round(10 * root.u)
        }

        Repeater {
            model: root.planets
            Item {
                required property var modelData
                readonly property bool earth: modelData[0] === "EARTH"
                readonly property point pos: root.at(modelData)
                readonly property real s: modelData[4] * root.u
                Rectangle {
                    x: pos.x - s; y: pos.y - s; width: 2 * s; height: width; radius: s
                    color: earth ? root.signal : root.hi
                }
                Text {
                    x: pos.x + s + 5 * root.u; y: pos.y - s - 4 * root.u - height
                    text: modelData[0]; color: earth ? root.signal : root.labelC
                    font.family: "JetBrains Mono"; font.pixelSize: Math.round(10 * root.u)
                }
                // the Moon around Earth
                Rectangle {
                    visible: earth
                    readonly property real r: 16 * root.u
                    x: pos.x - r; y: pos.y - r; width: 2 * r; height: width; radius: r
                    color: "transparent"; border.color: root.dim; border.width: Math.max(1, 0.5 * root.u)
                }
                Rectangle {
                    visible: earth
                    readonly property real m: root.norm(218.32 + 13.176396 * root.days) * Math.PI / 180
                    readonly property real d: 2 * root.u
                    x: pos.x + Math.cos(m) * 16 * root.u - d; y: pos.y - Math.sin(m) * 16 * root.u - d
                    width: 2 * d; height: width; radius: d; color: root.hi
                }
            }
        }
    }

    // ── 3D (engine) ─────────────────────────────────────────────────────────
    Item {
        id: engine
        anchors.fill: parent
        visible: root.mode === "engine"
        // the still layer for this screen's shape, filling it like the image wallpapers (scale up, centred)
        readonly property bool portrait: height > width
        readonly property var d: portrait ? Engine.portrait : Engine.landscape
        readonly property real k: d ? Math.max(width / d.W, height / d.H) : 1
        readonly property real ox: d ? (width - d.W * k) / 2 : 0
        readonly property real oy: d ? (height - d.H * k) / 2 : 0

        Image {
            x: engine.ox; y: engine.oy
            width: engine.d ? engine.d.W * engine.k : 0; height: engine.d ? engine.d.H * engine.k : 0
            source: engine.visible ? (engine.portrait ? "../images/still-portrait.png" : "../images/still-landscape.png") : ""
            smooth: true; asynchronous: true
        }

        Canvas {
            id: live
            anchors.fill: parent
            Connections { target: root; function onDaysChanged() { if (engine.visible) live.requestPaint() } }
            onPaint: {
                const c = getContext("2d"), D = engine.d
                c.reset()
                if (!D) return
                const P = D.proj, K = engine.k, OX = engine.ox, OY = engine.oy, U = D.label / 12 * K
                // world → screen through the engine camera (row-major 4 × 4), then placement and fill
                function px(x, y, z) {
                    const w = P[12] * x + P[13] * y + P[14] * z + P[15]
                    const nx = (P[0] * x + P[1] * y + P[2] * z + P[3]) / w, ny = (P[4] * x + P[5] * y + P[6] * z + P[7]) / w
                    return [OX + (D.tx + D.scale * (nx + 1) / 2 * D.renderW) * K, OY + (D.ty + D.scale * (1 - ny) / 2 * D.renderH) * K, w]
                }
                function radius(x, y, z, r) {
                    const a = px(x, y, z), b = px(x + D.right[0] * r, y + D.right[1] * r, z + D.right[2] * r)
                    return Math.hypot(b[0] - a[0], b[1] - a[1])
                }
                function disc(x, y, r, col, w) {
                    c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI)
                    c.fillStyle = root.ground; c.fill()
                    c.strokeStyle = col; c.lineWidth = w * K; c.stroke()
                }
                function line(pts, col, w) {
                    if (pts.length < 2) return
                    c.beginPath(); c.moveTo(pts[0][0], pts[0][1])
                    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1])
                    c.strokeStyle = col; c.lineWidth = w * K; c.stroke()
                }
                // a closed outline: the run behind the body's centre, and the run in front of it
                function split(pts, wc) {
                    const n = pts.length
                    let start = -1
                    for (let i = 0; i < n; i++) if (pts[i][2] <= wc && pts[(i + 1) % n][2] > wc) { start = (i + 1) % n; break }
                    if (start < 0) return [pts, []]
                    const back = [], front = []
                    for (let k = 0; k < n; k++) {
                        const p = pts[(start + k) % n]
                        if (p[2] > wc && front.length === 0) back.push(p); else front.push(p)
                    }
                    front.unshift(back[back.length - 1]); front.push(back[0])
                    return [back, front]
                }

                const days = root.days, bodies = []
                for (const p of D.planets) {
                    const a = root.norm(p[1] + 360 / p[2] * days) * Math.PI / 180
                    const x = Math.cos(a) * p[3], y = Math.sin(a) * p[3], s = px(x, y, 0)
                    bodies.push({ name: p[0], x: x, y: y, sx: s[0], sy: s[1], w: s[2], r: radius(x, y, 0, p[4]) })
                }
                bodies.sort((a, b) => b.w - a.w)            // far first
                c.font = Math.round(D.label * K) + "px 'JetBrains Mono'"
                for (const b of bodies) {
                    const earth = b.name === "EARTH"
                    if (b.name === "SATURN") {
                        const parts = D.saturnRing.map(ring => split(ring.map(o => px(b.x + o[0], b.y + o[1], o[2])), b.w))
                        for (const pr of parts) line(pr[0], root.bright, D.line)
                        disc(b.sx, b.sy, b.r, root.bright, D.line)
                        for (const pr of parts) line(pr[1], root.bright, D.line)
                    } else {
                        disc(b.sx, b.sy, b.r, earth ? root.signal : root.bright, earth ? D.lineSignal : D.line)
                    }
                    if (earth) {
                        const ring = []
                        for (let i = 0; i <= 48; i++) {
                            const t = i / 48 * 2 * Math.PI
                            ring.push(px(b.x + Math.cos(t) * D.moon[0], b.y + Math.sin(t) * D.moon[0], 0))
                        }
                        line(ring, root.signal, D.line)
                        const m = root.norm(218.32 + 13.176396 * days) * Math.PI / 180
                        const mx = b.x + Math.cos(m) * D.moon[0], my = b.y + Math.sin(m) * D.moon[0], ms = px(mx, my, 0)
                        disc(ms[0], ms[1], Math.max(radius(mx, my, 0, D.moon[1]), 1.5), root.signal, D.line)
                    }
                    // label beside the body, clear of its outline (as engine/style.mjs)
                    c.fillStyle = earth ? root.signal : root.labelC
                    c.fillText(b.name, b.sx + b.r * 0.75 + 8 * U, b.sy - b.r * 0.75 - 6 * U)
                }
            }
        }
    }

    // caption, bottom left (as the image wallpapers)
    Column {
        x: 40 * root.u; anchors.bottom: parent.bottom; anchors.bottomMargin: 40 * root.u
        spacing: 4 * root.u
        Text {
            text: "// ORRERY OS {{version}} — " + (root.mode === "engine" ? "ENGINE" : "ORBIT"); color: "{{header}}"
            font.family: "JetBrains Mono"; font.pixelSize: Math.round(12 * root.u)
        }
        Text {
            text: new Date(root.j2000 + root.days * 86400000).toISOString().slice(0, 10) + " · TIME-LAPSE · 1 YEAR = 4 MIN"
            color: "{{muted}}"
            font.family: "JetBrains Mono"; font.pixelSize: Math.round(12 * root.u)
        }
    }
}
