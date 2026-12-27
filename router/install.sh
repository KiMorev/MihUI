#!/bin/sh
set -eu

APP_NAME="mihui"
APP_OWNER="KiMorev/MihUI"
INSTALL_DIR="${MIHUI_DIR:-/opt/etc/mihui}"
INIT_DIR="${MIHUI_INIT_DIR:-/opt/etc/init.d}"
INIT_SCRIPT="$INIT_DIR/S99mihui"
LOG_DIR="${MIHUI_LOG_DIR:-/opt/var/log/mihui}"
RUN_DIR="${MIHUI_RUN_DIR:-/var/run}"
ENV_FILE="$INSTALL_DIR/mihui.env"
PID_FILE="$RUN_DIR/mihui.pid"
PYTHON_BIN="${MIHUI_PYTHON_BIN:-/opt/bin/python3}"
DEFAULT_PORT="${MIHUI_PORT:-9878}"
PORT_RANGE_START=9879
PORT_RANGE_END=9899
DEFAULT_RELEASE_URL="https://github.com/KiMorev/MihUI/releases/latest/download/mihui-router.tar.gz"
RELEASE_URL="${MIHUI_RELEASE_URL:-$DEFAULT_RELEASE_URL}"
DOWNLOAD_URLS="${MIHUI_DOWNLOAD_URLS:-}"
PACKAGE_DIR=""
TMP_DIR=""
DOWNLOADED_ARCHIVE=""
DOWNLOADED_CHECKSUM=""

log() {
  printf '%s\n' "$*"
}

fail() {
  printf 'Error: %s\n' "$*" >&2
  exit 1
}

command_exists() {
  command -v "$1" >/dev/null 2>&1
}

setup_download_urls() {
  if [ -n "$DOWNLOAD_URLS" ]; then
    return
  fi

  DOWNLOAD_URLS="$RELEASE_URL"
}

cleanup() {
  if [ -n "$TMP_DIR" ] && [ -d "$TMP_DIR" ]; then
    rm -rf "$TMP_DIR"
  fi
}

trap cleanup EXIT

make_tmp_dir() {
  mktemp -d "${TMPDIR:-/tmp}/mihui-install.XXXXXX" 2>/dev/null || {
    local_dir="${TMPDIR:-/tmp}/mihui-install.$$"
    rm -rf "$local_dir"
    mkdir -p "$local_dir"
    printf '%s\n' "$local_dir"
  }
}

download_file() {
  url="$1"
  target="$2"

  if command_exists curl; then
    curl -fL --connect-timeout 20 -o "$target" "$url" && return 0
  fi

  if command_exists wget; then
    wget -O "$target" "$url" && return 0
  fi

  return 1
}

sha256_file() {
  if command_exists sha256sum; then
    sha256sum "$1" | awk '{print $1}'
    return
  fi
  if command_exists busybox; then
    busybox sha256sum "$1" | awk '{print $1}'
    return
  fi
  if command_exists openssl; then
    openssl dgst -sha256 "$1" | awk '{print $NF}'
    return
  fi
  return 1
}

verify_archive_checksum() {
  expected=$(awk 'NF {print $1; exit}' "$2" | tr 'A-F' 'a-f')
  actual=$(sha256_file "$1" | tr 'A-F' 'a-f') || return 1
  [ -n "$expected" ] && [ "$actual" = "$expected" ]
}

download_package_archive() {
  setup_download_urls

  for url in $DOWNLOAD_URLS; do
    archive_name="${url##*/}"
    case "$archive_name" in
      *.tar.gz|*.tgz|*.tar|*.zip) ;;
      *) archive_name="mihui-router.tar.gz" ;;
    esac

    DOWNLOADED_ARCHIVE="$TMP_DIR/$archive_name"
    DOWNLOADED_CHECKSUM="$DOWNLOADED_ARCHIVE.sha256"
    rm -f "$DOWNLOADED_ARCHIVE"
    rm -f "$DOWNLOADED_CHECKSUM"
    log "Downloading MihUI package: $url"
    if download_file "$url" "$DOWNLOADED_ARCHIVE" &&
       download_file "$url.sha256" "$DOWNLOADED_CHECKSUM" &&
       verify_archive_checksum "$DOWNLOADED_ARCHIVE" "$DOWNLOADED_CHECKSUM"; then
      return
    fi
    log "Download failed: $url"
  done

  fail "curl or wget is required to download MihUI, and all download URLs failed"
}

