# Installs Persnally for the current user on Windows and runs `persnally setup`.
# Needs neither Node nor npm.
#
#   irm https://persnally.com/install.ps1 | iex
#
# The app goes to %LOCALAPPDATA%\Programs\persnally. Run it again to upgrade.
# Your data in ~\.persnally is never touched. $env:PERSNALLY_VERSION picks a version.
# Source: https://github.com/persnally/persnally/blob/dev/web/public/install.ps1

& {
  $ErrorActionPreference = 'Stop'

  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
  $file = "persnally-win32-$arch.tar.gz"
  $releases = 'https://github.com/persnally/persnally/releases'
  $base = if ($env:PERSNALLY_DOWNLOAD_BASE) { $env:PERSNALLY_DOWNLOAD_BASE }
    elseif ($env:PERSNALLY_VERSION) { "$releases/download/v$($env:PERSNALLY_VERSION.TrimStart('v'))" }
    else { "$releases/latest/download" }

  $programs = Join-Path $env:LOCALAPPDATA 'Programs'
  $app = Join-Path $programs 'persnally'
  $bin = Join-Path $app 'bin'
  if ((Test-Path $app) -and -not (Test-Path "$app\build\src\cli.js")) {
    throw "$app exists and is not a Persnally install. Move it away first."
  }

  $tmp = Join-Path $programs "persnally-$([guid]::NewGuid().ToString('N'))"
  New-Item -ItemType Directory -Force $tmp | Out-Null
  try {
    Write-Host "Downloading Persnally ($arch), about 50 MB..."
    foreach ($name in 'SHA256SUMS', $file) {
      # A bar for a person; silence for an agent's or CI's log.
      $quiet = if ($name -eq $file -and -not [Console]::IsErrorRedirected -and -not $env:CI) { '--progress-bar' } else { '-sS' }
      curl.exe -fL $quiet --retry 2 -o "$tmp\$name" "$base/$name"
      if ($LASTEXITCODE) { throw "Could not download $name from $base" }
    }
    $line = Get-Content "$tmp\SHA256SUMS" | Where-Object { ($_ -split '\s+')[1] -eq $file }
    $want = if ($line) { ($line -split '\s+')[0] }
    if (-not $want -or (Get-FileHash "$tmp\$file" -Algorithm SHA256).Hash -ne $want) {
      throw "$file does not match its checksum. Nothing was installed."
    }

    & "$env:SystemRoot\System32\tar.exe" -xzf "$tmp\$file" -C $tmp
    if ($LASTEXITCODE) { throw "Could not unpack $file" }
    $new = "$tmp\persnally"
    $installed = & "$new\runtime\node.exe" "$new\build\src\cli.js" --version
    if ($LASTEXITCODE) { throw 'The download does not run on this machine. Nothing was installed.' }

    # .cmd for PowerShell and cmd, the bare name for Git Bash, which is what
    # runs Claude Code's hooks.
    New-Item -ItemType Directory "$new\bin" | Out-Null
    $bins = @{ 'persnally' = 'cli.js'; 'persnallyd' = 'cli.js'; 'persnally-mcp' = 'mcp/index.js' }
    foreach ($name in $bins.Keys) {
      $js = $bins[$name]
      [IO.File]::WriteAllText("$new\bin\$name.cmd", "@`"%~dp0..\runtime\node.exe`" `"%~dp0..\build\src\$($js.Replace('/', '\'))`" %*`r`n")
      [IO.File]::WriteAllText("$new\bin\$name", "#!/bin/sh`nd=`"`$(dirname `"`$0`")/..`"`nexec `"`$d/runtime/node.exe`" `"`$d/build/src/$js`" `"`$@`"`n")
    }

    $upgrade = Test-Path $app
    $data = if ($env:PERSNALLY_DIR) { $env:PERSNALLY_DIR } else { Join-Path $HOME '.persnally' }
    $running = $upgrade -and (Test-Path "$data\daemon.pid")
    $port = if (Test-Path "$data\daemon.port") { '--port', (Get-Content "$data\daemon.port") } else { @() }
    if ($upgrade) {
      # Windows will not move a folder while a program in it is running.
      if ($running) { & "$bin\persnally.cmd" stop | Out-Null }
      try { Move-Item $app "$tmp\previous" }
      catch {
        if ($running) { & "$bin\persnally.cmd" start @port | Out-Null }
        throw 'Persnally is in use. Close your AI apps, then run this again.'
      }
    }
    try { Move-Item $new $app }
    catch {
      if ($upgrade) { Move-Item "$tmp\previous" $app }
      if ($running) { & "$bin\persnally.cmd" start @port | Out-Null }
      throw
    }
    Write-Host "Persnally $installed is installed."
    if ($running) { & "$bin\persnally.cmd" start @port }

    $path = [Environment]::GetEnvironmentVariable('Path', 'User')
    if (($path -split ';') -notcontains $bin) {
      [Environment]::SetEnvironmentVariable('Path', "$bin;$path", 'User')
    }
    $other = (Get-Command persnally -ErrorAction SilentlyContinue).Source
    if (($env:Path -split ';') -notcontains $bin) { $env:Path = "$bin;$env:Path" }

    if ($other -and -not $other.StartsWith($app)) {
      Write-Host "`nAn older copy is at $other. Remove it and move your AI apps to this one:"
      Write-Host '  npm uninstall -g persnally'
      Write-Host '  persnally connect --all; persnally restart'
    } elseif (-not $upgrade) {
      # An agent or CI has no console to answer in and runs setup itself.
      if ([Environment]::UserInteractive -and -not [Console]::IsInputRedirected -and -not $env:CI) { & "$bin\persnally.cmd" setup }
      else { Write-Host "`nNext: persnally setup" }
    }
  } finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  }
}
