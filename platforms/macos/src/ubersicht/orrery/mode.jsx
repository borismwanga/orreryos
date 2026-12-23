// Orrery // MODE — light mode follows macOS (V1.1, D19). Draws nothing: every 3 s it runs orrery-mode.sh --check,
// which swaps the panels and the wallpaper when macOS' appearance changed (installed only with setup.sh --mode auto).
export const command = `/bin/bash "$HOME/.config/orrery/orrery-mode.sh" --check`;
export const refreshFrequency = 3000;
export const className = `display: none;`;
export const render = () => null;
