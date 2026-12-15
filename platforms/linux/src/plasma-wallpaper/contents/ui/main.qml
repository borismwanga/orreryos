// Orrery OS — moving orrery wallpaper for Plasma 6 (palette {{palette|upper}}). GENERATED from design-system tokens.
// The ORBIT panel's drawing (conky/orbital.lua) at full size, like the Windows Backdrop: Mercury → Jupiter at their
// real heliocentric mean longitudes and the Moon around Earth, starting from today's real positions and running as a
// time-lapse, 1 year = 4 min. The caption shows the simulated date, so it never passes for live data.
// Earth carries the accent (D13: "you are here"). Installed by setup.sh --wallpaper moving.
import QtQuick
import org.kde.plasma.plasmoid

WallpaperItem {
    id: root

    readonly property color faint: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.faint}})
    readonly property color dim: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.dim}})
    readonly property color mid: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.mid}})
    readonly property color hi: Qt.rgba({{orbit|rgb01}}, {{orbitAlpha.hi}})
    readonly property color signal: "{{accent}}"
    readonly property color labelC: "{{orbitLabel}}"
    readonly property color labelB: "{{orbitLabelBright}}"

    // the system fills 92 % of the screen's short side (as the Windows Backdrop); rings are shares of R
    readonly property real R: Math.min(width, height) * 0.46
    readonly property real u: Math.max(1, R / 500)          // 1 at 1080p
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
    function at(p) {          // position of planet p on screen
        const L = norm(p[1] + 360 / p[2] * days) * Math.PI / 180
        return Qt.point(cx + Math.cos(L) * R * p[3], cy - Math.sin(L) * R * p[3])
    }

    Rectangle { anchors.fill: parent; color: "{{bg}}" }

    // 10 fps is smooth at these speeds (Mercury moves ~1 px per frame on a 1080p screen); paused when hidden
    Timer {
        interval: 100; repeat: true; running: root.visible
        onTriggered: root.days = (root.t0 - root.j2000) / 86400000 + (Date.now() - root.t0) / 1000 * root.daysPerSecond
    }

    // still parts: frame ring with ticks, dashed orbits, the Sun's rings
    Canvas {
        anchors.fill: parent
        onWidthChanged: requestPaint()
        onHeightChanged: requestPaint()
        onPaint: {
            const c = getContext("2d"), R = root.R, u = root.u, x = root.cx, y = root.cy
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

    // caption, bottom left (as the image wallpapers)
    Column {
        x: 40 * root.u; anchors.bottom: parent.bottom; anchors.bottomMargin: 40 * root.u
        spacing: 4 * root.u
        Text {
            text: "// ORRERY OS {{version}} — ORBIT"; color: "{{header}}"
            font.family: "JetBrains Mono"; font.pixelSize: Math.round(12 * root.u)
        }
        Text {
            text: new Date(root.j2000 + root.days * 86400000).toISOString().slice(0, 10) + " · TIME-LAPSE · 1 YEAR = 4 MIN"
            color: "{{muted}}"
            font.family: "JetBrains Mono"; font.pixelSize: Math.round(12 * root.u)
        }
    }
}
