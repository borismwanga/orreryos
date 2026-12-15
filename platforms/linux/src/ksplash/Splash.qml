// Orrery OS — Plasma's splash after login (palette {{palette|upper}}). GENERATED from design-system tokens.
// Continues the boot splash: the same frames (the ARM mark drawing itself on, then turning) while Plasma loads,
// a session line, and a rule that fills with Plasma's own startup stages (1..6) in the accent. Fades out at the end.
import QtQuick

Rectangle {
    id: root
    color: "{{bg}}"
    property int stage
    readonly property int u: Math.max(1, Math.round(height / 1080 * 12))
    readonly property int drawFrames: 36
    readonly property int turnFrames: 48
    property int frame: 0

    Image {
        id: mark
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.verticalCenter: parent.verticalCenter
        anchors.verticalCenterOffset: -root.u * 2
        width: root.u * 26; height: width
        smooth: true
        source: "images/frame-" + ("00" + root.frame).slice(-3) + ".png"
    }
    Timer {   // 25 fps drawing on, then 12.5 fps turning (as the boot splash)
        interval: 40; running: true; repeat: true
        property int tick: 0
        onTriggered: {
            tick++
            root.frame = tick < root.drawFrames ? tick
                : root.drawFrames + Math.floor((tick - root.drawFrames) / 2) % root.turnFrames
        }
    }

    Column {
        anchors.horizontalCenter: parent.horizontalCenter
        anchors.top: mark.bottom
        anchors.topMargin: root.u
        spacing: root.u * 0.7
        Text {
            anchors.horizontalCenter: parent.horizontalCenter
            color: "{{header}}"; font.family: "JetBrains Mono"; font.pixelSize: root.u; font.letterSpacing: 2
            text: "// SESSION.__HOST__ — " + (root.stage >= 6 ? "READY" : "LOADING")
        }
        Rectangle {   // the rule fills with the startup stages
            anchors.horizontalCenter: parent.horizontalCenter
            width: root.u * 18; height: 1; color: "{{line}}"
            Rectangle {
                height: 1; color: "{{accent}}"
                width: parent.width * Math.min(1, root.stage / 6)
                Behavior on width { NumberAnimation { duration: 400; easing.type: Easing.OutCubic } }
            }
        }
    }

    // Plasma waits for this before showing the desktop
    OpacityAnimator { id: fadeOut; target: root; from: 1; to: 0; duration: 500; easing.type: Easing.InOutQuad }
    onStageChanged: if (stage == 6) fadeOut.start()
}
