#!/system/bin/sh
set -eu
umask 077
mode=${1:-Status}
driver_user=${2:-$(am get-current-user)}
stage=${0%/*}
rc=/vendor/etc/init/galaxysplit-ex5.rc
worker=/vendor/etc/galaxysplit-ex5-helper.sh
trusted_workers='af90bd3e6f4d5bb36f5b4549db7833fc22f8047782dbc9418b04bb851ece6a67 929fc8afeccda715c6eacea1131aa391d044bb5b671a83e06f0bb7be0a38990f bb7852ec57720b9dc2ba0266e320bf5cd2f0bbccf17d20e651cd8174b0aa4cd6 b0e4632a80c0dd81a4ac9aec53847fcb89a388710859f287f0b0cb936925c4a3 12d329eab6d11ab6dd41d032b51581242c67c4712177b3e2b84a1d9ee612b33f f4bed2b97998e26fdba6cf7512baa6f960548736b99507a1597d3665d060898f'
trusted_rc='af7c37c0efb29a15231fbf7727ed196e45becc9416e0038902359ccb1beba30a'
if [ "$(id -u)" != 0 ] || [ "$(getprop ro.build.version.sdk)" != 30 ] ||
   [ "$(getprop ro.build.product)" != antora1000_p145_eu ]; then
    echo "Autostart requires existing root ADB on the supported EX5 Android 11 firmware" >&2; exit 1
fi
case "$driver_user" in ''|*[!0-9]*) echo 'Invalid Android user' >&2; exit 1 ;; esac
case "$mode" in Status|Enable|Disable) ;; *) exit 1 ;; esac

# Only replace/remove our exact known files, never foreign files or symlinks.
for file in "$rc" "$worker"; do
    if [ -e "$file" ] || [ -L "$file" ]; then
        if [ ! -f "$file" ] || [ -L "$file" ]; then echo "Unexpected file: $file" >&2; exit 1; fi
        digest=$(sha256sum "$file"); digest=${digest%% *}
        allowed=$trusted_workers; [ "$file" != "$rc" ] || allowed=$trusted_rc
        verified=no
        for expected in $allowed; do [ "$digest" != "$expected" ] || verified=yes; done
        if [ "$verified" != yes ]; then echo "Unknown existing startup file: $file" >&2; exit 1; fi
    fi
done
if ! awk '$5 == "/vendor" && / - overlay / {exists = 1} END {exit !exists}' /proc/1/mountinfo; then
    echo "No existing vendor overlay in Android init mount namespace; nothing changed" >&2; exit 1
fi
flags=$(awk '$5 == "/vendor" && / - overlay / {print $6}' /proc/self/mountinfo)
case "$flags" in rw,*) restore_read_only=no ;; ro,*) restore_read_only=yes ;; *) echo 'Unsupported vendor mount' >&2; exit 1 ;; esac
if [ "$mode" = Status ]; then
    echo "Autostart preflight OK; current user=$driver_user; service=$(getprop init.svc.galaxysplit_ex5_helper)"
    exit 0
fi
if [ "$mode" = Enable ]; then
    apk=$(pm path --user "$driver_user" ru.galaxysplit.ex5test | sed -n 's/^package:\(\/data\/app\/.*\/base\.apk\)$/\1/p')
    if [ -z "$apk" ] || [ ! -f "$apk" ]; then echo 'Install GalaxySplit EX5 first' >&2; exit 1; fi
    digest=$(sha256sum "$apk")
    if [ "${digest%% *}" != 'ec3ba20f41dc04f341bb44860fd6658fd45de05576864a4b782fad9de2d5e17f' ]; then echo 'Installed APK does not match this autostart installer' >&2; exit 1; fi
fi
cleanup() {
    result=$?
    trap - EXIT
    rm -f "$rc.new.$$" "$worker.new.$$"
    if [ "$restore_read_only" = yes ] && ! mount -o remount,ro /vendor; then
        echo 'Could not restore vendor overlay to read-only' >&2; exit 1
    fi
    exit "$result"
}
if [ "$restore_read_only" = yes ]; then mount -o remount,rw /vendor; fi
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
if [ "$mode" = Disable ]; then
    rm -f "$rc" "$worker"
    echo 'Autostart configuration removed; reboot to unload the init definition'
    exit 0
fi
for file in "$worker" "$rc"; do
    if cmp -s "$file" "$stage/${file##*/}"; then continue; fi
    temporary="$file.new.$$"
    cp "$stage/${file##*/}" "$temporary"
    chown 0:0 "$temporary"
    chmod 0644 "$temporary"
    restorecon "$temporary"
    mv "$temporary" "$file"
done
echo 'Autostart configured; reboot once to load the init service'
