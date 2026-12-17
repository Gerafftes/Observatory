#!/bin/sh
# Install only program/UI into an explicit prefix; never touches runtime stores.
set -eu
[ "$#" -eq 2 ] || { echo 'usage: stage.sh ABSOLUTE_PREFIX BUILT_BINARY' >&2; exit 64; }
prefix=$1
case "$prefix" in /*) ;; *) echo 'prefix must be absolute' >&2; exit 64;; esac
[ -x "$2" ] || { echo 'built binary must be executable' >&2; exit 66; }
source_root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
package="$prefix/libexec/bll-sensing-server"
# Refuse to overwrite an installation. Stage a new prefix for each upgrade.
[ ! -e "$package" ] && [ ! -e "$prefix/bin/bll-sensing-server" ] || { echo 'stage into a fresh prefix' >&2; exit 73; }
mkdir -p "$package" "$prefix/bin"
cp "$2" "$package/sensing-server.bin"
# Only install manifest-listed UI assets, even when staging a development tree.
while read -r digest file; do
    case "$file" in
        ui/*)
            case "/$file/" in */../*) exit 65 ;; esac
            [ ! -L "$source_root/$file" ] || exit 65
            mkdir -p "$package/${file%/*}"
            cp "$source_root/$file" "$package/$file"
            ;;
    esac
done < "$source_root/packaging/bll/INPUTS.sha256"
cp "$source_root/LICENSE" "$source_root/LICENSE.md" "$package/"
cp "$source_root/packaging/bll/launch.sh" "$package/launch.sh"
cp "$source_root/packaging/bll/SOURCE.json" "$package/SOURCE.json"
cp "$source_root/packaging/bll/README.md" "$package/README.md"
chmod -R a+rX "$package/ui"
chmod 644 "$package/SOURCE.json" "$package/README.md"
chmod 755 "$package/launch.sh" "$package/sensing-server.bin"
# A literal quoted path keeps spaces and apostrophes intact without eval.
escaped=$(printf '%s' "$package/launch.sh" | sed "s/'/'\\\\''/g")
printf '#!/bin/sh\nexec '\''%s'\'' "$@"\n' "$escaped" > "$prefix/bin/bll-sensing-server"
chmod 755 "$prefix/bin/bll-sensing-server"