validate_archive_paths() {
  archive="$1"
  case "$archive" in
    *.tar.gz|*.tgz)
      tar -tzf "$archive" 2>/dev/null | awk '
        /^\// || /(^|\/)\.\.($|\/)/ { bad=1 }
        END { exit bad }
      ' || return 1
      tar -tvzf "$archive" 2>/dev/null | awk 'substr($0, 1, 1) ~ /[lh]/ { bad=1 } END { exit bad }'
      ;;
    *.tar)
      tar -tf "$archive" 2>/dev/null | awk '
        /^\// || /(^|\/)\.\.($|\/)/ { bad=1 }
        END { exit bad }
      ' || return 1
      tar -tvf "$archive" 2>/dev/null | awk 'substr($0, 1, 1) ~ /[lh]/ { bad=1 } END { exit bad }'
      ;;
    *.zip)
      if command_exists unzip; then
        unzip -Z1 "$archive" 2>/dev/null
      elif command_exists busybox; then
        busybox unzip -l "$archive" 2>/dev/null | awk 'NR > 3 {print $4}'
      else
        return 1
      fi | awk '/^\// || /(^|\/)\.\.($|\/)/ { bad=1 } END { exit bad }'
      ;;
    *) return 1 ;;
  esac
}

ensure_python() {
  if [ -x "$PYTHON_BIN" ]; then
    return
  fi

  if command_exists python3; then
    PYTHON_BIN="$(command -v python3)"
    return
  fi

  if command_exists opkg; then
    OPKG_BIN="$(command -v opkg)"
  elif [ -x "/opt/bin/opkg" ]; then
    OPKG_BIN="/opt/bin/opkg"
  else
    fail "python3 is required; install Entware python3 or run: opkg update && opkg install python3"
  fi

  log "python3 not found, installing through Entware opkg..."
  "$OPKG_BIN" update || fail "opkg update failed"
  "$OPKG_BIN" install python3 || fail "opkg install python3 failed"

  if [ ! -x "$PYTHON_BIN" ]; then
    if command_exists python3; then
      PYTHON_BIN="$(command -v python3)"
    else
      fail "python3 is still unavailable after installation"
    fi
  fi
}

extract_archive() {
  archive="$1"
  target="$2"
  mkdir -p "$target"
  validate_archive_paths "$archive" || fail "archive contains unsafe paths or links"

  case "$archive" in
    *.tar.gz|*.tgz)
      tar -xzf "$archive" -C "$target"
      return
      ;;
    *.tar)
      tar -xf "$archive" -C "$target"
      return
      ;;
    *.zip)
      if command_exists unzip; then
        unzip -q "$archive" -d "$target"
        return
      fi

      if command_exists busybox; then
        busybox unzip -q "$archive" -d "$target"
        return
      fi

      fail "unzip or busybox unzip is required for zip archives"
      ;;
  esac

  fail "unsupported archive format: $archive"
}

