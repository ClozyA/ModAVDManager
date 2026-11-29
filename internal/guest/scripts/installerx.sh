#!/system/bin/sh
# ModAVD: replace the stock PackageInstaller with InstallerX-Revived in the instance's writable system overlay
# (ModAVD/ModAVD#294), run as root by modavd (internal/emu/installerx.go):
#   sh installerx.sh install|status|postboot <dir>
# <dir> holds want.txt ("<apk_sha256> <xml_sha256>") and, for install, InstallerXRevived.apk and
# privapp-permissions.xml. Each run ends with one line "RESULT <word>":
#   install:  installed | unchanged | not-writable | bad-file | failed
#   status:   installed | absent | outdated
#   postboot: ok | marked | absent | failed
# MODAVD_IX_ROOT prefixes every absolute path (tests only; unset in the guest).
R=${MODAVD_IX_ROOT:-}
ACT=$1
D=$2
PKG=com.rosan.installer.x.revived
APK_DIR=/system/priv-app/InstallerXRevived
APK_DST=$APK_DIR/InstallerXRevived.apk
XML_DIR=/system/etc/permissions
XML_DST=$XML_DIR/privapp-permissions-com.rosan.installer.x.revived.xml
NOTIFIED_MARKER=/data/local/tmp/modavd-installerx.notified

result() { echo "RESULT $1"; exit "${2:-0}"; }
sum() { sha256sum "$1" 2>/dev/null | cut -d' ' -f1; }

native_present() {
  [ -e "$R/system/priv-app/GooglePackageInstaller" ] || [ -e "$R/system/priv-app/PackageInstaller" ]
}

rollback_if_stock() {
  # If a stock PackageInstaller is still present on failure, remove our files so Android never boots with two installers.
  if native_present; then
    rm -rf "$R$APK_DIR" "$R$XML_DST" 2>/dev/null
    sync
  fi
}

read_want() {
  [ -f "$D/want.txt" ] || { echo "no $D/want.txt"; result failed 1; }
  read -r WANT_APK WANT_XML < "$D/want.txt"
  [ -n "$WANT_APK" ] && [ -n "$WANT_XML" ] || { echo "bad $D/want.txt"; result failed 1; }
}

check_state() {
  GOT_APK=$(sum "$R$APK_DST")
  GOT_XML=$(sum "$R$XML_DST")
  if [ "$GOT_APK" = "$WANT_APK" ] && [ "$GOT_XML" = "$WANT_XML" ] && ! native_present; then
    STATE=installed
  elif [ -z "$GOT_APK" ] && [ -z "$GOT_XML" ]; then
    STATE=absent
  else
    STATE=outdated
  fi
}

stage_copy() {
  src=$1
  dst=$2
  want=$3
  tmp="$dst.new"
  rm -f "$tmp" 2>/dev/null
  cp "$src" "$tmp" || return 1
  chown 0:0 "$tmp" || return 1
  chmod 644 "$tmp" || return 1
  chcon u:object_r:system_file:s0 "$tmp" || return 1
  got=$(sum "$tmp")
  [ "$got" = "$want" ] || { echo "copy hash mismatch for $dst: $got != $want"; rm -f "$tmp"; return 1; }
  return 0
}

case "$ACT" in
status)
  read_want
  check_state
  result "$STATE" 0
  ;;
install)
  read_want
  SRC_APK="$D/InstallerXRevived.apk"
  SRC_XML="$D/privapp-permissions.xml"
  [ "$(sum "$SRC_APK")" = "$WANT_APK" ] || { echo "bad staged apk"; result bad-file 1; }
  [ "$(sum "$SRC_XML")" = "$WANT_XML" ] || { echo "bad staged xml"; result bad-file 1; }
  check_state
  if [ "$STATE" = installed ]; then
    result unchanged 0
  fi
  remount >/dev/null 2>&1
  if ! touch "$R/system/.modavd-w" 2>/dev/null; then
    echo "/system is not writable"
    result not-writable 3
  fi
  rm -f "$R/system/.modavd-w"
  if [ ! -d "$R$APK_DIR" ]; then
    mkdir -p "$R$APK_DIR" || { echo "mkdir $APK_DIR failed"; result failed 1; }
    chown 0:0 "$R$APK_DIR" || { echo "chown $APK_DIR failed"; result failed 1; }
    chmod 755 "$R$APK_DIR" || { echo "chmod $APK_DIR failed"; result failed 1; }
    chcon u:object_r:system_file:s0 "$R$APK_DIR" || { echo "chcon $APK_DIR failed"; result failed 1; }
  fi
  if [ ! -d "$R$XML_DIR" ]; then
    mkdir -p "$R$XML_DIR" || { echo "mkdir $XML_DIR failed"; result failed 1; }
    chown 0:0 "$R$XML_DIR" || { echo "chown $XML_DIR failed"; result failed 1; }
    chmod 755 "$R$XML_DIR" || { echo "chmod $XML_DIR failed"; result failed 1; }
    chcon u:object_r:system_file:s0 "$R$XML_DIR" || { echo "chcon $XML_DIR failed"; result failed 1; }
  fi
  if ! stage_copy "$SRC_APK" "$R$APK_DST" "$WANT_APK"; then
    rm -f "$R$APK_DST.new" 2>/dev/null
    rollback_if_stock
    result failed 1
  fi
  if ! stage_copy "$SRC_XML" "$R$XML_DST" "$WANT_XML"; then
    rm -f "$R$APK_DST.new" "$R$XML_DST.new" 2>/dev/null
    rollback_if_stock
    result failed 1
  fi
  if ! mv "$R$XML_DST.new" "$R$XML_DST" || ! mv "$R$APK_DST.new" "$R$APK_DST"; then
    rm -f "$R$APK_DST.new" "$R$XML_DST.new" 2>/dev/null
    echo "atomic rename failed"
    rollback_if_stock
    result failed 1
  fi
  # Only remove stock installers after both new files are verified in place so a partial failure never leaves zero installers.
  if [ "$(sum "$R$APK_DST")" != "$WANT_APK" ] || [ "$(sum "$R$XML_DST")" != "$WANT_XML" ]; then
    echo "post-move hash check failed"
    rollback_if_stock
    result failed 1
  fi
  if ! rm -rf "$R/system/priv-app/GooglePackageInstaller" "$R/system/priv-app/PackageInstaller" || native_present; then
    echo "remove stock installer failed"
    rollback_if_stock
    result failed 1
  fi
  sync
  result installed 0
  ;;
postboot)
  p=$(pm path "$PKG" 2>/dev/null | tr -d '\r' | head -1)
  [ "$p" = "package:$APK_DST" ] || result absent 0
  if [ -e "$R$NOTIFIED_MARKER" ]; then
    result marked 0
  fi
  pm grant "$PKG" android.permission.POST_NOTIFICATIONS >/dev/null 2>&1 || result failed 1
  mkdir -p "$R/data/local/tmp" 2>/dev/null
  touch "$R$NOTIFIED_MARKER" 2>/dev/null && sync
  result ok 0
  ;;
*)
  echo "unknown action: $ACT"
  result failed 1
  ;;
esac
