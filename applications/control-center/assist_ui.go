package main

import (
	"fmt"
	"strings"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/container"
	"fyne.io/fyne/v2/widget"
)

// assistPanel is the chat in the centre column; side gets the model/engine readout.
func assistPanel(w fyne.Window, as *Assistant, side *fyne.Container, ev *events) fyne.CanvasObject {
	md := as.Model()
	cpu, gpu := as.Engines()

	transcript := container.NewVBox()
	scroll := container.NewVScroll(transcript)
	input := widget.NewEntry()
	input.SetPlaceHolder("ask nomad…   enter to send")

	state := label("", colMuted, 12, false)
	engineName := label("", colBright, 12, false)
	portText := label("—", colBright, 12, false)
	useGPU := widget.NewCheck("use gpu (vulkan)", nil)
	useGPU.SetChecked(gpu != nil)
	if gpu == nil {
		useGPU.Disable()
	}
	busy := false

	setState := func(s string) {
		running, e, port := as.Running()
		state.Text = s
		engineName.Text = "—"
		portText.Text = "—"
		if running && e != nil {
			engineName.Text = "llama.cpp · " + e.Accel
			portText.Text = fmt.Sprintf("127.0.0.1:%d", port)
		}
		state.Refresh()
		engineName.Refresh()
		portText.Refresh()
	}

	say := func(who, text string, bright bool) *widget.Label {
		l := widget.NewLabelWithStyle(text, fyne.TextAlignLeading, fyne.TextStyle{Monospace: true, Bold: bright})
		l.Wrapping = fyne.TextWrapWord
		transcript.Add(container.NewVBox(label(who, colMuted, 11, false), l))
		scroll.ScrollToBottom()
		return l
	}

	var startBtn, stopBtn *widget.Button
	start := func(then func()) {
		if running, _, _ := as.Running(); running {
			if then != nil {
				then()
			}
			return
		}
		startBtn.Disable()
		setState("loading model…")
		ev.add("assist · loading model")
		go func() {
			err := as.Start(useGPU.Checked)
			fyne.Do(func() {
				startBtn.Enable()
				if err != nil {
					setState("offline")
					ev.add("assist fail")
					say("// FAULT", strings.ToLower(err.Error()), false)
					return
				}
				setState("ready")
				_, e, _ := as.Running()
				ev.add("assist ready · " + e.Accel)
				if then != nil {
					then()
				}
			})
		}()
	}

	send := func() {
		q := strings.TrimSpace(input.Text)
		if q == "" || busy {
			return
		}
		input.SetText("")
		say("// YOU", q, true)
		start(func() {
			busy = true
			setState("generating…")
			reply := say("// NOMAD", "…", false)
			go func() {
				err := as.Chat(q, func(t string) { fyne.Do(func() { reply.SetText(t); scroll.ScrollToBottom() }) })
				fyne.Do(func() {
					busy = false
					if err != nil {
						reply.SetText("[ fault: " + strings.ToLower(err.Error()) + " ]")
						ev.add("assist fail")
					}
					if running, _, _ := as.Running(); running {
						setState("ready")
					}
				})
			}()
		})
	}
	input.OnSubmitted = func(string) { send() }

	startBtn = textButton("[ start ]", func() { start(nil) })
	stopBtn = textButton("[ stop ]", func() {
		as.Stop()
		busy = false
		setState("offline")
		ev.add("assist · engine stopped")
	})
	cancelBtn := textButton("[ cancel ]", func() { as.Cancel() })
	clearBtn := textButton("[ clear ]", func() { transcript.Objects = nil; transcript.Refresh() })

	// right column readout
	modelName, modelSize, license := "none installed", "—", "—"
	if md != nil {
		modelName, modelSize, license = strings.ToLower(md.Name), humanSize(md.Size), md.License
	}
	if cpu == nil && gpu == nil {
		useGPU.Disable()
		startBtn.Disable()
	}
	side.Objects = []fyne.CanvasObject{container.NewVBox(
		sectionHeader("MODEL", "LOCAL", sideWidth),
		kv("MODEL", pad(modelName, 18), colBright),
		kv("SIZE", modelSize, colBright),
		kv("LICENSE", license, colBright),
		container.NewHBox(label(pad("ENGINE", 11), colText, 12, false), engineName),
		container.NewHBox(label(pad("ENDPOINT", 11), colText, 12, false), portText),
		kv("NETWORK", "loopback only", colCool),
		container.NewHBox(label(pad("STATE", 11), colText, 12, false), state),
		rule(sideWidth),
		useGPU,
		container.NewHBox(startBtn, stopBtn),
	)}
	side.Refresh()
	running, _, _ := as.Running()
	if running {
		setState("ready")
	} else {
		setState("offline")
	}

	head := container.NewVBox(sectionHeader("ASSIST", "OFFLINE MODEL", mainWidth),
		label("runs on this computer only · nothing is sent anywhere · answers can be wrong", colMuted, 11, false))
	foot := container.NewVBox(rule(mainWidth),
		container.NewBorder(nil, nil, nil, container.NewHBox(textButton("[ send ]", send), cancelBtn, clearBtn), input))
	return container.NewBorder(head, foot, nil, nil, scroll)
}
