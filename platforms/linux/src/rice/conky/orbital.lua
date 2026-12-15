--[[
  Orrery — orbital widget
  Sun at center, earth + mars orbit sun, moon orbits earth.
  Monochrome, hairline; inspired by SYS.__HOST__ — ORRERY-IDX radar.
]]

package.cpath = "/usr/lib/conky/lib?.so;" .. package.cpath
require 'cairo'
require 'cairo_xlib'

local W, H = 380, 380
local CX, CY = W / 2, H / 2

local R_EARTH   = 80
local R_MARS    = 130
local R_MOON    = 16
local SUN_R     = 7
local EARTH_R   = 3.6
local MARS_R    = 3.0
local MOON_R    = 2

local PERIOD_EARTH = 240
local PERIOD_MARS  = 452
local PERIOD_MOON  = 14

local function stroke_circle(cr, x, y, r, w, rgba)
  cairo_set_source_rgba(cr, rgba[1], rgba[2], rgba[3], rgba[4])
  cairo_set_line_width(cr, w)
  cairo_arc(cr, x, y, r, 0, 2 * math.pi)
  cairo_stroke(cr)
end

local function fill_circle(cr, x, y, r, rgba)
  cairo_set_source_rgba(cr, rgba[1], rgba[2], rgba[3], rgba[4])
  cairo_arc(cr, x, y, r, 0, 2 * math.pi)
  cairo_fill(cr)
end

local function dashed_circle(cr, x, y, r, rgba, dash)
  cairo_set_source_rgba(cr, rgba[1], rgba[2], rgba[3], rgba[4])
  cairo_set_line_width(cr, 0.6)
  local dashes = dash or {2.0, 4.0}
  cairo_set_dash(cr, dashes, 2, 0)
  cairo_arc(cr, x, y, r, 0, 2 * math.pi)
  cairo_stroke(cr)
  cairo_set_dash(cr, {}, 0, 0)
end

local function label(cr, x, y, text, rgba, size)
  cairo_select_font_face(cr, "JetBrains Mono", CAIRO_FONT_SLANT_NORMAL, CAIRO_FONT_WEIGHT_NORMAL)
  cairo_set_font_size(cr, size)
  cairo_set_source_rgba(cr, rgba[1], rgba[2], rgba[3], rgba[4])
  cairo_move_to(cr, x, y)
  cairo_show_text(cr, text)
end

local function tick_marks(cr, x, y, r, n, rgba)
  cairo_set_source_rgba(cr, rgba[1], rgba[2], rgba[3], rgba[4])
  cairo_set_line_width(cr, 0.5)
  for i = 0, n - 1 do
    local a = (i / n) * 2 * math.pi
    local x1, y1 = x + math.cos(a) * (r - 3), y + math.sin(a) * (r - 3)
    local x2, y2 = x + math.cos(a) * (r + 3), y + math.sin(a) * (r + 3)
    cairo_move_to(cr, x1, y1)
    cairo_line_to(cr, x2, y2)
    cairo_stroke(cr)
  end
end

function conky_orbital()
  if conky_window == nil then return end
  local cs = cairo_xlib_surface_create(
    conky_window.display,
    conky_window.drawable,
    conky_window.visual,
    conky_window.width,
    conky_window.height
  )
  local cr = cairo_create(cs)

  local t = tonumber(conky_parse('${time %s}')) or os.time()
  local te = (t % PERIOD_EARTH) / PERIOD_EARTH * 2 * math.pi
  local tma = (t % PERIOD_MARS) / PERIOD_MARS * 2 * math.pi
  local tm = (t % PERIOD_MOON)  / PERIOD_MOON  * 2 * math.pi

  local faint   = {{{orbit|rgb01}}, {{orbitAlpha.faint}}}
  local dim     = {{{orbit|rgb01}}, {{orbitAlpha.dim}}}
  local mid     = {{{orbit|rgb01}}, {{orbitAlpha.mid}}}
  local hi      = {{{orbit|rgb01}}, {{orbitAlpha.hi}}}
  local signal  = {{{accent|rgb01}}, {{orbitAlpha.hi}}}  -- "you are here": Earth carries the accent colour
  local label_c = {{{orbitLabel|rgb01}}, 1.0}
  local label_b = {{{orbitLabelBright|rgb01}}, 1.0}

  -- outer frame ring (very faint)
  stroke_circle(cr, CX, CY, R_MARS + 25, 0.5, faint)
  tick_marks(cr, CX, CY, R_MARS + 25, 24, dim)

  -- orbit rings
  dashed_circle(cr, CX, CY, R_EARTH, dim)
  dashed_circle(cr, CX, CY, R_MARS, dim, {1.5, 5.0})

  -- sun
  fill_circle(cr, CX, CY, SUN_R, hi)
  stroke_circle(cr, CX, CY, SUN_R + 4, 0.5, mid)
  stroke_circle(cr, CX, CY, SUN_R + 9, 0.3, dim)

  -- earth + moon system
  local ex = CX + math.cos(te) * R_EARTH
  local ey = CY + math.sin(te) * R_EARTH
  fill_circle(cr, ex, ey, EARTH_R, signal)
  stroke_circle(cr, ex, ey, R_MOON, 0.4, dim)
  local mx = ex + math.cos(tm) * R_MOON
  local my = ey + math.sin(tm) * R_MOON
  fill_circle(cr, mx, my, MOON_R, hi)

  -- mars
  local max = CX + math.cos(tma) * R_MARS
  local may = CY + math.sin(tma) * R_MARS
  fill_circle(cr, max, may, MARS_R, hi)
  stroke_circle(cr, max, may, MARS_R + 3, 0.4, dim)

  -- header + caption
  label(cr, 10, 16, "// ORBIT.__HOST__ — ORRERY", label_c, 9)
  label(cr, 10, H - 10, "SUN · EARTH · MOON · MARS", label_c, 8)

  -- body labels (offset from each body)
  label(cr, CX + SUN_R + 6, CY + 3, "SUN", label_b, 7)
  label(cr, ex + 6, ey - 5, "EARTH", label_b, 7)
  label(cr, max + 6, may - 5, "MARS", label_b, 7)

  cairo_destroy(cr)
  cairo_surface_destroy(cs)
end
