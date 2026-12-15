--[[
  Orrery — ORBIT panel (conky + cairo).
  Mercury → Jupiter at their real heliocentric mean longitudes, the Moon around Earth (same elements as
  web/packages/ui/src/ephemeris.ts and the Windows ORBIT skin). Starting from today's real positions, it runs as a
  time-lapse, 1 year = 4 min; the caption shows the simulated date, so it never passes for live data.
  Earth carries the accent (D13: "you are here").
]]

package.cpath = "/usr/lib/conky/lib?.so;" .. package.cpath
require 'cairo'
require 'cairo_xlib'

local W, H = 380, 380
local CX, CY = W / 2, H / 2 + 4
local R = 150                      -- frame radius; rings are shares of it (as in the shared ephemeris)

-- name, mean longitude at J2000 (deg), period (days), ring, dot radius (px)
local PLANETS = {
  { "MERCURY", 252.25,   87.969, 0.20, 1.8 },
  { "VENUS",   181.98,  224.701, 0.31, 2.4 },
  { "EARTH",   100.46,  365.256, 0.44, 3.0 },
  { "MARS",    355.43,  686.98,  0.60, 2.4 },
  { "JUPITER",  34.40, 4332.59,  0.84, 4.2 },
}
local J2000 = 946728000            -- 2000-01-01 12:00 UTC
local DAYS_PER_SECOND = 365.256 / 240
local t0 = nil                     -- wall clock when the panel started

local function rgba(cr, c) cairo_set_source_rgba(cr, c[1], c[2], c[3], c[4]) end

local function circle(cr, x, y, r, w, c, dash)
  rgba(cr, c)
  cairo_set_line_width(cr, w)
  if dash then cairo_set_dash(cr, dash, #dash, 0) end
  cairo_arc(cr, x, y, r, 0, 2 * math.pi)
  cairo_stroke(cr)
  if dash then cairo_set_dash(cr, {}, 0, 0) end
end

local function dot(cr, x, y, r, c)
  rgba(cr, c)
  cairo_arc(cr, x, y, r, 0, 2 * math.pi)
  cairo_fill(cr)
end

local function label(cr, x, y, text, c, size)
  -- grey antialiasing: sub-pixel (coloured) antialiasing fringes text on a transparent window
  local fo = cairo_font_options_create()
  cairo_font_options_set_antialias(fo, CAIRO_ANTIALIAS_GRAY)
  cairo_set_font_options(cr, fo)
  cairo_font_options_destroy(fo)
  cairo_select_font_face(cr, "JetBrains Mono", CAIRO_FONT_SLANT_NORMAL, CAIRO_FONT_WEIGHT_NORMAL)
  cairo_set_font_size(cr, size)
  rgba(cr, c)
  cairo_move_to(cr, x, y)
  cairo_show_text(cr, text)
end

local function ticks(cr, r, n, c)
  rgba(cr, c)
  cairo_set_line_width(cr, 0.5)
  for i = 0, n - 1 do
    local a, l = i / n * 2 * math.pi, (i % 6 == 0) and 6 or 3
    cairo_move_to(cr, CX + math.cos(a) * (r - l), CY + math.sin(a) * (r - l))
    cairo_line_to(cr, CX + math.cos(a) * r, CY + math.sin(a) * r)
    cairo_stroke(cr)
  end
end

local function norm(d) return (d % 360 + 360) % 360 end

function conky_orbital()
  if conky_window == nil then return end
  local cs = cairo_xlib_surface_create(conky_window.display, conky_window.drawable, conky_window.visual,
    conky_window.width, conky_window.height)
  local cr = cairo_create(cs)

  t0 = t0 or os.time()
  -- smooth motion: conky counts its redraws (update_interval 0.2 s), finer than the clock's whole seconds
  local elapsed = (tonumber(conky_parse('${updates}')) or 0) * 0.2
  local days = (t0 - J2000) / 86400 + elapsed * DAYS_PER_SECOND

  local faint   = {{{orbit|rgb01}}, {{orbitAlpha.faint}}}
  local dim     = {{{orbit|rgb01}}, {{orbitAlpha.dim}}}
  local mid     = {{{orbit|rgb01}}, {{orbitAlpha.mid}}}
  local hi      = {{{orbit|rgb01}}, {{orbitAlpha.hi}}}
  local signal  = {{{accent|rgb01}}, 1.0}
  local label_c = {{{orbitLabel|rgb01}}, 1.0}
  local label_b = {{{orbitLabelBright|rgb01}}, 1.0}

  circle(cr, CX, CY, R + 12, 0.5, faint)
  ticks(cr, R + 12, 72, dim)
  for _, p in ipairs(PLANETS) do circle(cr, CX, CY, R * p[4], 0.6, dim, {1.5, 4.0}) end

  dot(cr, CX, CY, 5, hi)
  circle(cr, CX, CY, 9, 0.5, mid)
  label(cr, CX + 12, CY + 3, "SUN", label_b, 7)

  for _, p in ipairs(PLANETS) do
    local L = math.rad(norm(p[2] + 360 / p[3] * days))
    local x, y = CX + math.cos(L) * R * p[4], CY - math.sin(L) * R * p[4]
    local earth = p[1] == "EARTH"
    dot(cr, x, y, p[5], earth and signal or hi)
    label(cr, x + p[5] + 4, y - p[5] - 3, p[1], earth and signal or label_c, 7)
    if earth then
      local m = math.rad(norm(218.32 + 13.176396 * days))
      circle(cr, x, y, 11, 0.4, dim)
      dot(cr, x + math.cos(m) * 11, y - math.sin(m) * 11, 1.4, hi)
    end
  end

  label(cr, 10, 16, "// ORBIT.__HOST__ — ORRERY", label_c, 9)
  label(cr, 10, H - 10, os.date("!%Y-%m-%d", math.floor(J2000 + days * 86400)) .. " · 1 YEAR = 4 MIN", label_c, 8)

  cairo_destroy(cr)
  cairo_surface_destroy(cs)
end
