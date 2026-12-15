// Orrery OS login (SDDM, Qt 6): a mono clock and one panel in the Orrery grammar, over the orrery wallpaper.
// Colours come from theme.conf (generated per palette). The accent marks only what is live: the clock, the caret,
// the focused field. Test without installing: sddm-greeter-qt6 --test-mode --theme <this folder>
import QtQuick
import QtQuick.Controls

Rectangle {
    id: root
    width: 1920; height: 1080
    color: config.ground
    readonly property string mono: config.font || "monospace"
    readonly property int u: Math.max(1, Math.round(height / 1080 * 13))      // body size

    Image {
        anchors.fill: parent
        source: config.background
        fillMode: Image.PreserveAspectCrop
        asynchronous: true
    }

    // clock: top centre, the one large element
    Column {
        anchors.horizontalCenter: parent.horizontalCenter
        y: parent.height * 0.12
        spacing: root.u * 0.4
        Text { id: clock; anchors.horizontalCenter: parent.horizontalCenter; color: config.accent
               font.family: root.mono; font.pixelSize: root.u * 6; text: Qt.formatTime(new Date(), "HH:mm") }
        Text { id: date; anchors.horizontalCenter: parent.horizontalCenter; color: config.key
               font.family: root.mono; font.pixelSize: root.u; font.letterSpacing: 2
               text: Qt.formatDate(new Date(), "dddd d MMMM yyyy").toUpperCase() }
        Timer { interval: 1000; running: true; repeat: true
                onTriggered: { clock.text = Qt.formatTime(new Date(), "HH:mm"); date.text = Qt.formatDate(new Date(), "dddd d MMMM yyyy").toUpperCase() } }
    }

    // the panel: bottom left, like the desktop's corner panels
    Column {
        id: panel
        x: root.u * 3; anchors.bottom: parent.bottom; anchors.bottomMargin: root.u * 9   // above the wallpaper's footer
        width: root.u * 26
        spacing: root.u * 0.8

        Text { color: config.header; font.family: root.mono; font.pixelSize: root.u
               text: "// LOGIN." + config.host + (sddm.hostName ? " — " + sddm.hostName.toUpperCase() : "") }
        Rectangle { width: root.u * 6; height: 1; color: config.line }

        Text { color: config.muted; font.family: root.mono; font.pixelSize: root.u * 0.85; text: "USER" }
        TextField {
            id: user; width: parent.width
            text: userModel.lastUser
            font.family: root.mono; font.pixelSize: root.u
            color: config.bright; selectionColor: config.accent; placeholderText: "user"
            background: Rectangle { color: "transparent"; border.width: 0
                Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 1
                            color: user.activeFocus ? config.accent : config.line } }
            KeyNavigation.tab: pass
            onAccepted: pass.forceActiveFocus()
        }
        Text { color: config.muted; font.family: root.mono; font.pixelSize: root.u * 0.85; text: "PASSWORD" }
        TextField {
            id: pass; width: parent.width
            echoMode: TextInput.Password; passwordCharacter: "•"
            font.family: root.mono; font.pixelSize: root.u
            color: config.bright; selectionColor: config.accent
            background: Rectangle { color: "transparent"; border.width: 0
                Rectangle { anchors.bottom: parent.bottom; width: parent.width; height: 1
                            color: pass.activeFocus ? config.accent : config.line } }
            focus: true
            KeyNavigation.tab: user
            onAccepted: login()
        }
        Rectangle { width: root.u * 6; height: 1; color: config.line }
        Text { id: status; color: config.muted; font.family: root.mono; font.pixelSize: root.u * 0.85
               text: "SESSION — " + (sessionModel.data(sessionModel.index(session.currentIndex, 0), Qt.DisplayRole) || "DEFAULT").toUpperCase()
               property bool failed: false }
    }

    // session: cycles on click (keyboard users keep the last one)
    Item {
        id: session
        property int currentIndex: sessionModel.lastIndex >= 0 ? sessionModel.lastIndex : 0
        MouseArea { parent: status; anchors.fill: parent
                    onClicked: session.currentIndex = (session.currentIndex + 1) % sessionModel.rowCount() }
    }

    // power: bottom right, text buttons
    Row {
        anchors.right: parent.right; anchors.bottom: parent.bottom
        anchors.rightMargin: root.u * 3; anchors.bottomMargin: root.u * 9
        spacing: root.u * 2
        Repeater {
            model: [["SUSPEND", sddm.canSuspend, function() { sddm.suspend() }],
                    ["REBOOT", sddm.canReboot, function() { sddm.reboot() }],
                    ["SHUT DOWN", sddm.canPowerOff, function() { sddm.powerOff() }]]
            Text {
                visible: modelData[1]
                color: area.containsMouse ? config.bright : config.muted
                font.family: root.mono; font.pixelSize: root.u * 0.85; text: modelData[0]
                MouseArea { id: area; anchors.fill: parent; hoverEnabled: true; onClicked: modelData[2]() }
            }
        }
    }

    function login() {
        status.failed = false
        status.text = "CHECKING…"
        sddm.login(user.text, pass.text, session.currentIndex)
    }
    Connections {
        target: sddm
        function onLoginFailed() {
            pass.text = ""; pass.forceActiveFocus()
            status.color = config.danger
            status.text = "FAULT — WRONG PASSWORD"
        }
    }
    Component.onCompleted: pass.forceActiveFocus()
}
