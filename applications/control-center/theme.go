package main

import (
	_ "embed"
	"image/color"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/theme"
)

// JetBrains Mono (SIL OFL 1.1, see fonts/OFL.txt), embedded so every host renders the same as orreryOS.
var (
	//go:embed fonts/JetBrainsMono-Regular.ttf
	fontRegular []byte
	//go:embed fonts/JetBrainsMono-Bold.ttf
	fontBold []byte

	resRegular = fyne.NewStaticResource("JetBrainsMono-Regular.ttf", fontRegular)
	resBold    = fyne.NewStaticResource("JetBrainsMono-Bold.ttf", fontBold)
)

// NOMAD palette, matched to orreryOS (sampled from its desktop): flat #0A0A0A ground,
// grey type hierarchy, white for live values, faint khaki/steel accents. Red only for danger.
var (
	colBackground = color.NRGBA{0x0A, 0x0A, 0x0A, 0xFF}
	colSurface    = color.NRGBA{0x12, 0x12, 0x12, 0xFF}
	colHover      = color.NRGBA{0x1D, 0x1D, 0x1D, 0xFF}
	colLine       = color.NRGBA{0x2E, 0x2E, 0x2E, 0xFF}
	colHeader     = color.NRGBA{0x88, 0x88, 0x88, 0xFF} // section headers and rules
	colText       = color.NRGBA{0xAA, 0xAA, 0xAA, 0xFF} // keys and body
	colBright     = color.NRGBA{0xFF, 0xFF, 0xFF, 0xFF} // live values, clock
	colMuted      = color.NRGBA{0x66, 0x66, 0x66, 0xFF} // column heads, captions
	colDisabled   = color.NRGBA{0x3A, 0x3A, 0x3A, 0xFF}
	colAccent     = color.NRGBA{0xAD, 0xAF, 0x8C, 0xFF} // khaki, used sparingly
	colCool       = color.NRGBA{0x97, 0xA1, 0xA2, 0xFF} // steel, used sparingly
	colDanger     = color.NRGBA{0xD0, 0x6A, 0x5E, 0xFF}
)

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
	case theme.ColorNamePrimary, theme.ColorNameFocus:
		return colBright
	case theme.ColorNameSelection:
		return color.NRGBA{0xFF, 0xFF, 0xFF, 0x0C}
	case theme.ColorNameForegroundOnPrimary:
		return colBackground
	case theme.ColorNameError:
		return colDanger
	case theme.ColorNameScrollBar:
		return colLine
	}
	return theme.DefaultTheme().Color(n, theme.VariantDark)
}

// All text is JetBrains Mono, like orreryOS.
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
