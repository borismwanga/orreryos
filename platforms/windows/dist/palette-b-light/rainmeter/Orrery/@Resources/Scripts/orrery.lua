-- Orrery formatting helpers for Rainmeter skins (units follow docs/design-system/conventions.md §3).
-- Called inline: [&mLua:bytes([mNetIn:])] with DynamicVariables=1.

local UNITS = { 'B', 'KIB', 'MIB', 'GIB', 'TIB' }
local CORES = tonumber(os.getenv('NUMBER_OF_PROCESSORS')) or 1

function Initialize() end

-- CHRONO: apply the shared settings (D17) read by [mSettings]: wttr.in location and units, 12/24 h clock.
-- wttr.in flags: m = °C and km/h, u = °F and mph, M = wind in m/s. A changed request is fetched at once.
function applySettings()
  local function v(m) local x = SKIN:GetMeasure(m); return x and x:GetStringValue() or '' end
  local name, lat, lon = v('mSetName'), v('mSetLat'), v('mSetLon')
  local where = ''
  if lat ~= '' and lat ~= 'null' and lon ~= '' and lon ~= 'null' then where = lat .. ',' .. lon
  elseif name ~= '' then where = name:gsub('[^%w%-%._~]', function(c) return string.format('%%%02X', c:byte()) end) end
  local flags = (v('mSetTemp') == 'F' and 'u' or 'm') .. (v('mSetWind') == 'm/s' and 'M' or '')
  local url = 'https://wttr.in/' .. where .. '?format=%l|%C|%t|%w|%h&' .. flags
  if url ~= lastWx then
    lastWx = url
    print('CHRONO weather: ' .. url .. ' / clock ' .. (v('mSetClock') ~= '' and v('mSetClock') or '24h'))
    SKIN:Bang('!SetOption', 'mWx', 'URL', url)
    SKIN:Bang('!CommandMeasure', 'mWx', 'Update')
  end
  local h12 = v('mSetClock') == '12h'
  SKIN:Bang('!SetOption', 'mHM', 'Format', h12 and '%I:%M' or '%H:%M')
  SKIN:Bang('!SetOption', 'mSec', 'Format', h12 and '%S %p' or '%S')
  SKIN:Bang('!UpdateMeasure', 'mHM')
  SKIN:Bang('!UpdateMeasure', 'mSec')
end

-- 3205 -> "3.13KIB"; under 1 KiB -> "235B"
function bytes(n, dec)
  n = tonumber(n) or 0
  local i = 1
  while n >= 1024 and i < #UNITS do n = n / 1024; i = i + 1 end
  if i == 1 then return string.format('%dB', n) end
  return string.format('%.' .. (dec or 2) .. 'f%s', n, UNITS[i])
end

-- "9.8 / 32GIB": used and total share one unit (the total's)
function ratio(used, total)
  used, total = tonumber(used) or 0, tonumber(total) or 0
  local i, div = 1, 1
  while total / div >= 1024 and i < #UNITS do div = div * 1024; i = i + 1 end
  local fmt = (total / div) >= 100 and '%.0f / %.0f%s' or '%.1f / %.1f%s'
  return string.format(fmt, used / div, total / div, UNITS[i])
end

-- seconds -> two units, largest first: "41D 06H", "3H 12M", "13M 42S"
function dur(s)
  s = math.floor(tonumber(s) or 0)
  local d, h, m = math.floor(s / 86400), math.floor(s % 86400 / 3600), math.floor(s % 3600 / 60)
  if d > 0 then return string.format('%dD %02dH', d, h) end
  if h > 0 then return string.format('%dH %02dM', h, m) end
  return string.format('%dM %02dS', m, s % 60)
end

-- per-process CPU from "% Processor Time" (summed over cores) -> share of the whole machine
function cpu(v) return string.format('%.1f', (tonumber(v) or 0) / CORES) end

function pct(part, whole)
  part, whole = tonumber(part) or 0, tonumber(whole) or 0
  if whole <= 0 then return '--' end
  return string.format('%.1f', part / whole * 100)
end

-- performance-counter instance "msedge#3" -> "msedge", cut to n characters
function name(s, n)
  s = tostring(s or ''):gsub('#%d+$', '')
  n = tonumber(n) or 16
  if #s > n then s = s:sub(1, n - 1) .. '~' end
  return s
end
