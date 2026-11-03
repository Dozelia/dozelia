#!/usr/bin/env bash
# Stop: sweep everything this turn changed before the agent finishes; one retry.
# Lint changed files, run the whole unit suite (~1 s), then `astro check` (~40 s, whole project).
export NO_COLOR=1 FORCE_COLOR=0
command -v jq >/dev/null || { echo "Hook end-of-turn.sh needs jq: install it or port the hook to Node." >&2; exit 2; }

INPUT=$(cat)

# Already sent back once by this hook: let it finish. pre-commit and CI catch the rest.
# (loop_count covers Cursor, which imports this hook from .claude/settings.json.)
ACTIVE=$(printf '%s' "$INPUT" | jq -r '.stop_hook_active // false' 2>/dev/null)
LOOPS=$(printf '%s' "$INPUT" | jq -r '.loop_count // 0' 2>/dev/null)
if [ "$ACTIVE" = "true" ] || [ "${LOOPS:-0}" != "0" ]; then
  exit 0
fi

# Checkouts to sweep: the session's (payload cwd follows EnterWorktree, $CLAUDE_PROJECT_DIR
# does not) plus every checkout lint-edited-file.sh registered for this session.
CWD=$(printf '%s' "$INPUT" | jq -r '.cwd // empty' 2>/dev/null)
SID=$(printf '%s' "$INPUT" | jq -r '.session_id // empty' 2>/dev/null | tr -cd 'A-Za-z0-9_-')
REGISTRY="${TMPDIR:-/tmp}/claude-hooks/${SID:-none}.roots"
ROOTS=()
while IFS= read -r r; do
  [ -n "$r" ] && [ -d "$r" ] && ROOTS+=("$r")
done <<EOF
$({ git -C "${CWD:-$PWD}" rev-parse --show-toplevel 2>/dev/null; [ -n "$SID" ] && cat "$REGISTRY" 2>/dev/null; } | sort -u)
EOF
if [ "${#ROOTS[@]}" -eq 0 ]; then
  jq -cn --arg m "end-of-turn.sh: no git checkout at ${CWD:-$PWD}, nothing checked." '{systemMessage: $m}'
  exit 0
fi

REPORT=""
for ROOT in "${ROOTS[@]}"; do
  cd "$ROOT" || continue

  # Changed and new files (also catches files rewritten through Bash, which no per-edit hook sees).
  CHANGED=$({ git diff --name-only HEAD; git ls-files -o --exclude-standard; } 2>/dev/null | sort -u)
  [ -n "$CHANGED" ] || continue

  FILES=()   # existing files ESLint covers
  CODE=0     # any code or config change (incl. deletions) -> tests + typecheck
  HOOKS=0    # the hooks themselves changed -> re-run their proof
  while IFS= read -r f; do
    case "$f" in
      .claude/hooks/*|.claude/settings.json|scripts/agent-hooks.test.ts) HOOKS=1 ;;
    esac
    case "$f" in
      *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.astro)
        CODE=1
        [ -f "$f" ] && FILES+=("$f")
        ;;
      *.json|*.css|*.sql) CODE=1 ;;
    esac
  done <<EOF
$CHANGED
EOF
  if [ "$HOOKS" -eq 1 ]; then
    OUT=$(npm run --silent test:hooks 2>&1 </dev/null) || REPORT="$REPORT
Agent-hook proof fails (npm run test:hooks) ($ROOT):
$OUT
"
  fi

  # Only docs/context changed (a Q&A or planning turn): nothing to check here.
  [ "$CODE" -eq 1 ] || continue

  if [ "${#FILES[@]}" -gt 0 ]; then
    OUT=$(npx --no-install eslint --quiet "${FILES[@]}" 2>&1 </dev/null) || REPORT="$REPORT
ESLint errors in changed files ($ROOT):
$OUT
"
  fi

  # Whole suite: ~1 s, and the repo-scan tests read .astro/.tsx from disk, which `related` cannot trace.
  OUT=$(npx --no-install vitest run 2>&1 </dev/null) || REPORT="$REPORT
Unit tests fail ($ROOT):
$OUT
"

  # astro check syncs the generated astro:* types itself and covers .astro + .ts files.
  OUT=$(npx --no-install astro check --minimumSeverity error 2>&1 </dev/null) || REPORT="$REPORT
Typecheck (astro check) fails ($ROOT):
$OUT
"
done

if [ -n "$REPORT" ]; then
  echo "Fix these before you finish:$REPORT" >&2
  exit 2
fi
# Green: start the next turn with an empty registry.
[ -n "$SID" ] && : >"$REGISTRY" 2>/dev/null
exit 0
