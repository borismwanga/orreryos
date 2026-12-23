package main

import (
	_ "embed"
	"image/color"
	"os"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/theme"
)

// OpenMono Nerd (SIL OFL 1.1, see fonts/OFL.txt), subset to the characters orreryOS uses, embedded so every host
// renders the same as orreryOS.
var (
	//go:embed fonts/OpenMonoNerd-Regular.ttf
	fontRegular []byte
	//go:embed fonts/OpenMonoNerd-Bold.ttf
	fontBold []byte

	resRegular = fyne.NewStaticResource("OpenMonoNerd-Regular.ttf", fontRegular)
	resBold    = fyne.NewStaticResource("OpenMonoNerd-Bold.ttf", fontBold)
)

// NOMAD palette comes from the Orrery design tokens (orrery_tokens.go, generated; never edit it by hand).
// ORRERY_PALETTE=a|b|c picks one: a = strict mono (default), b = blue, c = mono + blue signal.
var pal = pickPalette(os.Getenv("ORRERY_PALETTE"))

var (
	colBackground = pal.Bg
	colSurface    = pal.Surface
	colHover      = pal.Hover
	colLine       = pal.Line
	colHeader     = pal.Header // section headers and rules
	colText       = pal.Key    // keys and body
	colBright     = pal.Bright // live values, clock
	colMuted      = pal.Muted  // column heads, captions
	colDisabled   = pal.Disabled
	colAccent     = pal.Accent // selection marker and focus
	colCool       = pal.Ok     // safe states: offline, loopback only
	colDanger     = pal.Danger
)

func pickPalette(id string) orreryPalette {
	if p, ok := orreryPalettes[id]; ok {
		return p
	}
	return orreryPalettes[orreryDefaultPalette]
}

type nomadTheme struct{}

var _ fyne.Theme = (*nomadTheme)(nil)

func (nomadTheme) Color(n fyne.ThemeColorName, _ fyne.ThemeVariant) color.Color {
	switch n {
	case theme.ColorNameBackground:
		return colBackground
	case theme.ColorNameButton, theme.ColorNameInputBackground, theme.ColorNameMenuBackground, theme.ColorNameOverlayBackground:
		return colSurface
	case theme.ColorNameHover, theme.ColorNamePressed:
		return colHover
	case theme.ColorNameSeparator:
		return colBackground // orreryOS lists have no row dividers
	case theme.ColorNameInputBorder:
		return colLine
	case theme.ColorNameForeground:
		return colText
	case theme.ColorNamePlaceHolder:
		return colMuted
	case theme.ColorNameDisabled, theme.ColorNameDisabledButton:
		return colDisabled
	case theme.ColorNamePrimary:
		return colBright
	case theme.ColorNameFocus:
		return colAccent
	case theme.ColorNameSelection:
		return pal.Highlight
	case theme.ColorNameForegroundOnPrimary:
		return pal.AccentInk
	case theme.ColorNameError:
		return colDanger
	case theme.ColorNameScrollBar:
		return colLine
	}
	return theme.DefaultTheme().Color(n, theme.VariantDark)
}

// All text is OpenMono Nerd, like orreryOS.
func (nomadTheme) Font(s fyne.TextStyle) fyne.Resource {
	if s.Bold {
		return resBold
	}
	return resRegular
}

func (nomadTheme) Icon(n fyne.ThemeIconName) fyne.Resource { return theme.DefaultTheme().Icon(n) }

func (nomadTheme) Size(n fyne.ThemeSizeName) float32 {
	switch n {
	case theme.SizeNameInputRadius, theme.SizeNameSelectionRadius, theme.SizeNameScrollBarRadius:
		return 0
	case theme.SizeNameScrollBar:
		return 3
	case theme.SizeNameScrollBarSmall:
		return 2
	case theme.SizeNameText:
		return 12
	}
	return theme.DefaultTheme().Size(n)
}
