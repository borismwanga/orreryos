; Orrery shared styles: panel grammar for every skin (docs/design-system/conventions.md).
[Variables]
@IncludePalette=#@#Palette.inc
@IncludeHost=#@#Host.inc
FontFace=JetBrains Mono
FontSize=9
KeyW=92

[mLua]
Measure=Script
ScriptFile=#@#Scripts\orrery.lua

[sText]
FontFace=#FontFace#
FontSize=#FontSize#
FontColor=#Key#
AntiAlias=1
ClipString=1
SolidColor=0,0,0,1

[sHeader]
FontColor=#Header#
Y=0R

[sRule]

Shape=Rectangle 0,0,#W#,1 | Fill Color #Header# | StrokeWidth 0
Y=5R
H=1

[sAfterRule]
Y=7R

[sKey]
X=0
Y=0R
FontColor=#Key#

[sVal]
X=#KeyW#
Y=0r
FontColor=#Bright#

[sQual]
X=0R
Y=0r
FontColor=#Muted#

[sCap]
FontColor=#Muted#
