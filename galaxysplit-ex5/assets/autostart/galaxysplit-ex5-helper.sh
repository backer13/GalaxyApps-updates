#!/system/bin/sh
set -eu
umask 077
PATH=/system/bin
export PATH
package=ru.galaxysplit.ex5test
tag=GalaxySplitEx5Init
trusted_apks='ec3ba20f41dc04f341bb44860fd6658fd45de05576864a4b782fad9de2d5e17f 059651fc501cafdfd0678358a497826cee21c77016702fd69c566e64bf707893 aa499de596a0deab1f2d04cf5727e05586e4a2f2a6404ffbf6ed8a7c4da24340 af38ff2aaf29705b6012b7b034daca171b58d00dcb8de6128443020846dde4c1'
if [ "$(id -u)" != 0 ] || [ "$(getprop ro.build.version.sdk)" != 30 ] ||
   [ "$(getprop ro.build.product)" != antora1000_p145_eu ]; then exit 1; fi

# Wait for the active profile and its private app data instead of assuming user 10.
remaining=180
while [ "$remaining" -gt 0 ]; do
    driver_user=$(am get-current-user 2>/dev/null || true)
    case "$driver_user" in ''|*[!0-9]*) driver_user= ;; esac
    if [ -n "$driver_user" ]; then
        token=$(run-as "$package" --user "$driver_user" cat files/helper-token 2>/dev/null || true)
        case "$token" in ''|*[!a-f0-9]*) ;; *) [ "${#token}" -ne 64 ] || break ;; esac
    fi
    sleep 3
    remaining=$((remaining - 3))
done
if [ "$remaining" -eq 0 ]; then log -t "$tag" "Active profile or GalaxySplit token not ready"; exit 1; fi
apk=$(pm path --user "$driver_user" "$package" | sed -n 's/^package:\(\/data\/app\/.*\/base\.apk\)$/\1/p')
uid=$(pm list packages -U --user "$driver_user" "$package" | sed -n 's/^package:ru\.galaxysplit\.ex5test uid:\([0-9]*\)$/\1/p')
case "$uid" in ''|*[!0-9]*) exit 1 ;; esac
if [ -z "$apk" ] || [ ! -f "$apk" ] || [ "$((uid / 100000))" != "$driver_user" ]; then
    log -t "$tag" "GalaxySplit package or UID unavailable"; exit 1
fi
digest=$(sha256sum "$apk"); digest=${digest%% *}
verified=no
for expected in $trusted_apks; do [ "$digest" != "$expected" ] || verified=yes; done
if [ "$verified" != yes ]; then log -t "$tag" "Unknown APK: update autostart using the matching installer"; exit 1; fi
log_dir=/data/misc/galaxysplit-ex5
mkdir -p "$log_dir"
chmod 0700 "$log_dir"
log -t "$tag" "Starting helper for Android user $driver_user"
CLASSPATH="$apk" exec app_process /system/bin "$package.helper.Helper" "$uid" "$driver_user" "$token" > "$log_dir/helper.log" 2>&1