package_from_source_tree() {
  source_dir="$1"
  target_dir="$2"

  [ -f "$source_dir/index.html" ] || return 1
  [ -f "$source_dir/styles.css" ] || return 1
  [ -f "$source_dir/app.js" ] || return 1
  [ -f "$source_dir/mihomo-editor.html" ] || return 1
  [ -f "$source_dir/router/cgi-bin/mihui-update" ] || return 1
  [ -f "$source_dir/router/cgi-bin/mihui-service" ] || return 1
  [ -f "$source_dir/router/mihui_server.py" ] || return 1
  [ -f "$source_dir/router/uninstall.sh" ] || return 1

  mkdir -p "$target_dir/www" "$target_dir/cgi-bin"
  cp "$source_dir/index.html" "$source_dir/styles.css" "$source_dir/app.js" "$source_dir/mihomo-editor.html" "$target_dir/www/"
  [ -d "$source_dir/happ-decryptor" ] && cp -R "$source_dir/happ-decryptor" "$target_dir/www/"
  cp "$source_dir/router/cgi-bin/mihui-update" "$source_dir/router/cgi-bin/mihui-service" "$target_dir/cgi-bin/"
  cp "$source_dir/router/mihui_server.py" "$target_dir/"
  cp "$source_dir/router/uninstall.sh" "$target_dir/"
  if [ -d "$source_dir/bin" ]; then
    mkdir -p "$target_dir/bin"
    cp -R "$source_dir/bin/." "$target_dir/bin/"
  fi
  [ -f "$source_dir/router/install.sh" ] && cp "$source_dir/router/install.sh" "$target_dir/"
  [ -f "$source_dir/VERSION" ] && cp "$source_dir/VERSION" "$target_dir/"
  return 0
}

select_package_dir() {
  root="$1"

  if [ -f "$root/www/index.html" ] && [ -f "$root/cgi-bin/mihui-update" ]; then
    printf '%s\n' "$root"
    return 0
  fi

  if package_from_source_tree "$root" "$TMP_DIR/source-package"; then
    printf '%s\n' "$TMP_DIR/source-package"
    return 0
  fi

  for candidate in "$root"/*; do
    [ -d "$candidate" ] || continue

    if [ -f "$candidate/www/index.html" ] && [ -f "$candidate/cgi-bin/mihui-update" ]; then
      printf '%s\n' "$candidate"
      return 0
    fi

    if package_from_source_tree "$candidate" "$TMP_DIR/source-package"; then
      printf '%s\n' "$TMP_DIR/source-package"
      return 0
    fi
  done

  return 1
}

is_our_init_script() {
  [ -f "$1" ] && grep -q "MIHUI_INIT_OWNER=\"$APP_OWNER\"" "$1"
}

assert_safe_init_target() {
  if [ -e "$INIT_SCRIPT" ] && ! is_our_init_script "$INIT_SCRIPT"; then
    fail "$INIT_SCRIPT exists and is not owned by $APP_OWNER"
  fi
}

read_existing_port() {
  if [ -f "$ENV_FILE" ]; then
    sed -n 's/^MIHUI_PORT=\([0-9][0-9]*\)$/\1/p' "$ENV_FILE" | sed -n '1p'
    return
  fi

  if is_our_init_script "$INIT_SCRIPT"; then
    sed -n 's/^PORT="\([0-9][0-9]*\)"$/\1/p' "$INIT_SCRIPT" | sed -n '1p'
  fi
}

port_in_use() {
  port="$1"

  if command_exists ss; then
    ss -ltn 2>/dev/null | grep -Eq "[:.]$port[[:space:]]"
    return $?
  fi

  if command_exists netstat; then
    netstat -ln 2>/dev/null | grep -Eq "[:.]$port[[:space:]]"
    return $?
  fi

  return 1
}

pick_free_port() {
  if ! port_in_use "$DEFAULT_PORT"; then
    printf '%s\n' "$DEFAULT_PORT"
    return
  fi

  port="$PORT_RANGE_START"
  while [ "$port" -le "$PORT_RANGE_END" ]; do
    if ! port_in_use "$port"; then
      printf '%s\n' "$port"
      return
    fi
    port=$((port + 1))
  done

  fail "no free port in $PORT_RANGE_START-$PORT_RANGE_END"
}

prepare_package() {
  script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd)

  if [ -f "$script_dir/www/index.html" ] && [ -f "$script_dir/cgi-bin/mihui-update" ]; then
    PACKAGE_DIR="$script_dir"
    return
  fi

  if [ -f "$script_dir/../index.html" ] && [ -f "$script_dir/cgi-bin/mihui-update" ]; then
    TMP_DIR=$(make_tmp_dir)
    package_from_source_tree "$script_dir/.." "$TMP_DIR" || fail "failed to prepare local package"
    PACKAGE_DIR="$TMP_DIR"
    return
  fi

  TMP_DIR=$(make_tmp_dir)
  download_package_archive
  extract_archive "$DOWNLOADED_ARCHIVE" "$TMP_DIR/package"
  PACKAGE_DIR=$(select_package_dir "$TMP_DIR/package") || fail "downloaded package has unsupported layout"
}

validate_package() {
  [ -f "$PACKAGE_DIR/www/index.html" ] || fail "package does not contain www/index.html"
  [ -f "$PACKAGE_DIR/www/styles.css" ] || fail "package does not contain www/styles.css"
  [ -f "$PACKAGE_DIR/www/app.js" ] || fail "package does not contain www/app.js"
  [ -f "$PACKAGE_DIR/cgi-bin/mihui-update" ] || fail "package does not contain cgi-bin/mihui-update"
  [ -f "$PACKAGE_DIR/cgi-bin/mihui-service" ] || fail "package does not contain cgi-bin/mihui-service"
  [ -f "$PACKAGE_DIR/mihui_server.py" ] || fail "package does not contain mihui_server.py"
  [ -f "$PACKAGE_DIR/uninstall.sh" ] || fail "package does not contain uninstall.sh"
}

write_env_file() {
  cat > "$ENV_FILE" <<EOF
MIHUI_PORT=$SELECTED_PORT
MIHUI_RELEASE_URL="$RELEASE_URL"
MIHUI_DOWNLOAD_URLS="$DOWNLOAD_URLS"
MIHUI_MONITOR_LOG_PATH="$LOG_DIR/resource-monitor.jsonl"
MIHUI_PYTHON_BIN="$PYTHON_BIN"
MIHUI_INIT_SCRIPT="$INIT_SCRIPT"
EOF
}

write_init_script() {
  cat > "$INIT_SCRIPT" <<EOF
#!/bin/sh
MIHUI_INIT_OWNER="$APP_OWNER"
ENABLED=yes
APP_DIR="$INSTALL_DIR"
WWW_DIR="\$APP_DIR/www"
SERVER_PY="\$APP_DIR/mihui_server.py"
ENV_FILE="\$APP_DIR/mihui.env"
LOG_DIR="$LOG_DIR"
RUN_DIR="$RUN_DIR"
PID_FILE="$PID_FILE"
CHILD_PID_FILE="\$RUN_DIR/mihui-server.pid"
PYTHON_BIN="$PYTHON_BIN"
PORT="$SELECTED_PORT"
LOG_FILE="\$LOG_DIR/server.log"
RESTART_DELAY=5
SERVICE_SCRIPT="\${0##*/}"

