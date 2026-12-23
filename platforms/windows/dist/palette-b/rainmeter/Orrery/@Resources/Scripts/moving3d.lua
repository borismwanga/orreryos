-- Orrery // MOVING 3D: the live layer of the moving 3D orrery wallpaper (install.ps1 -Wallpaper engine -Moving).
-- The wallpaper image holds the orbits and the Sun (engine/wallpapers.mjs --moving); this draws the planets, the
-- Moon and Saturn's ring on top, through the engine camera's own projection, so they sit exactly on the orbits.
-- From today's real positions it runs as a time-lapse, 1 year = 4 min (as ORBIT); the caption shows the simulated
-- date, so it never passes for live data. Data: @Resources\Moving3D-data.lua and Moving3D.inc, written by install.ps1.

local J2000 = 946728000            -- 2000-01-01 12:00 UTC
local DAYS_PER_SECOND = 365.256 / 240
local SLOTS = 14                   -- Shape options in gBodies (unused ones are cleared)
local D, P, K, OX, OY, U, days0, tick, dt, col, still, drawn, shown

function Initialize()
  D = dofile(SKIN:GetVariable('@') .. 'Moving3D-data.lua')
  P = D.proj
  K = tonumber(SKIN:GetVariable('K'))
  OX, OY = tonumber(SKIN:GetVariable('OffX')), tonumber(SKIN:GetVariable('OffY'))
  U = D.label / 12 * K                       -- one engine unit on screen (labels and gaps follow it)
  days0 = (os.time() - J2000) / 86400
  -- one update = Rate3D ms of real time (Motion.inc), so the time-lapse speed doesn't depend on the frame rate
  tick, dt = 0, math.max(tonumber(SKIN:GetVariable('Rate3D')) or 200, 1) / 1000
  -- reduced motion (Motion.inc, written by orrery-mode.ps1 from Windows' Animation effects): today's positions, still
  still = SKIN:GetVariable('Still') == '1'
  col = { line = SKIN:GetVariable('Bright'), signal = SKIN:GetVariable('Accent'), ground = SKIN:GetVariable('Bg') }
  -- caption, bottom right (CHRONO has the bottom left, and the ORBIT panel is left out with a moving wallpaper);
  -- wallpaper units: min(W, H) / 1440. The meters are right-aligned (StringAlign=Right)
  local u = math.min(D.W, D.H) / 1440 * K
  local m = 40 * u
  local right = tonumber(SKIN:GetVariable('SW')) - m
  SKIN:Bang('!SetOption', 'lCaption1', 'X', string.format('%.1f', right))
  SKIN:Bang('!SetOption', 'lCaption1', 'Y', string.format('%.1f', OY + D.H * K - m - 18 * u - 12 * u * 0.95))
  SKIN:Bang('!SetOption', 'lCaption2', 'X', string.format('%.1f', right))
  SKIN:Bang('!SetOption', 'lCaption2', 'Y', string.format('%.1f', OY + D.H * K - m - 12 * u * 0.95))
end

-- world → screen through the engine camera (proj is row-major 4 × 4), then the wallpaper's placement and fill
local function px(x, y, z)
  local w = P[13] * x + P[14] * y + P[15] * z + P[16]
  local nx = (P[1] * x + P[2] * y + P[3] * z + P[4]) / w
  local ny = (P[5] * x + P[6] * y + P[7] * z + P[8]) / w
  return OX + (D.tx + D.scale * (nx + 1) / 2 * D.renderW) * K, OY + (D.ty + D.scale * (1 - ny) / 2 * D.renderH) * K, w
end

local function radius(x, y, z, r)
  local ax, ay = px(x, y, z)
  local bx, by = px(x + D.right[1] * r, y + D.right[2] * r, z + D.right[3] * r)
  return math.sqrt((bx - ax) ^ 2 + (by - ay) ^ 2)
end

local function f(n) return string.format('%.1f', n) end

-- an open polyline as a Rainmeter path definition
local function path(pts)
  local s = f(pts[1][1]) .. ',' .. f(pts[1][2])
  for i = 2, #pts do s = s .. ' | LineTo ' .. f(pts[i][1]) .. ',' .. f(pts[i][2]) end
  return s
end

-- split a closed outline into the run behind the body's centre and the run in front of it
local function split(pts, wc)
  local n, start = #pts, nil
  for i = 1, n do
    if pts[i][3] <= wc and pts[i % n + 1][3] > wc then start = i % n + 1 break end
  end
  if not start then return pts, {} end
  local back, front = {}, {}
  for k = 0, n - 1 do
    local p = pts[(start + k - 1) % n + 1]
    if p[3] > wc and #front == 0 then back[#back + 1] = p else front[#front + 1] = p end
  end
  table.insert(front, 1, back[#back])        -- join the two runs
  front[#front + 1] = back[1]
  return back, front
end

function Update()
  if still then
    if drawn then return end
    drawn = true
  end
  tick = tick + 1
  local days = days0 + tick * dt * DAYS_PER_SECOND
  local bodies = {}
  for _, p in ipairs(D.planets) do
    local a = math.rad(((p[2] + 360 / p[3] * days) % 360 + 360) % 360)
    local x, y = math.cos(a) * p[4], math.sin(a) * p[4]
    local sx, sy, w = px(x, y, 0)
    bodies[#bodies + 1] = { name = p[1], x = x, y = y, sx = sx, sy = sy, w = w, r = radius(x, y, 0, p[5]) }
  end
  table.sort(bodies, function(a, b) return a.w > b.w end)   -- far first

  local shapes, paths = {}, {}
  local function stroke(c, wt) return ' | Stroke Color ' .. c .. ' | StrokeWidth ' .. f(wt * K) end
  local function disc(x, y, r, c, wt)
    shapes[#shapes + 1] = 'Ellipse ' .. f(x) .. ',' .. f(y) .. ',' .. f(r) .. ' | Fill Color ' .. col.ground .. stroke(c, wt)
  end
  local function line(name, pts, c, wt)
    if #pts < 2 then return end
    paths[name] = path(pts)
    shapes[#shapes + 1] = 'Path ' .. name .. ' | Fill Color 0,0,0,0' .. stroke(c, wt)
  end

  for _, b in ipairs(bodies) do
    local signal = b.name == 'EARTH'
    if b.name == 'SATURN' then
      local back, front = {}, {}
      for i, ring in ipairs(D.saturnRing) do
        local pts = {}
        for _, o in ipairs(ring) do pts[#pts + 1] = { px(b.x + o[1], b.y + o[2], o[3]) } end
        back[i], front[i] = split(pts, b.w)
      end
      line('RingBack1', back[1], col.line, D.line); line('RingBack2', back[2], col.line, D.line)
      disc(b.sx, b.sy, b.r, col.line, D.line)
      line('RingFront1', front[1], col.line, D.line); line('RingFront2', front[2], col.line, D.line)
    else
      disc(b.sx, b.sy, b.r, signal and col.signal or col.line, signal and D.lineSignal or D.line)
    end
    if signal then
      local ring = {}
      for i = 0, 48 do
        local t = i / 48 * 2 * math.pi
        ring[#ring + 1] = { px(b.x + math.cos(t) * D.moon[1], b.y + math.sin(t) * D.moon[1], 0) }
      end
      line('MoonRing', ring, col.signal, D.line)
      local m = math.rad((218.32 + 13.176396 * days) % 360)
      local mx, my = b.x + math.cos(m) * D.moon[1], b.y + math.sin(m) * D.moon[1]
      local sx, sy = px(mx, my, 0)
      disc(sx, sy, math.max(radius(mx, my, 0, D.moon[2]), 1.5), col.signal, D.line)
    end
    -- label beside the body, clear of its outline (as engine/style.mjs; String meters are placed by their top)
    SKIN:Bang('!SetOption', 'l' .. b.name, 'X', f(b.sx + b.r * 0.75 + 8 * U))
    SKIN:Bang('!SetOption', 'l' .. b.name, 'Y', f(b.sy - b.r * 0.75 - 6 * U - 12 * U * 0.95))
  end

  for i = 1, SLOTS do
    SKIN:Bang('!SetOption', 'gBodies', i == 1 and 'Shape' or 'Shape' .. i, shapes[i] or 'Rectangle 0,0,0,0 | StrokeWidth 0')
  end
  for name, def in pairs(paths) do SKIN:Bang('!SetOption', 'gBodies', name, def) end
  -- the caption changes once a simulated day (about every 0.7 s): set it only then
  local caption = os.date('!%Y-%m-%d', math.floor(J2000 + days * 86400)) ..
    (still and ' · TIME-LAPSE PAUSED · REDUCED MOTION' or ' · TIME-LAPSE · 1 YEAR = 4 MIN')
  if caption ~= shown then SKIN:Bang('!SetOption', 'lCaption2', 'Text', caption); shown = caption end
  return days
end
