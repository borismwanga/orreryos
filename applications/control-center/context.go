package main

import (
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

// assistantPrompt fills Config/assistant.md with live context so every conversation knows
// what NOMAD is, where it is running and what is available. Edit the .md, not this code.
func assistantPrompt(root, platform string, m *Manifest) string {
	tpl, err := os.ReadFile(filepath.Join(root, "Config", "assistant.md"))
	if err != nil {
		return systemPrompt // fallback if the template is missing
	}
	host, _ := os.Hostname()

	var apps []string
	for _, a := range m.Apps {
		if a.TargetFor(platform) != nil {
			apps = append(apps, a.Name)
		}
	}
	sort.Strings(apps)

	free := "free space unknown"
	if v, err := volumeInfo(root); err == nil && v.Total > 0 {
		free = humanSize(int64(v.Free)) + " free of " + humanSize(int64(v.Total))
	}

	return strings.NewReplacer(
		"{{FRONTEND}}", "the NOMAD Control Center (AI ASSIST screen)",
		"{{HOST}}", host,
		"{{PLATFORM}}", platform,
		"{{DATE}}", time.Now().Format("Monday 2 January 2006, 15:04 MST"),
		"{{ROOT}}", root,
		"{{FREE}}", free,
		"{{VAULT}}", strings.ToLower(VaultStatus(root)),
		"{{APPS}}", strings.Join(apps, ", "),
	).Replace(string(tpl))
}