[ -f /opt/etc/profile ] && . /opt/etc/profile
[ -f "\$ENV_FILE" ] && . "\$ENV_FILE"
[ -n "\${MIHUI_PORT:-}" ] && PORT="\$MIHUI_PORT"
[ -n "\${MIHUI_PYTHON_BIN:-}" ] && PYTHON_BIN="\$MIHUI_PYTHON_BIN"

pid_matches() (
  pid="\$1"
  expected="\$2"
  case "\$pid" in
    ''|*[!0-9]*) return 1 ;;
  esac
  kill -0 "\$pid" 2>/dev/null || return 1
  [ -r "/proc/\$pid/cmdline" ] || return 1
  command_line=\$(tr '\\000' '\\n' < "/proc/\$pid/cmdline" 2>/dev/null || true)
  if [ "\$expected" = "\$SERVER_PY" ]; then
    command_prefix="\$PYTHON_BIN
\$SERVER_PY"
  else
    executable=\${command_line%%'
'*}
    case "\$executable" in sh|/bin/sh|/opt/bin/sh) ;; *) return 1 ;; esac
    command_prefix="\$executable
\$0
supervise"
  fi
  case "\$command_line" in
    "\$command_prefix"|"\$command_prefix
"*) return 0 ;;
  esac
  return 1
)

