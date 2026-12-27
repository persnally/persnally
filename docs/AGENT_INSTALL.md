# Installing Persnally (for an AI agent)

You are setting Persnally up on behalf of the user. Work through this top to
bottom. Every command is non-interactive and safe to run unattended.

Persnally builds a model of the user from their own AI history, on their
machine, and serves it to AI clients over MCP. Extraction runs fully offline with
Ollama, or through the user's own key; nothing leaves the machine except text sent
to the model they configured, during import.

## 1. Install

macOS and Linux:

```bash
curl -fsSL https://persnally.com/install.sh | bash
export PATH="$HOME/.local/bin:$PATH"
persnally --version
```

Windows, in PowerShell:

```powershell
irm https://persnally.com/install.ps1 | iex
persnally --version
```

It carries its own runtime, so Node and npm are not needed. It installs into the
user's home directory; do **not** run it with `sudo`. If your shell does not keep
its environment between commands, repeat the `export` line each time.

If the installer says `~/.local/bin` is not on the PATH, pass on the line it
prints: the user needs it to run `persnally` in their own terminal. If it reports
an older copy from npm, tell the user the commands it prints; do not uninstall
anything without asking.

## 2. Choose an extraction engine

Conversation import needs a model. This step **decides** which one; step 3 runs
setup once with that decision. Do not run setup here.

Pick the first row that applies, and **do not ask the user to choose unless none
apply**:

| Situation | Do this | `ENGINE` |
|---|---|---|
| `ANTHROPIC_API_KEY` already in the environment | nothing — setup uses it. Do **not** run `config set-key`. | `anthropic` |
| The user supplies a key now | pipe it in — see below | `anthropic` |
| Ollama is running (probe below) | nothing | `ollama` |
| None of the above | nothing | `none` |

`ENGINE` is a bare value. Step 3 supplies the `--engine` itself, and passing the
flag twice is rejected.

Probe Ollama with a bounded request that fails on a non-2xx response — an
unrelated service on that port, or a stalled one, must not hang an unattended
install or be mistaken for Ollama:

```bash
curl --fail --silent --show-error --max-time 2 http://127.0.0.1:11434/api/tags
```

Treat it as available only if that exits 0 **and** the body is Ollama JSON
containing a `models` array.

**If the user supplies a key, never put it in the command line.** Arguments are
visible in `ps` and land in shell history — and in your own transcript, since
you would be the one writing the command. Pipe it instead:

```bash
printf '%s' "$THEIR_KEY" | persnally config set-key
```

Better still, let the user run that themselves. Never run `config set-key` with
a placeholder: `sk-ant-…` passes the CLI's prefix check and would store an
invalid key that fails much later at import, far from the cause.

`--engine` is honoured strictly and never falls back. `--engine ollama` will not
quietly use an Anthropic key that happens to be set, and `--engine anthropic`
fails outright if no key is configured rather than sending data to a different
engine than the one requested.

## 3. Run setup — once

```bash
persnally setup --yes --engine ENGINE     # ENGINE from step 2: anthropic | ollama | none
```

This starts the daemon, imports what it finds (Claude/ChatGPT exports in
`~/Downloads`, Claude Code transcripts, git repos under `~/Projects`), connects
installed AI clients, and prints a dashboard URL. It is idempotent — re-running
does not duplicate data — but run it **once**, with the engine flag, rather than
running it again without one and dropping the choice.

**With `--engine none` this is expected, not a failure:** git history and
writing-style analysis import fully offline; conversation import and profile
synthesis are *both* deferred until an engine exists. `persnally show` will list
interests from git activity but there will be no profile. Re-running setup later
with an engine picks up exactly what was skipped.

**Richer result:** if the user has not exported their Claude/ChatGPT history,
tell them it roughly doubles what Persnally can learn:
claude.ai or chatgpt.com → Settings → Data export → save the zip to
`~/Downloads` → re-run `persnally setup --yes`. Do not block on this.

## 4. Connect their AI clients

```bash
persnally connect --all
```

Configures every installed client: `claude-code`, `claude-desktop`, `cursor`,
`codex`, `gemini-cli`, `windsurf`, `zed`, `vscode`. Clients that are not
installed are skipped, not created. Tell the user to **restart any client that
was already running** — it reads its MCP config at launch.

**ChatGPT (chatgpt.com) cannot be connected.** Its connectors require a public
HTTPS MCP endpoint; Persnally is loopback-only by design. The user's ChatGPT
*history* still imports. Say this plainly if asked, rather than trying to make
it work.

## 5. Verify

```bash
persnally doctor
```

Exit code 0 = healthy or warnings only; 1 = something is broken. Each finding
prints a `→` line with the exact command that fixes it — run it, then re-run
`persnally doctor`.

`--json` gives machine-readable output if you would rather branch on fields
than parse text.

Then confirm there is actually something there:

```bash
persnally show
```

Empty output after a successful setup means no history was found — not a
failure of the install. Point the user at step 3's export instructions.

## Failure modes and what they mean

| Symptom | Cause | Action |
|---|---|---|
| `permission denied` running any command | install lost its executable bit | `persnally doctor` prints the exact `chmod` |
| `doctor` says daemon version ≠ CLI version | upgraded on disk, old process still running | `persnally restart` |
| `doctor` says capture stopped | hook missing or daemon was down | `persnally connect claude-code && persnally restart` |
| Setup reports sources "skipped", and no profile | no extraction engine — expected under `--engine none` | only act if the user wanted one: step 2, then re-run setup with that flag |
| Client shows no Persnally tools | client not restarted since connect | restart the client |

## Do not

- Run anything with `sudo`.
- Modify files under `~/.persnally` directly — it is an append-only event store
  with derived views; hand-editing corrupts provenance.
- Send the user's data anywhere. Import calls only the model the user
  configured; there is no Persnally cloud.
- Claim setup succeeded without running `persnally doctor`.

## Reporting back

Tell the user, briefly:
- what was imported (`persnally show` — top interests)
- which clients were connected, and that they need restarting
- the dashboard URL from setup, so they can see and delete anything
- anything `doctor` still flags
