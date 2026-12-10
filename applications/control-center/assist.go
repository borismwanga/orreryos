package main

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

// systemPrompt is the fallback when Config/assistant.md is missing (see context.go).
const systemPrompt = "You are NOMAD ASSIST, a concise offline assistant running locally on a portable computing device. " +
	"Answer briefly and plainly. If you are not sure, say so instead of guessing."

type chatMsg struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// Assistant runs llama-server on loopback only and chats with it. Nothing is written to disk:
// server output is discarded and the conversation lives in memory.
type Assistant struct {
	root     string
	m        *Manifest
	platform string

	mu      sync.Mutex
	cmd     *exec.Cmd
	done    chan struct{}
	port    int
	engine  *Engine
	history []chatMsg
	cancel  context.CancelFunc
}

// loopback client: never uses a system proxy.
var localHTTP = &http.Client{Transport: &http.Transport{Proxy: nil}}

func NewAssistant(root string, m *Manifest, platform string) *Assistant {
	return &Assistant{root: root, m: m, platform: platform}
}

func (a *Assistant) Engines() (cpu, gpu *Engine) {
	for i := range a.m.Engines {
		e := &a.m.Engines[i]
		// macOS/Linux have only the "package" archive; Start unpacks it and runs llama-server from it
		if e.Platform != a.platform || (e.Role != "server" && e.Role != "package") {
			continue
		}
		if e.Accel == "vulkan" {
			gpu = e
		} else {
			cpu = e
		}
	}
	return
}

// unpackedServer unpacks a verified llama.cpp archive (macOS/Linux) and finds llama-server inside it.
func unpackedServer(archive, sha string) (string, error) {
	dir, err := Unpack(archive, sha)
	if err != nil {
		return "", err
	}
	var found string
	filepath.WalkDir(dir, func(p string, d fs.DirEntry, err error) error {
		if err == nil && found == "" && d.Type().IsRegular() && d.Name() == "llama-server" {
			found = p
		}
		return nil
	})
	if found == "" {
		return "", fmt.Errorf("llama-server not found in %s", filepath.Base(archive))
	}
	return found, nil
}

func (a *Assistant) Model() *Model {
	if len(a.m.Models) == 0 {
		return nil
	}
	return &a.m.Models[0]
}

func (a *Assistant) Running() (bool, *Engine, int) {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.cmd != nil, a.engine, a.port
}

// Start verifies the engine binary, launches it on a free loopback port and waits until the model is loaded.
func (a *Assistant) Start(useGPU bool) error {
	a.mu.Lock()
	if a.cmd != nil {
		a.mu.Unlock()
		return nil
	}
	cpu, gpu := a.Engines()
	e := cpu
	if useGPU && gpu != nil {
		e = gpu
	}
	md := a.Model()
	if e == nil {
		a.mu.Unlock()
		return fmt.Errorf("no AI engine for %s in the Control Center yet; use Scripts/ai.sh in a terminal", a.platform)
	}
	if md == nil {
		a.mu.Unlock()
		return errors.New("no model in apps.json")
	}
	exe, err := ResolveTarget(a.root, e.Path)
	if err == nil && e.Role == "package" {
		exe, err = unpackedServer(exe, e.SHA256)
	} else if err == nil {
		err = VerifyHash(exe, e.SHA256)
	}
	if err != nil {
		a.mu.Unlock()
		return err
	}
	modelPath, err := ResolveTarget(a.root, md.Path) // model is checked at install; hashing 1.7 GB per start is too slow
	if err != nil {
		a.mu.Unlock()
		return err
	}
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		a.mu.Unlock()
		return err
	}
	port := l.Addr().(*net.TCPAddr).Port
	l.Close()

	// 8192 context: the identity prompt takes ~900 tokens, leaving room for the conversation
	args := []string{"-m", modelPath, "--host", "127.0.0.1", "--port", strconv.Itoa(port), "-c", "8192", "--no-webui", "--reasoning", "off"}
	if e.Accel == "vulkan" || e.Accel == "metal" {
		args = append(args, "-ngl", "99")
	}
	cmd := exec.Command(exe, args...)
	cmd.Dir = filepath.Dir(exe)
	hideWindow(cmd)
	if err := cmd.Start(); err != nil {
		a.mu.Unlock()
		return err
	}
	done := make(chan struct{})
	go func() { cmd.Wait(); close(done) }()
	a.cmd, a.done, a.port, a.engine, a.history = cmd, done, port, e, nil
	a.mu.Unlock()

	deadline := time.Now().Add(3 * time.Minute) // first load from a slow stick can take a while
	for time.Now().Before(deadline) {
		select {
		case <-done:
			a.Stop()
			return errors.New("engine exited while loading (not enough RAM, or no GPU for the Vulkan build)")
		case <-time.After(700 * time.Millisecond):
		}
		if r, err := localHTTP.Get(fmt.Sprintf("http://127.0.0.1:%d/health", port)); err == nil {
			r.Body.Close()
			if r.StatusCode == http.StatusOK {
				return nil
			}
		}
	}
	a.Stop()
	return errors.New("engine did not become ready within 3 minutes")
}