pid_file_matches() {
  [ -f "\$1" ] || return 1
  pid_matches "\$(cat "\$1" 2>/dev/null || true)" "\$2"
}

process_pids() {
  for command_file in /proc/[0-9]*/cmdline; do
    process_pid=\${command_file#/proc/}
    process_pid=\${process_pid%/cmdline}
    pid_matches "\$process_pid" "\$1" && printf '%s\\n' "\$process_pid"
  done
}

is_running() {
  pid_file_matches "\$PID_FILE" "\$SERVICE_SCRIPT supervise"
}

server_is_running() {
  pid_file_matches "\$CHILD_PID_FILE" "\$SERVER_PY"
}

supervise() {
  child_pid=""

  stop_supervisor() {
    trap - TERM INT
    if [ -n "\${child_pid:-}" ] && kill -0 "\$child_pid" 2>/dev/null; then
      kill "\$child_pid" 2>/dev/null || true
    fi
    rm -f "\$CHILD_PID_FILE"
    exit 0
  }

  trap '' HUP
  trap stop_supervisor TERM INT

  while :; do
    "\$PYTHON_BIN" "\$SERVER_PY" --host 0.0.0.0 --port "\$PORT" --app-dir "\$APP_DIR" &
    child_pid=\$!
    echo "\$child_pid" > "\$CHILD_PID_FILE"
    wait "\$child_pid"
    exit_code=\$?
    child_pid=""
    rm -f "\$CHILD_PID_FILE"
    printf 'MihUI server exited with code %s; restarting in %s seconds\n' "\$exit_code" "\$RESTART_DELAY"
    sleep "\$RESTART_DELAY" &
    child_pid=\$!
    wait "\$child_pid" || true
    child_pid=""
  done
}

start() {
  [ "\$ENABLED" = "yes" ] || exit 0
  mkdir -p "\$LOG_DIR" "\$RUN_DIR"

  wait_left=30
  while { [ ! -f "\$WWW_DIR/index.html" ] || [ ! -f "\$SERVER_PY" ]; } && [ "\$wait_left" -gt 0 ]; do
    sleep 1
    wait_left=\$((wait_left - 1))
  done

  [ -f "\$WWW_DIR/index.html" ] || {
    printf 'MihUI www directory is not ready\n' >> "\$LOG_FILE"
    exit 1
  }
  [ -f "\$SERVER_PY" ] || {
    printf 'MihUI server is not ready\n' >> "\$LOG_FILE"
    exit 1
  }
  [ -x "\$PYTHON_BIN" ] || {
    printf 'python3 is not executable: %s\n' "\$PYTHON_BIN" >> "\$LOG_FILE"
    exit 1
  }

  if is_running && server_is_running; then
    exit 0
  fi
  stop

  if command -v nohup >/dev/null 2>&1; then
    nohup sh "\$0" supervise >> "\$LOG_FILE" 2>&1 &
  else
    printf 'nohup is missing, starting without nohup\n' >> "\$LOG_FILE"
    sh "\$0" supervise >> "\$LOG_FILE" 2>&1 &
  fi

  echo \$! > "\$PID_FILE"
  sleep 1
  { is_running && server_is_running; } || {
    stop
    printf 'MihUI server failed to start\n' >> "\$LOG_FILE"
    exit 1
  }
}

stop() {
  supervisor_pids=\$(process_pids "\$SERVICE_SCRIPT supervise")
  for supervisor_pid in \$supervisor_pids; do
    pid_matches "\$supervisor_pid" "\$SERVICE_SCRIPT supervise" && kill "\$supervisor_pid" 2>/dev/null || true
  done
  if [ -n "\$supervisor_pids" ]; then
    sleep 1
    for supervisor_pid in \$supervisor_pids; do
      pid_matches "\$supervisor_pid" "\$SERVICE_SCRIPT supervise" && kill -9 "\$supervisor_pid" 2>/dev/null || true
    done
  fi
  child_pids=\$(process_pids "\$SERVER_PY")
  for child_pid in \$child_pids; do
    pid_matches "\$child_pid" "\$SERVER_PY" && kill "\$child_pid" 2>/dev/null || true
  done
  if [ -n "\$child_pids" ]; then
    sleep 1
    for child_pid in \$child_pids; do
      pid_matches "\$child_pid" "\$SERVER_PY" && kill -9 "\$child_pid" 2>/dev/null || true
    done
  fi
  rm -f "\$PID_FILE" "\$CHILD_PID_FILE"
}

case "\${1:-start}" in
  start) start ;;
  stop) stop ;;
  restart) stop; start ;;
  supervise) supervise ;;
  status)
    if is_running && server_is_running; then
      echo "MihUI is running on port \$PORT"
    else
      echo "MihUI is stopped"
      exit 1
    fi
    ;;
  *) echo "Usage: \$0 {start|stop|restart|status}"; exit 2 ;;
