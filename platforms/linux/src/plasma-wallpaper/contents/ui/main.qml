// Orrery OS — moving orrery wallpaper for Plasma 6 (palette {{palette|upper}}). GENERATED from design-system tokens.
// Installed by setup.sh --moving, which sets the mode:
//   orrery  the ORBIT panel's drawing (conky/orbital.lua) at full size, like the Windows Backdrop
//   mark    the 3D ARM mark turning slowly over the ground (48 Engine renders, engine/turntable.mjs), 6 frames a second
//   engine  the 3D orrery: the engine's still layer (orbits and the Sun, engine/wallpapers.mjs --moving) with the
//           planets, the Moon and Saturn's ring drawn live through the engine camera's projection (engine.js),
//           like the Windows skin Orrery\Moving3D
// Both start from today's real positions (mean longitudes) and run as a time-lapse, 1 year = 4 min; the caption
// shows the simulated date, so it never passes for live data. Earth carries the accent (D13: "you are here").
// On battery it stands still (the planets stay where they are, nothing is redrawn) and moves again on AC. Moving, it
// costs about 1 % of a core in plasmashell plus a little in KWin on 0xL13 (i7-1165G7, 1080p, 10 fps).
import QtQuick
import org.kde.plasma.plasma5support as P5Support
import QtQuick.Shapes
import org.kde.plasma.plasmoid
import org.kde.kirigami as Kirigami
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

    // mains power, from Plasma's power data (the battery widget's source); no data (a desktop PC) counts as plugged in
    P5Support.DataSource {
        id: power
        engine: "powermanagement"
        connectedSources: ["AC Adapter"]
    }
    readonly property bool onAC: !power.data["AC Adapter"] || power.data["AC Adapter"]["Plugged in"] !== false
    // reduced motion: System Settings → Animation speed set to Instant makes every Kirigami duration 0
    readonly property bool still: Kirigami.Units.longDuration === 0
    property real pausedFor: 0               // simulated days skipped while on battery, so it resumes where it stopped

    // 5 fps is smooth at these speeds (Mercury moves ~2 px per frame on a 1080p screen) and costs half of 10
    // (V1.1 performance pass); still on battery, when hidden or with reduced motion
    Timer {
        interval: 200; repeat: true; running: root.visible && root.onAC && !root.still
        property real last: Date.now()
        onRunningChanged: if (running) root.pausedFor += (Date.now() - last) / 1000 * root.daysPerSecond; else last = Date.now()
        onTriggered: root.days = (root.t0 - root.j2000) / 86400000 + (Date.now() - root.t0) / 1000 * root.daysPerSecond - root.pausedFor
    }

    // ── mark: the logo turning ──────────────────────────────────────────────
    Item {
        anchors.fill: parent
        visible: root.mode === "mark"
        property int frame: 0
        Timer {   // one turn in 48 frames, every 8 s; still on battery or when hidden, like the others
            interval: 160; repeat: true; running: parent.visible && root.visible && root.onAC && !root.still
            onTriggered: parent.frame = (parent.frame + 1) % 48
        }
        Image {
            // a square of 55 % of the short side, centred like the still mark wallpaper
            readonly property real side: Math.min(root.width, root.height) * 0.55
            width: side; height: side
            x: (root.width - side) / 2
            y: root.height * (root.height > root.width ? 0.6 : 0.56) - side / 2
            sourceSize: Qt.size(side, side)   // decoded at display size, one frame at a time
            cache: false
            smooth: true
            source: parent.visible ? "../images/turn/frame-" + (parent.frame < 10 ? "0" : "") + parent.frame + ".png" : ""
        }
    }

    // ── 2D ──────────────────────────────────────────────────────────────────
    Item {
        anchors.fill: parent
        visible: root.mode === "orrery"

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
            font.family: "OpenMono Nerd"; font.pixelSize: Math.round(10 * root.u)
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
                    font.family: "OpenMono Nerd"; font.pixelSize: Math.round(10 * root.u)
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

        // the live layer: recomputed each tick, drawn by the scene graph (moving a few items is cheap, unlike
        // repainting a full-screen Canvas)
        readonly property var live: visible && d ? compute(root.days) : null
        readonly property var names: ["MERCURY", "VENUS", "EARTH", "MARS", "JUPITER", "SATURN"]

        function compute(days) {
            const D = d, P = D.proj, K = k, OX = ox, OY = oy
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
            const pt = a => Qt.point(a[0], a[1])
            // a closed outline: the run behind the body's centre, and the run in front of it
            function split(pts, wc) {
                const n = pts.length
                let start = -1
                for (let i = 0; i < n; i++) if (pts[i][2] <= wc && pts[(i + 1) % n][2] > wc) { start = (i + 1) % n; break }
                if (start < 0) return [pts.map(pt), []]
                const back = [], front = []
                for (let j = 0; j < n; j++) {
                    const q = pts[(start + j) % n]
                    if (q[2] > wc && front.length === 0) back.push(q); else front.push(q)
                }
                front.unshift(back[back.length - 1]); front.push(back[0])
                return [back.map(pt), front.map(pt)]
            }
            const out = { bodies: {}, ringBack: [[], []], ringFront: [[], []], moonRing: [], moon: null }
            const order = []
            for (const p of D.planets) {
                const a = root.norm(p[1] + 360 / p[2] * days) * Math.PI / 180
                const x = Math.cos(a) * p[3], y = Math.sin(a) * p[3], s = px(x, y, 0)
                const b = { x: s[0], y: s[1], w: s[2], r: radius(x, y, 0, p[4]) }
                out.bodies[p[0]] = b
                order.push(p[0])
                if (p[0] === "SATURN") {
                    D.saturnRing.forEach((ring, i) => {
                        const parts = split(ring.map(o => px(x + o[0], y + o[1], o[2])), s[2])
                        out.ringBack[i] = parts[0]; out.ringFront[i] = parts[1]
                    })
                }
                if (p[0] === "EARTH") {
                    for (let i = 0; i <= 48; i++) {
                        const t = i / 48 * 2 * Math.PI
                        out.moonRing.push(pt(px(x + Math.cos(t) * D.moon[0], y + Math.sin(t) * D.moon[0], 0)))
                    }
                    const m = root.norm(218.32 + 13.176396 * days) * Math.PI / 180
                    const mx = x + Math.cos(m) * D.moon[0], my = y + Math.sin(m) * D.moon[0], ms = px(mx, my, 0)
                    out.moon = { x: ms[0], y: ms[1], r: Math.max(radius(mx, my, 0, D.moon[1]), 1.5) }
                }
            }
            // far first: z by depth
            order.sort((a, b) => out.bodies[b].w - out.bodies[a].w).forEach((n, i) => out.bodies[n].z = 2 + i * 2)
            return out
        }

        component Outline: Shape {
            property var points: []
            property color colour: root.bright
            property real weight: 1
            anchors.fill: parent
            preferredRendererType: Shape.CurveRenderer
            ShapePath {
                strokeColor: colour; strokeWidth: weight; fillColor: "transparent"
                capStyle: ShapePath.RoundCap; joinStyle: ShapePath.RoundJoin
                PathPolyline { path: points }
            }
        }

        Repeater {
            model: engine.names
            Item {
                required property string modelData
                readonly property var b: engine.live ? engine.live.bodies[modelData] : null
                readonly property bool earth: modelData === "EARTH"
                anchors.fill: parent
                visible: b !== null
                z: b ? b.z : 0
                Rectangle {   // the body: an outline filled with the ground, so the orbit behind it is hidden
                    x: b ? b.x - b.r : 0; y: b ? b.y - b.r : 0; width: b ? 2 * b.r : 0; height: width; radius: width / 2
                    color: root.ground; antialiasing: true
                    border.color: earth ? root.signal : root.bright
                    border.width: engine.d ? (earth ? engine.d.lineSignal : engine.d.line) * engine.k : 1
                }
                Text {        // label beside the body, clear of its outline (as engine/style.mjs; Text is placed by its top)
                    readonly property real u: engine.d ? engine.d.label / 12 * engine.k : 1
                    x: b ? b.x + b.r * 0.75 + 8 * u : 0
                    y: b ? b.y - b.r * 0.75 - 6 * u - font.pixelSize * 0.95 : 0
                    text: modelData; color: earth ? root.signal : root.labelC
                    font.family: "OpenMono Nerd"; font.pixelSize: Math.round(12 * u)
                }
            }
        }

        // Saturn's ring: the half behind the planet under it, the half in front over it
        Repeater {
            model: 2
            Outline {
                required property int index
                z: engine.live ? engine.live.bodies.SATURN.z - 0.5 : 0
                points: engine.live ? engine.live.ringBack[index] : []
                weight: engine.d ? engine.d.line * engine.k : 1
            }
        }
        Repeater {
            model: 2
            Outline {
                required property int index
                z: engine.live ? engine.live.bodies.SATURN.z + 0.5 : 0
                points: engine.live ? engine.live.ringFront[index] : []
                weight: engine.d ? engine.d.line * engine.k : 1
            }
        }

        // the Moon and its orbit around Earth (accent)
        Outline {
            z: engine.live ? engine.live.bodies.EARTH.z + 0.5 : 0
            points: engine.live ? engine.live.moonRing : []
            colour: root.signal
            weight: engine.d ? engine.d.line * engine.k : 1
        }
        Rectangle {
            readonly property var m: engine.live ? engine.live.moon : null
            z: engine.live ? engine.live.bodies.EARTH.z + 0.6 : 0
            visible: m !== null
            x: m ? m.x - m.r : 0; y: m ? m.y - m.r : 0; width: m ? 2 * m.r : 0; height: width; radius: width / 2
            color: root.ground; antialiasing: true
            border.color: root.signal; border.width: engine.d ? engine.d.line * engine.k : 1
        }
    }

    // caption, bottom right: CHRONO has the bottom left, and the ORBIT panel is left out with a moving wallpaper
    Column {
        visible: root.mode !== "mark"     // the logo is not data: no time-lapse caption
        anchors.right: parent.right; anchors.rightMargin: 40 * root.u
        anchors.bottom: parent.bottom; anchors.bottomMargin: 40 * root.u
        spacing: 4 * root.u
        Text {
            anchors.right: parent.right
            text: "// ORRERY OS {{version}} — " + (root.mode === "engine" ? "ENGINE" : "ORBIT"); color: "{{header}}"
            font.family: "OpenMono Nerd"; font.pixelSize: Math.round(12 * root.u)
        }
        Text {
            anchors.right: parent.right
            text: new Date(root.j2000 + root.days * 86400000).toISOString().slice(0, 10)
                  + (root.still ? " · TIME-LAPSE PAUSED · REDUCED MOTION"
                     : root.onAC ? " · TIME-LAPSE · 1 YEAR = 4 MIN" : " · TIME-LAPSE PAUSED ON BATTERY")
            color: "{{muted}}"
            font.family: "OpenMono Nerd"; font.pixelSize: Math.round(12 * root.u)
        }
    }
}