func (a *Assistant) Stop() {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cancel != nil {
		a.cancel()
	}
	if a.cmd != nil && a.cmd.Process != nil {
		a.cmd.Process.Kill()
	}
	a.cmd, a.port, a.engine, a.history = nil, 0, nil, nil
}

// Cancel stops the reply being generated, keeping the engine loaded.
func (a *Assistant) Cancel() {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.cancel != nil {
		a.cancel()
	}
}

// Chat streams a reply; onText receives the full reply-so-far (think blocks removed).
func (a *Assistant) Chat(prompt string, onText func(string)) error {
	a.mu.Lock()
	if a.cmd == nil {
		a.mu.Unlock()
		return errors.New("engine not running")
	}
	port := a.port
	msgs := append([]chatMsg{{"system", assistantPrompt(a.root, a.platform, a.m)}}, a.history...) // fresh context every turn
	msgs = append(msgs, chatMsg{"user", prompt})
	ctx, cancel := context.WithCancel(context.Background())
	a.cancel = cancel
	a.mu.Unlock()
	defer cancel()

	body, _ := json.Marshal(map[string]any{
		"messages": msgs, "stream": true, "temperature": 0.7, "top_p": 0.8,
		"chat_template_kwargs": map[string]any{"enable_thinking": false},
	})
	req, _ := http.NewRequestWithContext(ctx, "POST", fmt.Sprintf("http://127.0.0.1:%d/v1/chat/completions", port), bytes.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	resp, err := localHTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("engine returned %s", resp.Status)
	}

	var acc strings.Builder
	sc := bufio.NewScanner(resp.Body)
	sc.Buffer(make([]byte, 64*1024), 1<<20)
	for sc.Scan() {
		data, ok := strings.CutPrefix(sc.Text(), "data: ")
		if !ok {
			continue
		}
		if data == "[DONE]" {
			break
		}
		var chunk struct {
			Choices []struct {
				Delta struct {
					Content string `json:"content"`
				} `json:"delta"`
			} `json:"choices"`
		}
		if json.Unmarshal([]byte(data), &chunk) == nil && len(chunk.Choices) > 0 && chunk.Choices[0].Delta.Content != "" {
			acc.WriteString(chunk.Choices[0].Delta.Content)
			onText(stripThink(acc.String()))
		}
	}
	reply := stripThink(acc.String())
	if err := sc.Err(); err != nil && ctx.Err() == nil {
		return err
	}

	a.mu.Lock()
	a.history = append(a.history, chatMsg{"user", prompt}, chatMsg{"assistant", reply})
	if len(a.history) > 12 { // keep the context small for a tiny model
		a.history = a.history[len(a.history)-12:]
	}
	a.mu.Unlock()
	return nil
}

// stripThink hides Qwen3 <think> blocks, including one still being streamed.
func stripThink(s string) string {
	for {
		i := strings.Index(s, "<think>")
		if i < 0 {
			return strings.TrimSpace(s)
		}
		j := strings.Index(s[i:], "</think>")
		if j < 0 {
			return strings.TrimSpace(s[:i])
		}
		s = s[:i] + s[i+j+len("</think>"):]
	}
}
