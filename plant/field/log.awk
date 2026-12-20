# log.awk — prints the field journal (field.jsonl, one JSON object per line, written by `field`) for a person.
# Variables: verbose=1 adds every inner step; dim, bold, green, red, cyan, reset are colour codes (empty for none).
# The journal is written by our own script with a fixed shape, so a few regular expressions read it; a scenario UI
# reading the same file would use a JSON parser.

# The string value of a key, the first one in s: "key":"…" with \" and \\ inside.
# nl: what a new line inside the value becomes (" | " when empty).
function str(s, key, nl,    re, v) {
  if (nl == "") nl = " | "
  re = "\"" key "\":\"([^\"\\\\]|\\\\.)*\""
  if (!match(s, re)) return ""
  v = substr(s, RSTART + length(key) + 4, RLENGTH - length(key) - 5)
  gsub(/\\n/, nl, v)
  gsub(/\\"/, "\"", v)
  gsub(/\\\\/, "\\", v)
  return v
}

# The number value of a key, the first one in s.
function num(s, key,    re) {
  re = "\"" key "\":-?[0-9]+"
  if (!match(s, re)) return ""
  return substr(s, RSTART + length(key) + 3, RLENGTH - length(key) - 3)
}

# 2026-12-20T13:04:00.123Z -> 13:04:00Z
function clock(at) { return substr(at, 12, 8) "Z" }

{
  head = $0
  sub(/,"steps":\[.*$/, "", head)
  result = str(head, "result")
  colour = (result == "ok") ? green : red
  command = str(head, "command") " " str(head, "args")
  printf "%s%s%s  %s%-30s%s %s%-6s%s %s\n", dim, clock(str(head, "at")), reset, bold, command, reset, colour, result, reset, str(head, "message")

  if (verbose) {
    why = str(head, "explain", "\n            ")
    if (why != "") printf "            %s%s%s\n", dim, why, reset
    steps = $0
    sub(/^.*"steps":\[/, "", steps)
    sub(/\]\}$/, "", steps)
    if (steps == "") next
    # Steps are {"at":…},{"at":…}: split on the boundary between two of them.
    n = split(steps, step, /\},\{"at":/)
    for (i = 1; i <= n; i++) {
      s = step[i]
      if (i > 1) s = "{\"at\":" s
      code = num(s, "exit")
      mark = (code == "0") ? green "ok" reset : red "exit " code reset
      out = str(s, "out")
      printf "            %s→ %-6s%s %s  %s  %s%s ms%s%s\n", cyan, str(s, "where"), reset, str(s, "what"), mark, dim, num(s, "ms"), reset, (out == "" ? "" : dim "  → " out reset)
    }
  }
}