esac
EOF
  chmod +x "$INIT_SCRIPT"
}

show_service_log() {
  log "MihUI service log: $LOG_DIR/server.log"
  if [ -f "$LOG_DIR/server.log" ]; then
    log "--- server.log ---"
    if command_exists tail; then
      tail -n 40 "$LOG_DIR/server.log"
    else
      cat "$LOG_DIR/server.log"
    fi
    log "--- end server.log ---"
  fi
}

assert_safe_init_target
prepare_package
validate_package
ensure_python

EXISTING_PORT=$(read_existing_port || true)
if [ -n "$EXISTING_PORT" ]; then
  SELECTED_PORT="$EXISTING_PORT"
else
  SELECTED_PORT=$(pick_free_port)
fi

mkdir -p "$INSTALL_DIR" "$INSTALL_DIR/www" "$INSTALL_DIR/bin" "$INIT_DIR" "$LOG_DIR" "$RUN_DIR"

if is_our_init_script "$INIT_SCRIPT"; then
  sh "$INIT_SCRIPT" stop || true
fi

rm -rf "$INSTALL_DIR/www"
mkdir -p "$INSTALL_DIR/www/cgi-bin"
cp -R "$PACKAGE_DIR/www/." "$INSTALL_DIR/www/"
cp -R "$PACKAGE_DIR/cgi-bin/." "$INSTALL_DIR/www/cgi-bin/"
cp "$PACKAGE_DIR/mihui_server.py" "$INSTALL_DIR/mihui_server.py"
cp "$PACKAGE_DIR/uninstall.sh" "$INSTALL_DIR/uninstall.sh"
if [ -d "$PACKAGE_DIR/bin" ]; then
  rm -rf "$INSTALL_DIR/bin"
  mkdir -p "$INSTALL_DIR/bin"
  cp -R "$PACKAGE_DIR/bin/." "$INSTALL_DIR/bin/"
fi
[ -f "$PACKAGE_DIR/VERSION" ] && cp "$PACKAGE_DIR/VERSION" "$INSTALL_DIR/VERSION"
chmod +x "$INSTALL_DIR/www/cgi-bin/mihui-update"
chmod +x "$INSTALL_DIR/uninstall.sh"
if [ -d "$INSTALL_DIR/bin" ]; then
  chmod +x "$INSTALL_DIR/bin"/* 2>/dev/null || true
fi

write_env_file
write_init_script
# The native SSH session may have ndmc access which the background service lacks.
"$PYTHON_BIN" "$INSTALL_DIR/mihui_server.py" --app-dir "$INSTALL_DIR" --setup-rci || true
if ! sh "$INIT_SCRIPT" restart; then
  show_service_log
  fail "MihUI files were installed, but service did not start"
fi

log "MihUI installed"
log "URL: http://<router-ip>:$SELECTED_PORT/"
log "Install dir: $INSTALL_DIR"
log "Logs: $LOG_DIR"
