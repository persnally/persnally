#!/bin/sh
# Installs Persnally for the current user and runs `persnally setup`.
# Needs neither Node nor npm.
#
#   curl -fsSL https://persnally.com/install.sh | bash
#   curl -fsSL https://persnally.com/install.sh | bash -s 3.4.0    a specific version
#
# The app goes to ~/.local/share/persnally and its commands to ~/.local/bin.
# Run it again to upgrade. Your data in ~/.persnally is never touched.
# Source: https://github.com/persnally/persnally/blob/dev/web/public/install.sh

set -eu

fail() { echo "persnally: $*" >&2; exit 1; }

fetch() { # url, file, [progress]
  if command -v curl >/dev/null 2>&1; then
    # A bar for a person; silence for an agent's or CI's log.
    if [ -n "${3:-}" ] && [ -t 2 ]; then curl -fL --progress-bar --retry 2 -o "$2" "$1"
    else curl -fsSL --retry 2 -o "$2" "$1"
    fi
  elif command -v wget >/dev/null 2>&1; then wget -q -O "$2" "$1"
  else fail "curl or wget is needed to download"
  fi
}

sha256() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

# Everything runs from main, called on the last line, so a download cut off
# halfway executes nothing.
main() {
  version="${1:-latest}"

  if [ "$(id -u)" -eq 0 ] && [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
    fail "run this without sudo — it installs into your own home directory"
  fi

  case "$(uname -s)" in
    Darwin) os=darwin ;;
    Linux) os=linux ;;
    *) fail "this installer covers macOS and Linux. On Windows, run in PowerShell: irm https://persnally.com/install.ps1 | iex" ;;
  esac
  case "$(uname -m)" in
    x86_64|amd64) arch=x64 ;;
    arm64|aarch64) arch=arm64 ;;
    *) fail "no build for $(uname -m)" ;;
  esac
  # A shell running under Rosetta reports x86_64 on an Apple silicon Mac.
  if [ "$os" = darwin ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || true)" = 1 ]; then arch=arm64; fi

  case "$version" in
    latest) base="https://github.com/persnally/persnally/releases/latest/download" ;;
    v*) base="https://github.com/persnally/persnally/releases/download/$version" ;;
    *) base="https://github.com/persnally/persnally/releases/download/v$version" ;;
  esac
  base="${PERSNALLY_DOWNLOAD_BASE:-$base}"

  app="$HOME/.local/share/persnally"
  bin="$HOME/.local/bin"
  file="persnally-$os-$arch.tar.gz"
  if [ -e "$app" ] && [ ! -f "$app/build/src/cli.js" ]; then
    fail "$app exists and is not a Persnally install — move it away first"
  fi

  mkdir -p "$(dirname "$app")" "$bin"
  # Beside the target, so the final move is a rename and never a half copy.
  tmp="$(mktemp -d "$app.XXXXXX")"
  trap 'rm -rf "$tmp"' EXIT
  trap 'exit 1' INT TERM

  echo "Downloading Persnally ($version, $os-$arch), about 50 MB…"
  fetch "$base/SHA256SUMS" "$tmp/SHA256SUMS" || fail "no download found at $base"
  fetch "$base/$file" "$tmp/$file" progress || fail "could not download $file"
  want="$(awk -v f="$file" '$2 == f { print $1 }' "$tmp/SHA256SUMS")"
  [ -n "$want" ] || fail "$file is not listed in SHA256SUMS"
  [ "$(sha256 "$tmp/$file")" = "$want" ] || fail "$file does not match its checksum — nothing was installed"

  tar -xzf "$tmp/$file" -C "$tmp"
  installed="$("$tmp/persnally/runtime/node" "$tmp/persnally/build/src/cli.js" --version)" \
    || fail "the download does not run on this machine (Alpine and other musl systems have no build yet) — nothing was installed"

  upgrade=no
  if [ -e "$app" ]; then upgrade=yes; mv "$app" "$tmp/previous"; fi
  mv "$tmp/persnally" "$app" || { [ "$upgrade" = no ] || mv "$tmp/previous" "$app"; fail "could not write $app"; }

  for pair in persnally:cli.js persnallyd:cli.js persnally-mcp:mcp/index.js; do
    name="${pair%%:*}"
    printf '#!/bin/sh\nexec "%s/runtime/node" "%s/build/src/%s" "$@"\n' "$app" "$app" "${pair#*:}" > "$tmp/$name"
    chmod 755 "$tmp/$name"
    # Moved, not written in place: an npm install under ~/.local leaves a
    # symlink here, and writing through it would overwrite npm's file.
    mv -f "$tmp/$name" "$bin/$name"
  done

  echo "Persnally $installed is installed."

  # The running daemon is still the old build until it restarts.
  if [ "$upgrade" = yes ] && [ -f "${PERSNALLY_DIR:-$HOME/.persnally}/daemon.pid" ]; then
    "$bin/persnally" restart || echo "Restart it yourself: persnally restart"
  fi

  other="$(command -v persnally 2>/dev/null || true)"
  if [ -n "$other" ] && [ "$other" != "$bin/persnally" ]; then
    echo
    echo "An older copy at $other still comes first. Remove it and move your AI apps to this one:"
    echo "  npm uninstall -g persnally"
    echo "  $bin/persnally connect --all && $bin/persnally restart"
  elif [ "$upgrade" = no ]; then
    echo
    # stdin is this script when piped into a shell, so setup reads its answers
    # from the terminal. An agent or CI has none and runs setup itself.
    if [ -t 1 ] && (: < /dev/tty) 2>/dev/null; then
      "$bin/persnally" setup < /dev/tty || echo "Setup stopped. Run it again any time: $bin/persnally setup"
    else
      echo "Next: $bin/persnally setup"
    fi
  fi

  case ":$PATH:" in
    *":$bin:"*) ;;
    *)
      case "${SHELL:-}" in
        */zsh) rc="$HOME/.zshrc" ;;
        */bash) if [ "$os" = darwin ]; then rc="$HOME/.bash_profile"; else rc="$HOME/.bashrc"; fi ;;
        *) rc="$HOME/.profile" ;;
      esac
      echo
      echo "$bin is not on your PATH yet. Add it, then open a new terminal:"
      echo "  echo 'export PATH=\"\$HOME/.local/bin:\$PATH\"' >> $rc"
      ;;
  esac
}

main "$@"
