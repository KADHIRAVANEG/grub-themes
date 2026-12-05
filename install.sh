#!/usr/bin/env bash
# Gorgeous GRUB — interactive theme installer
#
# Usage:
#   sudo ./install.sh              # interactive dropdown
#   sudo ./install.sh <theme>      # install a specific theme by slug
#   sudo ./install.sh -t 15        # set boot timeout in seconds (default: 15)
#   sudo ./install.sh -t 10 miku    # set timeout AND install specific theme
#   sudo ./install.sh -l           # list available themes
#   sudo ./install.sh -u           # uninstall (restore backup of /etc/default/grub)
#   sudo ./install.sh -u --purge   # uninstall AND delete theme assets from /boot
#   sudo ./install.sh -r <theme>   # install rEFInd companion theme (native horizontal dock)
#   sudo ./install.sh --uninstall-refind # disable managed rEFInd theme
#   sudo ./install.sh -h           # show this help
#
# Run from the cloned repo root so it can find theme folders alongside this script.

set -euo pipefail

# ── Paths ────────────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Theme folders live alongside install.sh at the repo root (miku/, penguin/, etc.)
THEMES_SRC="$SCRIPT_DIR"

# Tests use an explicit isolated root; normal installs always use system paths.
SYSTEM_ROOT="${GORGEOUS_ROOT:-}"
if [[ -n "$SYSTEM_ROOT" ]]; then
  [[ "$SYSTEM_ROOT" == /* && "$SYSTEM_ROOT" != / && -d "$SYSTEM_ROOT" ]] || { printf 'GORGEOUS_ROOT must be an existing absolute sandbox directory\n' >&2; exit 1; }
  SYSTEM_ROOT="$(realpath "$SYSTEM_ROOT")"
  [[ "$SYSTEM_ROOT" != / ]] || { printf "sandbox root cannot resolve to /\n" >&2; exit 1; }
fi
GRUB_DEFAULTS="$SYSTEM_ROOT/etc/default/grub"
BACKUP="$GRUB_DEFAULTS.gorgeous.bak"

# Resolve GRUB boot directory — Debian/Ubuntu/Arch vs Fedora/RHEL
if [[ -d "$SYSTEM_ROOT/boot/grub2" && ! -d "$SYSTEM_ROOT/boot/grub" ]]; then
  GRUB_DIR="$SYSTEM_ROOT/boot/grub2"
else
  GRUB_DIR="$SYSTEM_ROOT/boot/grub"
fi
GRUB_CFG="$GRUB_DIR/grub.cfg"

THEMES_DST="$GRUB_DIR/themes"

# ── Colours ──────────────────────────────────────────────────────────────────

c_red='\033[1;31m'; c_grn='\033[1;32m'; c_ylw='\033[1;33m'
c_cya='\033[1;36m'; c_dim='\033[2m';    c_rst='\033[0m'

# Disable colours when stdout is not a TTY (e.g. piped, CI)
[[ -t 1 ]] || { c_red=; c_grn=; c_ylw=; c_cya=; c_dim=; c_rst=; }

# ── Helpers ──────────────────────────────────────────────────────────────────

die()  { printf "%b %s\n" "${c_red}error:${c_rst}" "$*" >&2; exit 1; }
info() { printf "%b %s\n" "${c_cya}::${c_rst}" "$*"; }
ok()   { printf "%b %s\n" "${c_grn}✓${c_rst}" "$*"; }
warn() { printf "%b %s\n" "${c_ylw}!${c_rst}" "$*"; }

require_root() {
  [[ -n "$SYSTEM_ROOT" || "$(id -u)" -eq 0 ]] || die "must be run as root — try: sudo $0"
}

# ── Cleanup trap ─────────────────────────────────────────────────────────────
# If the script aborts mid-copy, remove the partially-written theme dir so
# /boot is never left in a broken state.

# One journal covers GRUB install/uninstall and rEFInd. Keep snapshots until commit.
_TX_DIR=""
_TX_CONFIG=""
_TX_CFG=""
_TX_CFG_EXISTED=0
_INSTALL_DST=""
_INSTALL_NEW=""
_INSTALL_OLD=""
_INSTALL_SWAPPED=0

begin_transaction() {
  local config="$1" generated="${2:-}"
  _TX_DIR=$(mktemp -d "$(dirname "$config")/.gorgeous-tx.XXXXXX")
  cp -a -- "$config" "$_TX_DIR/defaults"
  _TX_CONFIG="$config"
  _TX_CFG_EXISTED=0
  if [[ -n "$generated" && -f "$generated" ]]; then
    cp -a -- "$generated" "$_TX_DIR/generated"
    _TX_CFG_EXISTED=1
  fi
  _TX_CFG="$generated"
}

commit_transaction() {
  # Stop rollback before disposing of snapshots: cleanup failure must not undo a commit.
  _TX_CONFIG=""
  _TX_CFG=""
  _INSTALL_SWAPPED=0
  [[ -z "$_INSTALL_OLD" ]] || rm -rf -- "${_INSTALL_OLD%/theme}"
  [[ -z "$_TX_DIR" ]] || rm -rf -- "$_TX_DIR"
  _TX_DIR=""
  _INSTALL_DST=""
  _INSTALL_OLD=""
}

_cleanup() {
  local ec=$? rollback_failed=0
  trap - EXIT
  if (( ec != 0 )); then
    set +e
    if [[ -n "$_TX_CONFIG" ]]; then
      cp -a -- "$_TX_DIR/defaults" "$_TX_CONFIG" || rollback_failed=1
    fi
    if [[ -n "$_TX_CFG" ]]; then
      if (( _TX_CFG_EXISTED )); then
        cp -a -- "$_TX_DIR/generated" "$_TX_CFG" || rollback_failed=1
      else
        rm -f -- "$_TX_CFG" || rollback_failed=1
      fi
    fi
    if (( _INSTALL_SWAPPED )); then rm -rf -- "$_INSTALL_DST" || rollback_failed=1; fi
    if [[ -n "$_INSTALL_OLD" && -d "$_INSTALL_OLD" && ! -e "$_INSTALL_DST" ]]; then
      mv -- "$_INSTALL_OLD" "$_INSTALL_DST" || rollback_failed=1
      rmdir -- "${_INSTALL_OLD%/theme}" || rollback_failed=1
    fi
    if (( rollback_failed )); then
      warn "rollback incomplete; recovery snapshots retained at $_TX_DIR; previous assets: $_INSTALL_OLD"
    elif [[ -n "$_TX_CONFIG$_INSTALL_DST" ]]; then
      warn "operation failed; restored previous configuration and theme"
    fi
  fi
  [[ -z "$_INSTALL_NEW" ]] || rm -rf -- "$_INSTALL_NEW"
  if (( rollback_failed == 0 )) && [[ -n "$_TX_DIR" ]]; then rm -rf -- "$_TX_DIR"; fi
  exit "$ec"
}
trap _cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

validate_slug() {
  [[ "$1" =~ ^[a-zA-Z0-9][a-zA-Z0-9_-]*$ ]] || die "invalid theme name: '$1'"
}

stage_theme() {
  local theme="$1" parent="$2"
  mkdir -p -- "$parent"
  _INSTALL_DST="$parent/$theme"
  _INSTALL_NEW=$(mktemp -d "$parent/.gorgeous-$theme.new.XXXXXX")
  cp -rL -- "$THEMES_SRC/$theme/." "$_INSTALL_NEW/"
  [[ -n "$SYSTEM_ROOT" ]] || chown -R root:root "$_INSTALL_NEW"
  chmod -R u=rwX,go=rX "$_INSTALL_NEW"
  [[ -s "$_INSTALL_NEW/theme.txt" ]] || die "copied theme failed validation"
  if [[ -e "$_INSTALL_DST" ]]; then
    local holder
    holder=$(mktemp -d "$parent/.gorgeous-$theme.old.XXXXXX")
    _INSTALL_OLD="$holder/theme"
    mv -- "$_INSTALL_DST" "$_INSTALL_OLD"
  fi
  mv -- "$_INSTALL_NEW" "$_INSTALL_DST"
  _INSTALL_NEW=""
  _INSTALL_SWAPPED=1
}

# ── Theme discovery ──────────────────────────────────────────────────────────

list_themes() {
  [[ -d "$THEMES_SRC" ]] || die "themes source dir not found: $THEMES_SRC"
  local dir
  for dir in "$THEMES_SRC"/*; do
    if [[ -d "$dir" && -f "$dir/theme.txt" ]]; then
      basename "$dir"
    fi
  done | sort
}

# ── GRUB config regeneration ─────────────────────────────────────────────────
# Use an array instead of eval to avoid shell-injection on root-owned paths.

_UPDATE_CMD=()
detect_update_cmd() {
  if [[ -n "$SYSTEM_ROOT" ]]; then
    [[ -n "${GORGEOUS_UPDATE_CMD:-}" && -x "$GORGEOUS_UPDATE_CMD" ]] || die "sandbox requires GORGEOUS_UPDATE_CMD"
    _UPDATE_CMD=("$GORGEOUS_UPDATE_CMD")
  elif command -v update-grub    >/dev/null 2>&1; then _UPDATE_CMD=(update-grub)
  elif command -v grub-mkconfig  >/dev/null 2>&1; then _UPDATE_CMD=(grub-mkconfig  -o "$GRUB_CFG")
  elif command -v grub2-mkconfig >/dev/null 2>&1; then _UPDATE_CMD=(grub2-mkconfig -o "$GRUB_CFG")
  else die "no GRUB config tool found (need update-grub, grub-mkconfig, or grub2-mkconfig)"
  fi
}

run_update_grub() {
  detect_update_cmd
  info "regenerating GRUB config: ${_UPDATE_CMD[*]}"
  "${_UPDATE_CMD[@]}"
}

# ── /etc/default/grub key upsert ─────────────────────────────────────────────
# set_grub_var KEY VALUE FILE — upserts KEY="VALUE".
# Handles commented-out lines (# KEY=...) as well as live ones.

set_grub_var() {
  local key="$1" value="$2" file="$3"
  # Escape sed replacement specials in value string
  local esc; esc=$(printf '%s' "$value" | sed 's|[\\&|]|\\&|g')
  if grep -qE "^[[:space:]]*${key}=" "$file"; then
    sed -i -E "0,/^[[:space:]]*${key}=.*/s|^[[:space:]]*${key}=.*|${key}=\"${esc}\"|" "$file"
  elif grep -qE "^[[:space:]]*#[[:space:]]*${key}=" "$file"; then
    sed -i -E "0,/^[[:space:]]*#[[:space:]]*${key}=.*/s|^[[:space:]]*#[[:space:]]*${key}=.*|${key}=\"${esc}\"|" "$file"
  else
    printf '\n%s="%s"\n' "$key" "$value" >> "$file"
  fi
}

# ── Pre-flight checks ─────────────────────────────────────────────────────────

preflight_checks() {
  local src_dir="$1"

  # 1. GRUB installation sanity
  [[ -f "$GRUB_DEFAULTS" ]] || die "$GRUB_DEFAULTS not found — is GRUB installed?"
  [[ -d "$GRUB_DIR"      ]] || die "$GRUB_DIR not found — is GRUB installed?"

  # 2. theme.txt must exist and be non-empty
  [[ -f "$src_dir/theme.txt" ]] || die "missing theme.txt in $src_dir"
  [[ -s "$src_dir/theme.txt" ]] || die "theme.txt is empty in $src_dir — corrupt theme?"

  # Detect this before changing files rather than failing at the final step.
  detect_update_cmd

  # 3. Disk space — compare theme folder size vs free space on /boot
  local required_kb available_kb
  required_kb=$(du -sk "$src_dir" | cut -f1)
  # df -k -P on the destination parent (create it temporarily if needed)
  mkdir -p "$THEMES_DST"
  available_kb=$(df -k -P "$THEMES_DST" | awk 'NR==2{print $4}')
  if (( required_kb > available_kb )); then
    die "/boot has insufficient space — need ~${required_kb} KB, only ${available_kb} KB free"
  fi

  # 4. os-prober warning (common silent dual-boot breakage)
  if grep -qE "^[[:space:]]*GRUB_DISABLE_OS_PROBER[[:space:]]*=[[:space:]]*true" "$GRUB_DEFAULTS" 2>/dev/null; then
    warn "GRUB_DISABLE_OS_PROBER=true is set in $GRUB_DEFAULTS"
    warn "Windows / other OS entries may disappear after regeneration."
    warn "Remove or comment that line if you need them back."
  fi

  # 5. Secure Boot warning (themes require gfxterm which may conflict)
  if command -v mokutil >/dev/null 2>&1; then
    if mokutil --sb-state 2>/dev/null | grep -qi "SecureBoot enabled"; then
      warn "Secure Boot is enabled — graphical GRUB themes may not render."
      warn "See your distro's docs on GRUB + Secure Boot if the theme doesn't appear."
    fi
  fi
}

# ── Core install ──────────────────────────────────────────────────────────────

install_theme() {
  local theme="$1"
  local src_dir="$THEMES_SRC/$theme"

  [[ "$theme" =~ ^[a-zA-Z0-9][a-zA-Z0-9_-]*$ ]] || die "invalid theme name: '$theme'"
  [[ -d "$src_dir" ]] || die "unknown theme: '$theme'  (try: sudo $0 -l)"

  require_root

  preflight_checks "$src_dir"

  # Backup — only on very first run so the true original is always preserved
  if [[ ! -f "$BACKUP" ]]; then
    cp -a "$GRUB_DEFAULTS" "$BACKUP"
    ok "backed up $GRUB_DEFAULTS → $BACKUP"
  else
    warn "backup already exists ($BACKUP) — left untouched"
    warn "Use 'sudo $0 -u' to restore your original config at any time."
  fi

  begin_transaction "$GRUB_DEFAULTS" "$GRUB_CFG"
  stage_theme "$theme" "$THEMES_DST"
  local dst="$_INSTALL_DST"

  set_grub_var GRUB_THEME            "$dst/theme.txt" "$GRUB_DEFAULTS"
  if [[ -n "${BOOT_TIMEOUT:-}" ]]; then
    set_grub_var GRUB_TIMEOUT        "$BOOT_TIMEOUT"  "$GRUB_DEFAULTS"
  fi
  set_grub_var GRUB_TIMEOUT_STYLE    "menu"           "$GRUB_DEFAULTS"
  set_grub_var GRUB_GFXMODE         "auto"            "$GRUB_DEFAULTS"
  set_grub_var GRUB_GFXPAYLOAD_LINUX "keep"           "$GRUB_DEFAULTS"
  set_grub_var GRUB_TERMINAL_OUTPUT  "gfxterm"        "$GRUB_DEFAULTS"

  if grep -qE '^[[:space:]]*GRUB_TERMINAL(=.*console|.*"console")' "$GRUB_DEFAULTS"; then
    sed -i -E 's|^[[:space:]]*(GRUB_TERMINAL=.*console.*)|# \1 # disabled by Gorgeous GRUB for gfxterm|' "$GRUB_DEFAULTS"
    info "commented out conflicting GRUB_TERMINAL=console in $GRUB_DEFAULTS"
  fi
  ok "updated $GRUB_DEFAULTS"

  warn "GRUB_GFXMODE is set to 'auto'."
  warn "If the theme looks pixelated or blank, edit $GRUB_DEFAULTS and set"
  warn "  GRUB_GFXMODE=1920x1080x32   (replace with your actual resolution)"
  warn "then run: sudo update-grub"

  run_update_grub
  commit_transaction
  ok "theme '$theme' is active — reboot to see it!"
}

# ── Uninstall ─────────────────────────────────────────────────────────────────

uninstall() {
  local purge="${1:-}"
  require_root
  [[ -z "$purge" || "$purge" == --purge ]] || die "unknown uninstall option: $purge"
  detect_update_cmd
  begin_transaction "$GRUB_DEFAULTS" "$GRUB_CFG"

  if [[ -f "$BACKUP" ]]; then
    cp -a "$BACKUP" "$GRUB_DEFAULTS"
    ok "restored $GRUB_DEFAULTS from backup"
  else
    warn "no backup found at $BACKUP — surgically disabling Gorgeous GRUB settings"
    if grep -qE "^[[:space:]]*GRUB_THEME=" "$GRUB_DEFAULTS"; then
      sed -i -E 's|^[[:space:]]*(GRUB_THEME=.*)|# \1 # disabled by Gorgeous GRUB|' "$GRUB_DEFAULTS"
      ok "disabled GRUB_THEME in $GRUB_DEFAULTS"
    fi
  fi

  run_update_grub
  commit_transaction

  if [[ "$purge" == "--purge" ]]; then
    local theme removed=0
    while IFS= read -r theme; do
      if [[ -d "$THEMES_DST/$theme" ]]; then
        if sed -n '/^[[:space:]]*GRUB_THEME=/p' "$GRUB_DEFAULTS" | grep -Fq -- "/themes/$theme/"; then
          warn "retaining '$theme': restored configuration still uses it"
          continue
        fi
        rm -rf -- "${THEMES_DST:?}/${theme:?}"
        ok "removed $THEMES_DST/$theme"
        removed=1
      fi
    done < <(list_themes)
    (( removed == 1 )) || info "no Gorgeous GRUB theme files found — nothing to purge"
  else
    info "theme assets remain in $THEMES_DST — run with '--purge' to delete them too"
    info "  sudo $0 -u --purge"
  fi

  ok "GRUB config regenerated."
}

# ── Interactive picker ────────────────────────────────────────────────────────

interactive_pick() {
  require_root   # fail early before showing the menu

  local themes=()
  while IFS= read -r line; do themes+=("$line"); done < <(list_themes)
  [[ "${#themes[@]}" -gt 0 ]] || die "no themes found in $THEMES_SRC"

  printf "\n%bGorgeous GRUB%b — pick a theme:\n" "$c_cya" "$c_rst"
  printf "%bPreview every theme at: https://kadhiravaneg.github.io/grub-themes/%b\n\n" "$c_dim" "$c_rst"

  local i=1
  for t in "${themes[@]}"; do
    printf "  %b%2d%b)  %s\n" "$c_ylw" "$i" "$c_rst" "$t"
    (( i++ ))
  done
  printf "  %b q%b)  quit\n\n" "$c_ylw" "$c_rst"

  local choice
  read -rp "  selection [1-${#themes[@]}]: " choice

  [[ "$choice" =~ ^[Qq]$ ]] && { info "cancelled."; exit 0; }
  [[ "$choice" =~ ^[0-9]+$ ]] || die "invalid selection: '$choice'"
  (( choice >= 1 && choice <= ${#themes[@]} )) || die "out of range: $choice"

  install_theme "${themes[$((choice-1))]}"
}

# ── Usage ─────────────────────────────────────────────────────────────────────

usage() {
  sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
}

find_refind() {
  local cand
  for cand in "$SYSTEM_ROOT/boot/efi/EFI/refind" "$SYSTEM_ROOT/boot/EFI/refind" "$SYSTEM_ROOT/efi/EFI/refind"; do
    if [[ -f "$cand/refind.conf" ]]; then printf '%s\n' "$cand"; return; fi
  done
  die "rEFInd installation with refind.conf not found"
}

# Only replace includes owned by this installer; retain unrelated user includes.
remove_refind_include() {
  local conf="$1"
  sed -i '/^# BEGIN Gorgeous GRUB$/,/^# END Gorgeous GRUB$/d' "$conf"
  # Migrate legacy includes only when immediately preceded by our old marker.
  sed -i '/^# Gorgeous rEFInd Theme$/{N; /\ninclude themes\/[a-zA-Z0-9_-]*\/refind\/theme.conf$/d;}' "$conf"
}

install_refind() {
  local theme="${1:-nimbus}" refind_dir conf
  validate_slug "$theme"
  require_root
  [[ -s "$THEMES_SRC/$theme/refind/theme.conf" ]] || die "theme '$theme' has no rEFInd companion"
  refind_dir=$(find_refind)
  conf="$refind_dir/refind.conf"
  [[ -f "$conf.gorgeous.bak" ]] || cp -a -- "$conf" "$conf.gorgeous.bak"
  begin_transaction "$conf"
  stage_theme "$theme" "$refind_dir/themes"
  remove_refind_include "$conf"
  printf '\n# BEGIN Gorgeous GRUB\ninclude themes/%s/refind/theme.conf\n# END Gorgeous GRUB\n' "$theme" >> "$conf"
  commit_transaction
  ok "rEFInd theme '$theme' activated"
}

uninstall_refind() {
  local refind_dir conf
  require_root
  refind_dir=$(find_refind)
  conf="$refind_dir/refind.conf"
  begin_transaction "$conf"
  remove_refind_include "$conf"
  commit_transaction
  ok "removed managed rEFInd theme include; assets retained"
}

# ── Entry point ───────────────────────────────────────────────────────────────

main() {
  case "${1:-}" in
    -t|--timeout)
        [[ -n "${2:-}" ]] || die "-t requires a number (e.g. sudo $0 -t 10)"
        [[ "$2" =~ ^[0-9]+$ ]] || die "timeout must be a number, got: $2"
        BOOT_TIMEOUT="$2"
        shift 2
        # remaining arg is theme name or empty for interactive
        if [[ -n "${1:-}" ]]; then
          install_theme "$1"
        else
          interactive_pick
        fi
        ;;
    -l|--list)      list_themes ;;
    -r|--refind)    install_refind "${2:-nimbus}" ;;
    --uninstall-refind) uninstall_refind ;;
    -u|--uninstall) uninstall "${2:-}" ;;
    -h|--help)      usage ;;
    "")             interactive_pick ;;
    -*)             die "unknown option: $1  (try -h)" ;;
    *)              install_theme "$1" ;;
  esac
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then main "$@"; fi
