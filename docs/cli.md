# The command line

`scmjs` is scmJS in a terminal. It opens and writes maps with the editor's own code, so
the editor and the command always agree about a map. Use it to look inside maps and
replays, run Check Map in CI, keep maps in git, run a map's triggers in the game, share a
map, keep a mod as text, and build plugins and bots.

![The overview scmjs prints when run with no command](images/cli-overview.webp)

*`scmjs` on its own: the commands, grouped by what they work on.*

## Getting started

There are three ways to install `scmjs`. Each gives you the same command at the same
version, so pick the one that suits your computer:

- **A package manager**: Homebrew, Scoop or winget. Nothing else needs installing, and it
  updates with the rest of your software.
- **npm**, if you already have Node.js 22.12 or newer.
- **A download** from the releases page, if you use neither.

### Installing

With Homebrew, on macOS or Linux:

```sh
brew install scm-js/tap/scmjs
```

With Scoop or winget, on Windows:

```sh
scoop bucket add scm-js https://github.com/scm-js/scoop-bucket
scoop install scmjs
```

```sh
winget install scm-js.scmjs
```

winget does not list scmjs yet: its first version is waiting for review. Until it does,
use Scoop or the download.

With npm:

```sh
npm install -g @scm-js/cli
```

To try it without installing anything, run it through `npx`, which fetches it the first
time. Every command in this guide then starts with `npx @scm-js/cli` instead of `scmjs`:

```sh
npx @scm-js/cli info "(2)Ridge.scx"
```

Without a package manager or Node, [download the program](#downloading-the-program).

Then check it works. `scmjs about` prints the version and how this copy was installed:

```sh
scmjs about
```

However it is installed, `scmjs` runs every command, and the package manager and download
versions bring their own copy of Node. The one thing they leave out is TypeScript, which
`map build` and plugins written in TypeScript need. Install it with npm, either in the
map's project (`npm install typescript@6`) or globally. `scmjs` looks in both places, and
[`scmjs doctor`](#checking-your-setup) says whether it found it.

A map's script compiles with TypeScript 6 only. TypeScript 7 is a different kind of
program that `scmjs` cannot drive, and TypeScript 5 refuses the settings a script is
checked with. `scmjs` skips either one, and `doctor` reports it as "too new" or "too old".
The [extension for Claude Desktop](ai-tools.md) carries its own copy.

### A first look

Five commands show most of what `scmjs` is for. They are run here on `ums.scx`, a small
scenario with three triggers.

`scmjs info` says what a file holds, whether it is a map, a replay or a built bot:

```
$ scmjs info ums.scx
Test Scenario
Triggers, a briefing, locations, a sound and unit settings.

  Map        64 × 64 · Badlands · Brood War 1.04
  File       ums.scx · 5.9 KB
  Players    2 slots used · 2 start locations
  Units      21 (14 neutral)
  Resources  12 mineral fields (18,000) · 2 geysers (10,000)
  Triggers   3 (3 conditions, 8 actions) · briefing 1 trigger
  Objects    3 locations · 0 doodads · 2 sprites
  Strings    20 of 20 · 1 sound
  Check      ▲ 1 warning
  …
```

`scmjs map check` runs the editor's Check Map over as many maps as you name. It exits with
1 when a map has errors, so a build can stop on it:

```
$ scmjs map check ums.scx melee.scx
ums.scx  ▲ 1 warning
  ▲ Nothing makes Player 1 lose: no Defeat, and no Victory or Draw for another player. A scenario
    does not end when a player's units are gone. · Triggers

melee.scx  ✔ no problems

✔ 2 maps checked, none failed
```

`scmjs map preview` draws the map in the terminal, or writes a PNG, with the graphics of
your own copy of StarCraft:

```sh
scmjs map preview ums.scx
scmjs map preview ums.scx --out ums.png
```

`scmjs map diff` says what changed between two versions of a map, in a map maker's terms:

```
$ scmjs map diff ums.scx ums-2.scx
ums.scx → ums-2.scx

Map
  ~ Name           Test Scenario → Test Scenario 2

Strings ~1
  ~ 1  Test Scenario → Test Scenario 2

Sections
  ~ STR   355 B → 357 B
```

`scmjs map trace` runs the map's triggers in the game itself, with nobody playing, and
says which fired and which never did:

```
$ scmjs map trace ums.scx
✔ ums.scx: 3 triggers · 2,400 frames (1:40 of play) · 78 passes · 1 fired · 2 never · 2.3 s

  #  Fired  First  Last  Players  Trigger
  1  1      2      2     P1       Always() → Display Text Message(Always Display, "Hold the base."); …
  2  0      –      –     P1       Bring("Player 1", "Terran Marine", "Middle", At least, 1) → …
  3  0      –      –     P1       Switch("Alarm raised", set) → Victory()

  Never fired (2 of 3)
  ▸ #2  Bring("Player 1", "Terran Marine", "Middle", At least, 1) → …
      Bring (condition 1) was the last to fail, at frame 2,389
  ▸ #3  Switch("Alarm raised", set) → Victory()
      Switch (condition 1) was the last to fail, at frame 2,389
```

The first, second and fourth commands need nothing else installed. The picture and the
trace read your copy of StarCraft, and the trace fetches the game engine the first time
([Commands that need StarCraft](#commands-that-need-starcraft)).

Where to go from here:

| To | Read |
| --- | --- |
| Read, check, search or draw a map | [Looking inside a map](#looking-inside-a-map) |
| Make a blank map, or a melee map from a seed | [Making a map](#making-a-map) |
| Rename, resize or shrink a map, or edit its triggers as text | [Changing a map](#changing-a-map) |
| Keep maps in git, with diffs, merges and a check on every push | [Maps in git](#maps-in-git) |
| Find out which triggers fire, and write tests for them | [Triggers in the game](#triggers-in-the-game) |
| See whether a melee map is fair to every start | [Melee maps: layout and balance](#melee-maps-layout-and-balance) |
| Read, watch or export a replay | [Replays](#replays) |
| Unpack, check, pack or play a mod | [Mods](#mods) |
| Send someone a link to a map or a replay | [Sharing from the terminal](#sharing-from-the-terminal) |
| Build a bot and play it | [Bots](#bots) |
| Have an AI tool work on your maps | [AI tools](#ai-tools) |
| Write a plugin, or set up TrigScript in your text editor | [For developers](#for-developers) |

### Cheat sheet

```sh
scmjs info map.scx                              # what the map holds
scmjs map check maps/*.scx --strict             # fail on errors and warnings
scmjs map check maps/*.scx --baseline --strict  # fail only on findings not in .scmjs-baseline.json
scmjs map preview map.scx --out map.png         # a picture
scmjs map find "Marine" maps/*.scx              # search
scmjs map triggers edit map.scx                 # triggers in your text editor
scmjs map open map.scx --live                   # in the editor, linked: commands change it there
scmjs map diff --rev HEAD~1 map.scx --picture   # what the last commit changed, and where
scmjs map log map.scx                           # the map's history, in the map's terms
scmjs map blame map.scx                         # who last changed each trigger
scmjs map generate "(2)Duel.scx" --seed 7       # a melee map to play
scmjs map terrain map.scx                       # the terrains, and the map as a grid of letters
scmjs map edit map.scx --edits edits.json       # paint terrain, place doodads and units from a list
scmjs map blends palettes/ --out blends.png     # the hand-made terrain in other maps, to lay in yours
scmjs map analyze map.scx --out layout.png      # starts, naturals, walks and chokes, in a second
scmjs map balance map.scx --bots mybot.scmbot   # is every start fair? games from each
scmjs map optimize map.scx --dry-run            # what would make the map smaller
scmjs map trace map.scx                         # which triggers fire in the game
scmjs map test map.scx                          # run map.tests.json in the game
scmjs map test map.scx --clips                  # and a GIF of each failed scenario's end
scmjs map test map.scx --show                   # and what each game did: lines shown, triggers fired
scmjs map script import map.scx script/         # put a TrigScript script's files into the map
scmjs map trace --replay bug.rep --order        # which triggers fired in a played game, and when
scmjs map coverage map.scx replays/             # which triggers never fired in any of those games
scmjs replay watch game.rep                     # a replay in the terminal
scmjs map heatmap map.scx replays/ --out h.png  # where units died in those games
scmjs replay export game.rep --to 0:30          # its first half minute, as game.webm
scmjs map share map.scx --qr                    # a link, and a code for a phone
scmjs library                                   # your maps and replays on scmjs.dev, with their links
scmjs replay info https://scmjs.dev/replay/…    # any command reads a link as a file
scmjs replay sync --watch                       # each game's replay to your account as it is saved
scmjs init                                      # this folder of maps, ready for git
scmjs map unpack map.scx --text                 # the map as text files, to keep in git
scmjs mod unpack MyMod.mpq mymod                # a mod as text and pictures; mod pack puts it back
scmjs bot run mybot.js map.scx                  # a bot against the game's computers
```

### The commands

`scmjs` on its own, or `scmjs --help`, prints the overview pictured at the top of this
guide. Most commands sit under a noun: `map`, `replay`, `mod`, `plugin`, `bot`, `library`
and `account`. `scmjs map` (or `scmjs map --help`) lists the map commands, grouped by task
much as this guide's chapters are, and every command has its own `--help` with its options
and examples; `scmjs help map diff` is the same as `scmjs map diff --help`. The overview's
last group names the commands it has no row for: `about`, `completion`, `init`, `login`,
`logout` and `lsp`. The [command reference](#command-reference) lists them all on one
page.

A command that takes several files takes as many as you name, so a shell pattern works:

```sh
scmjs map check maps/*.scx
```

If a file cannot be read, the command reports it and carries on with the others. The
Windows Command Prompt and PowerShell do not expand `*.scx` for a program, so there you
name the files.

## Your setup

This part covers what a few commands need beyond `scmjs` itself, and how to keep `scmjs`
up to date.

### Downloading the program

Each release has `scmjs` as a single program with Node inside it:

| System | Download |
| --- | --- |
| Windows (x64) | [scmjs-cli-windows-x64.zip](https://scmjs.dev/download/scmjs-cli-windows-x64.zip) |
| macOS (Apple silicon) | [scmjs-cli-macos-arm64.tar.gz](https://scmjs.dev/download/scmjs-cli-macos-arm64.tar.gz) |
| macOS (Intel) | [scmjs-cli-macos-x64.tar.gz](https://scmjs.dev/download/scmjs-cli-macos-x64.tar.gz) |
| Linux (x64) | [scmjs-cli-linux-x64.tar.gz](https://scmjs.dev/download/scmjs-cli-linux-x64.tar.gz) |

Each archive holds `scmjs` (`scmjs.exe` on Windows) and the licences of what is inside it.
Put the program in a folder on your PATH so that `scmjs` works from any folder.

On Windows, make a folder such as `C:\Tools`, unpack `scmjs.exe` into it, and add the
folder to your Path under Settings ▸ System ▸ About ▸ Advanced system settings ▸
Environment Variables.

On macOS and Linux, download and unpack it in one step, using the file name for your
system from the table:

```sh
curl -L https://scmjs.dev/download/scmjs-cli-linux-x64.tar.gz | tar -xz scmjs
sudo mv scmjs /usr/local/bin/
```

The programs are not code-signed yet, so the first run of a copy downloaded in a browser
may be stopped:

- Windows shows SmartScreen's "Windows protected your PC". Choose **More info**, then
  **Run anyway**.
- macOS says "the developer cannot be verified". Allow it under System Settings ▸ Privacy
  & Security, or clear the flag once in Terminal with
  `xattr -d com.apple.quarantine scmjs`. A copy fetched with `curl`, as above, is not
  stopped.

To check a download, the release's `SHA256SUMS` file lists each file's checksum.
`sha256sum -c SHA256SUMS --ignore-missing` (`shasum -a 256 -c SHA256SUMS` on macOS) checks
the files you downloaded against it.

### Checking your setup

Most commands need nothing more than the command itself. A few need more: TypeScript,
Docker, or your copy of StarCraft. `scmjs doctor` says what this computer has, what each
thing is for, and the command that installs what is missing. It ends with the commands
that cannot run yet and the one thing each lacks.

```
scmjs 0.13.3 · the newest · Node v24.13.0 · linux x64

  Tools
  ✔ TypeScript   6.0.3          ~/maps/node_modules/typescript
  ▲ Docker       not found
      scmjs bot new|init|build run the bot toolchain in it.
      https://docs.docker.com/get-docker/
  ✔ Browser      chromium       /usr/bin/chromium
  ✔ ffmpeg       6.1.1 · ffmpeg
  ✔ Desktop app  scmJS.exe      /mnt/c/Users/you/AppData/Local/Programs/scmJS/scmJS.exe
  · Claude Code  scmjs mcp not added
      claude mcp add scmjs -- npx -y @scm-js/cli mcp
  · scmjs.dev    not signed in
      scmjs login

  The game
  ✔ StarCraft    Remastered     /mnt/c/Program Files (x86)/StarCraft
  ✔ Game engine  1248410ad2a0   ~/.cache/scmjs/engine

  Not ready
  ✖ bot new|build  Docker not found
```

What it looks for:

| Line | Needed by |
| --- | --- |
| TypeScript | `map build`, and `map run` or `plugin dev` with a plugin written in TypeScript |
| Docker | `bot new`, `bot init`, `bot build` and `bot update` |
| Desktop app | `map open` and `replay open`, which use the browser without it |
| Claude Code | `scmjs mcp`, when you use it from Claude Code |
| scmjs.dev | `share`, `map share` and `replay share`; `map play` signs in on the play page instead |
| Browser | `replay export` and `map test --clips`, which draw their clips in Chrome, Chromium or Edge |
| ffmpeg | `replay export` to an `.mp4`; a `.webm` or a `.gif` does without it |
| StarCraft | `map preview`, `map analyze`, `map generate` and every command that runs the game |
| Game engine | `map trace`, `map cost`, `map coverage`, `map rush`, `map test`, `map heatmap`, `map balance`, `replay watch`, `replay export`, `bot run`, `bot ladder` |

A dot instead of a tick means the thing is missing but nothing is wrong: ffmpeg, the
desktop app, Claude Code and a scmjs.dev sign-in are all optional. Only a missing thing
has lines under it: what it is for and how to get it. The Claude Code line looks for
`scmjs mcp` among the servers Claude Code knows, for every folder or for this one, and
says so when Claude Code is not installed.

The game engine line names the engine's build. Each command that plays the game drives the
engine with a runner of its own. An engine fetched before the play page added a runner
does not have that runner, so the line lists the runners it has. The next command that
needs a missing runner fetches it. Until anything is fetched, the line says "not fetched
yet".

The first line says which kind of `scmjs` this is. The npm package shows only its version;
the single program adds "single executable" and the package manager it came from. `--json`
prints the checks, how this copy was installed and the list of ready commands as JSON.
`doctor` changes nothing. It exits with 1 only when Node itself is too old, which cannot
happen with the single program, since it carries its own Node.

### Commands that need StarCraft

`map preview` draws a map with the game's graphics, `map analyze` reads which ground is
walkable from the game's tilesets, and `map generate` lays its ground with them.
`map terrain` and `map doodads` read a map's terrain and doodads from the tileset, and
`map edit` paints terrain and places doodads with it (on [a map linked to the
editor](#keeping-a-map-linked-to-the-editor), with the editor's own game data instead).
`map set --settings` fills in a unit's, upgrade's or technology's numbers from the game's
tables. `map run` gives a plugin the game's data when a copy is there, and runs without it
when there is none. `map trace`, `map cost`, `map coverage`, `map rush`, `map test`,
`map heatmap`, `map balance`, `replay watch`, `replay export`, `bot run` and `bot ladder`
run the game itself. They need two things on your computer:

- Your copy of StarCraft, Remastered or 1.16.1. The commands look for it in the usual
  places; if yours is elsewhere, name its folder with `--starcraft <folder>` or the
  `SCMJS_STARCRAFT` setting. When `SCMJS_STARCRAFT` names a folder that is not a copy of
  the game, the command tells you, and names the copy it used instead. A 1.16.1 folder
  holds `StarDat.mpq`, `BrooDat.mpq` and `patch_rt.mpq`. Without the patch, the two
  archives hold the game's tables as they were before its patches. The commands that run
  the game refuse such a folder; the others draw the terrain but leave out what comes from
  those tables (unit sizes, walking speeds). `scmjs` never downloads or carries any of the
  game's own files.
- The game engine, for the commands that run the game. It is the engine of
  [scmjs.dev/play](https://scmjs.dev/play/), about 25 MB to download (105 MB once on
  disk), fetched the first time a command needs it and kept in your cache folder
  (`~/.cache/scmjs` on Linux, the usual place on other systems; `SCMJS_CACHE` moves it).
  The message about the download goes to standard error, so a `--json` command's output
  stays JSON. When the play page has newer runners, the next command fetches them and
  removes the old ones.

None of these commands can run on a build server such as GitHub's, which has no copy of
the game. `map diff --picture` uses your copy when it finds one and draws the ground in
plain greys when it does not, so it runs there too.

### Updating

`scmjs -v` (or `scmjs --version`) prints the version alone, for a script. `scmjs about`
prints this version, whether a newer one is out and the line that installs it, how this
copy was installed, the desktop app and Docker if they are installed, and the addresses of
the editor, the docs and the source. To update, use the same tool you installed with. With
Homebrew:

```sh
brew update && brew upgrade scmjs
```

`brew upgrade` on its own refreshes the tap at most once a day, so for up to a day after a
release it can report that the version you have is the newest. Run `brew update` first to
fetch the tap.

With Scoop:

```sh
scoop update scmjs
```

With winget:

```sh
winget upgrade scm-js.scmjs
```

With npm:

```sh
npm install -g @scm-js/cli@latest
```

For a downloaded program, download the newer file from the [releases
page](https://github.com/scm-js/scm-js/releases/latest) and put it over the old one. Every
way of installing gets a new version on the same day.

### Shell completion

`scmjs completion bash`, `zsh` or `fish` prints a completion script with every command and
option in it. An option that takes one of a few values completes them (`--lang` gives
`en ko`), and an option or argument that names a file completes file names. The script is
generated from the commands themselves, so after an update, generate it again rather than
editing it. Install it once, for the shell you use. For bash, add this line to
`~/.bashrc`:

```sh
eval "$(scmjs completion bash)"
```

For zsh, write it into a folder on your `$fpath` (`~/.zsh/completions` here):

```sh
scmjs completion zsh > ~/.zsh/completions/_scmjs
```

For fish:

```sh
scmjs completion fish > ~/.config/fish/completions/scmjs.fish
```

### In Korean

`scmjs` speaks English and Korean. It follows the computer's language: the locale on Linux
and macOS (`LANG`, or `LC_ALL` or `LC_MESSAGES` where one is set), the display language on
Windows. To choose for one command, give it `--lang`:

```sh
scmjs --lang ko info maps/*.scx
```

To choose for every command, set `SCMJS_LANG` to `ko` or `en`, in `~/.bashrc` or your
shell's own startup file:

```sh
export SCMJS_LANG=ko
```

The help, the reports, Check Map's findings and the errors change language. What stays the
same in every language:

- A map's own text: its name, description, strings and triggers.
- The text forms of triggers and strings, `map dump` and `map unpack --text`. They are
  formats, so `git diff` on a map reads the same on every computer.
- The files a command writes: a baseline, a test file, the README and workflow
  `scmjs init` makes. A baseline written in Korean holds when the check runs in English.
- A mod's folder as `mod unpack` and `mod new` write it, and, for now, the findings of
  `mod check` and the lines of `mod diff`; the rest of the `mod` commands' output follows
  the language.
- In `--json`, the keys and the values that name things (a finding's level, a kind) are
  English; a sentence in it, such as a finding's text, is in the chosen language. The CI
  formats of `map check` do the same: rule ids in English, messages in the language.
- `scmjs mcp` and `scmjs lsp`. The MCP server's tools are read by an AI model, and the
  language server passes on the TrigScript compiler's messages, which are English.

A few words in the help stay in English: the usage line's `[options]` and `[command]`,
which are syntax, and any error from the command line library that the translation does
not cover. The Korean was not written by a native speaker; a review is welcome.

## Looking inside a map

These commands read a map and change nothing.

### What a map holds

`scmjs map info` (or `scmjs info`) prints a map's summary: its size, tileset and version,
the players, units, resources, triggers and strings, and what Check Map makes of it. A map
that keeps a TrigScript script has a Script line. The string count is the number of slots
with text in them, out of the slots the table has. The location count is the number of
locations placed on the map, not counting Anywhere. `map dump` counts them the same way.

A file with a map's extension that holds no scenario (a text file renamed, an empty or
cut-off download) is not a map: every command says so and exits with 2, and none writes
over it. The editor refuses it too.

With `--json`, `name` is the map's name as plain text, with its colour codes and line
breaks removed, as the summary shows it; `rawName` is the name as the map holds it, codes
and all.

![map info on a test map: the summary, the players and the units placed most](images/cli-map-info.webp)

*`scmjs map info ums.scx`. The name and description keep their colours in a terminal with
full colour.*

`--table` prints one row per map instead, which suits a folder of maps (it cannot be
combined with `--json`):

```
$ scmjs map info --table *.scx
File            Name                      Size     Tileset       Version           Players  Units  Triggers  Check
melee.scx       Test Melee                64 × 64  Jungle World  Brood War 1.04    2        16     0         ✔ no problems
remastered.scx  Test Remastered 리마스터  64 × 64  Ice           Remastered 1.21+  2        16     0         ✔ no problems
ums.scx         Test Scenario             64 × 64  Badlands      Brood War 1.04    2        21     3         ▲ 1 warning
```

### Checking a map

`scmjs map check` runs Check Map, as the editor does, and lists the errors and then the
warnings, each with the part of the map it is in. `--all` adds the notes. The command
exits with 1 when a map has errors, so it can stop a build; `--strict` fails a map on
warnings too. An error is something the game refuses or the file loses, such as a missing
section or a unit outside the map. A warning is something the game accepts but that will
not play as intended, such as a melee map whose players have no start location. If a build
should stop on warnings too, add `--strict`.

![map check over several maps: one with no problems, others with warnings](images/cli-map-check.webp)

*`scmjs map check` over three of the test maps.*

A few checks need the game's graphics or unit data, such as the check for units placed
where they cannot walk. The command does not run those; open the map in the editor, which
runs them once it has the game data.

For CI, `--format` writes the findings in a form other tools read (`--json` is
`--format json`, and is refused beside another format):

| Format | What it is |
| --- | --- |
| `github` | GitHub Actions annotations: each finding shows on the pull request, beside the map |
| `junit` | JUnit XML, one test case per map, for any CI system that takes test results |
| `sarif` | SARIF 2.1.0, for code scanning tools such as GitHub's `upload-sarif` action |

The exit code is the same whatever the format. A file that could not be read as a map is
reported on standard error in every format, and appears in the report too: an `::error`
annotation for `github`, a test case in error for `junit`, a notification of the run for
`sarif`. In the text format, the closing line counts the maps that were read and the files
that could not be. Here is a step in a GitHub workflow that checks a pull request's maps:

```yaml
- run: npx @scm-js/cli map check maps/*.scx --strict --format github
```

[`scmjs init`](#setting-up-a-folder-of-maps) writes a whole workflow that runs it on every
push.

### A baseline for old maps

A map made years ago, or by other tools, can have hundreds of findings, so `--strict`
would fail it on every push. A baseline records the findings the map has today, so that
only new ones fail. `--write-baseline` keeps the findings the maps have now in a file, and
`--baseline` then reports and fails only on findings that file does not hold:

```sh
scmjs map check maps/*.scx --write-baseline            # once: today's findings, in .scmjs-baseline.json
scmjs map check maps/*.scx --baseline --strict         # from then on: only new findings fail
```

```
$ scmjs map check maps/* --baseline --strict
ridge.scx  ✔ no new problems · 1 fixed since the baseline

wakka.scm  ▲ 1 new warning · 72 known
  ▲ Trigger 1: Create Unit with Properties names properties slot 0; the slots are 1 to 64. ·
    Triggers

✖ 1 map of 2 failed the check · 72 known findings left out, 1 fixed since the baseline
```

*A trigger was added at the top of `wakka.scm`, and a Defeat to `ridge.scx`. The 72 known
findings of the triggers below the new one still match.*

Without a file name, both options use `.scmjs-baseline.json` in the current folder. Give a
file name to keep it elsewhere; any missing folders in its path are created. The file is
JSON (version 1; `scmjs` refuses a version it does not know) and holds one list of
findings for each map, keyed by the map's path relative to the file's folder, so one file
serves a whole folder of maps. Commit it beside the maps.

A finding is matched by the part of the map it is in and by its text, leaving out the
details that shift when other things change. A trigger is known by its text, not by its
number, so adding a trigger above it, or renumbering the strings, does not make its
findings new. Counts are left out too: one more unit in a slot that is not in the game is
the same finding as before. Editing the trigger itself, or renaming a location it uses,
makes its findings count as new again, so you review them again.

Findings in the baseline that the map no longer has are counted as fixed. They do not fail
anything, and the next `--write-baseline` drops them. Run `--write-baseline` again
whenever you accept the current findings. `--format github`, `junit` and `sarif` list only
the new findings, so the CI step is one line:

```yaml
- run: npx @scm-js/cli map check maps/*.scx --baseline --strict --format github
```

With `--json`, each map has a `baseline` entry: the file, how many findings it left out
(`suppressed`), how many are new, and how many are fixed, with the fixed findings listed.

### The whole map as text

`scmjs map dump ridge.scx` prints everything in the map as text: the header, the players
and forces, every unit, sprite, doodad and location, the unit, upgrade and technology
settings that differ from a new map's, the triggers in the trigger window's text form, the
strings with text, the archive's other files with their sizes and hashes, and the
scenario's sections with their sizes and hashes. Nothing is cut. The same file always
gives the same text, and the file's name is not in it, so the same map under another name
reads the same. You can search it with `grep`, keep it beside the map, or have git show a
map's changes with it ([Reading maps in git diff](#reading-maps-in-git-diff)). Terrain is
not written out tile by tile, but an edit to it changes its section's hash, so it still
shows up as a changed line.

```
# scmjs map dump 2

## Map
  Name         Ridge
  Size         96 × 64
  Tileset      Jungle World
  …
## Units (14)
  Start Location  Player 1  336,1744
  Mineral Field (Type 1)  Neutral  176,1552  resources 1500
  …
## Triggers (3)
Trigger("Player 1"){
Conditions:
	Always();
…
```

The settings part lists each unit, upgrade or technology the map customises, with its
values; each one whose availability or levels differ, for everyone or for one player; and,
when the map customises any unit, the weapons' damage. Locations are numbered from 1, as
triggers number them. The first line gives the version of the text form (2 since 0.13.4);
a later change to the form gets the next number.

`--json` gives the same data as JSON, with the units, sprites, doodads and triggers as the
records the editor holds.

### Searching maps

`scmjs map find <text> <maps…>` is Edit ▸ Find over any number of maps. It finds units,
locations, sprites and doodads whose name contains the text, strings that contain it, and
triggers whose text form (as [`map triggers export`](#triggers-and-strings-as-text) writes
it) contains it. A trigger matches on a condition's or an action's unit, location or
player as well as on its text. A number also matches a unit id, a location's slot, a
string's number or a trigger's number.

```
$ scmjs map find Marine maps/*.scx
ums.scx  5 matches
  unit     Test Marine  Player 1 · 14, 50
  string   Test Marine  String #13
  string   Bring a Marine to the middle.  String #17
  trigger  Trigger 1  Set Mission Objectives("Bring a Marine to the middle.");
  trigger  Trigger 2  Bring("Player 1", "Terran Marine", "Middle", At least, 1);
```

`--in strings,triggers` searches only those kinds: units, locations, sprites, doodads,
strings, triggers and briefing (`--in` given twice takes both). `--case` makes the search
case-sensitive. A map with no match prints nothing. With `--json`, a trigger, location or
string hit has a `number` counted from 1, as the text shows it, beside its `index`. Like
`grep`, the command exits with 1 when nothing matched in any map, so a script can check
whether any map still contains a piece of text.

### A picture of a map

`scmjs map preview` draws the map with the game's tileset graphics, read from your copy of
StarCraft. Only the map's own tileset is read, which takes a fraction of a second. Without
a copy of the game it draws nothing, and says how to tell it where your copy is.

![map preview of a generated two-player jungle map, drawn in the terminal](images/cli-map-preview.webp)

*`scmjs map preview` in a terminal with 24-bit colour. The numbers are the start
locations.*

Over the terrain go the things the minimap shows: a box for each unit in its owner's
colour, as big as the unit, mineral fields in blue, geysers in green, and the start
locations framed in their player's colour. `--no-units` draws the terrain alone.

In the terminal the picture fills the terminal's width, at most two columns a tile. A tall
map is drawn no more rows high than half the terminal's width in columns. `--width 60`
sets the number of columns, or `--scale 0.5` gives half a column a tile. Each character is
two pixels, one above the other, in 24-bit colour where the terminal has it
(`COLORTERM=truecolor`) and in the nearest of 256 colours where it does not. A start
location is drawn as its player's number.

A terminal without colour, or without the block characters (the old Windows console), gets
letters: shades for the ground, `#` for a building, `o` for a unit, `$` for a mineral
field or geyser. kitty and iTerm2 can show pictures themselves, so they are sent a PNG;
`--blocks` draws with characters there too.

`--out ridge.png` writes a PNG at `--scale` pixels a tile: 1, 2, 4 (the default, so a 128
× 128 map is 512 pixels square), 8, 16 or 32, the game's own size. `--out -` writes the
PNG to standard output, and `-` in place of the map's file name reads the map from a pipe:

```sh
scmjs map preview ridge.scx --out ridge.png --scale 8
scmjs map new - --tileset ice --players 4 | scmjs map preview - --out - > new.png
```

`--json` describes the picture without drawing it in the terminal: the form the command
would use there (the picture itself in kitty or iTerm2, colour blocks, or shades), its
size and scale, the tileset, the copy of the game it came from, and how many start
locations, units, buildings, mineral fields and geysers are on it. With `--out`, the PNG
is written as asked and `--json` describes it.

To see where things happened on the map in real games, where units died or where buildings
went up, draw a [heatmap from replays](#where-things-happened-across-many-games).

### A map's sounds

`scmjs map sounds ridge.scx` lists the sounds the map carries: the entries of its WAV
table, which is the Sound Editor's list, and any other sound file in the archive. Each
line gives the slot, the length, the format, the size and the triggers that play it.

```
$ scmjs map sounds ums.scx
ums.scx · 1 sound, 11 KB
    1  staredit\wav\tone.wav  1.0 s · 11025 Hz · 8-bit · mono · 11 KB  Trigger 1: Play WAV
```

`scmjs map sounds export ridge.scx` writes them into a folder, `ridge-sounds` beside the
map unless `--out` names another. Each sound comes out as the file that went into the map:
the compression StarEdit and the game use for sounds in an archive is undone, and
otherwise a WAV or Ogg file is written unchanged. When several sounds have the same file
name, the second gets `-2` added to its name, the third `-3`, and so on.

A name in the WAV table that the map does not carry is listed and not written. That is not
an error. A name under `sound\` is one of the game's own sounds, which plays from the
game's files, and is listed as such. `--json` gives the list, and for `export` the file
each sound went to, with `number` the slot as the list shows it, from 1.

### Maps from scmscx.com

[scmscx.com](https://scmscx.com) is the community's map database: years of maps people
have shared, searchable by name, description and file name. `scmjs map fetch` searches it
and downloads from it. The maps belong to their makers and the site; the command queries
the site the same way the site's own pages do.

```
$ scmjs map fetch lost temple
scmscx.com · 2,918 files match "lost temple" · the best 10 maps

  Name                           Size       Tileset       Players  Downloads  Id
  (The Lost Temple 8 Players)    128 × 128  Jungle World  8        246        GDj6p383
  PGT - Lost Temple 2.4 [02]     128 × 128  Jungle World  4        170        B8V7fdyj
  PGT - Lost Temple 2.35 [01]    128 × 128  Jungle World  4        35         jVYB3rBz
  …
```

The list is in the site's order of best match, and lists a map once however many file
names it was uploaded under. `--limit 25` lists more, up to 50. The limit is there because
each map's details take a request of their own. `--json` gives the list to a script. When
nothing matches, the command says so and exits with 1.

To download a map, give its id or its address on the site with `--id`, or add `--first` to
take the best match:

```sh
scmjs map fetch --id B8V7fdyj
scmjs map fetch lost temple --first --out maps/
scmjs map fetch lost temple --first --open
scmjs map fetch lost temple --first --out - | scmjs map info -
```

The file keeps the name the site gives it, with the characters Windows does not allow in a
file name changed to `_`. It is written in this folder, or to the file or folder `--out`
names; `--out -` sends it down a pipe. A file that is already there is left alone unless
you add `--force`. Before anything is written, the map is opened as the editor opens it
and the command says what it is:

```
PGT - Lost Temple 2.4 [02]
  Map   128 × 128 · Jungle World · StarCraft 1.00
  File  (4)Lost Temple 2.4 PGT.scm · 172 KB
  From  https://scmscx.com/map/B8V7fdyj · uploaded by anonymous · 170 downloads
✔ Written to (4)Lost Temple 2.4 PGT.scm
```

Anything the site sends that is not a map is refused, and nothing is written. `--open`
opens the map in scmJS once it is written. The command waits at most ten seconds for the
site. If the site does not answer or turns the request down, the command says so and exits
with 1. Nothing is cached between runs.

### Opening a map in scmJS

`scmjs map open ridge.scx` opens the map in the scmJS desktop app when it is installed.
Without the app, it opens the editor at scmjs.dev in your browser and hands it the file:
the command serves a small page on your own computer, that page opens the editor, and the
editor takes the file from it. The file does not leave your computer. If the browser
blocks the editor's window, the page shows a button to open it. `--browser` uses the
browser even when the app is installed.

| Setting | Effect |
| --- | --- |
| `SCMJS_APP` | The desktop app's path, when it is installed somewhere unusual |
| `BROWSER=none` | Opens no browser; the command prints the page's address for you to open |

### Keeping a map linked to the editor

`scmjs map open ridge.scx --live` opens the map in the editor in your browser and keeps it
linked to the command line for as long as the command runs:

```
$ scmjs map open ridge.scx --live
ℹ Opening ridge.scx in the editor in your browser
  If nothing opens, go to http://127.0.0.1:44641/aafe12469d68167fb1b39886
✔ ridge.scx is linked to the editor
  scmjs commands and AI tools on this computer now change it there, one undo step each.
  Save in the editor writes ridge.scx. Ctrl+C here, or closing the map there, ends the link.
```

While the link holds, a `scmjs` command that names the file works on the map in the
editor, from any terminal:

```
$ scmjs map set ridge.scx --name "Hold the Ridge"
✔ ridge.scx: Name Ridge → Hold the Ridge · written to the editor, as one undo step · 4.0 KB
```

| | While the map is linked |
| --- | --- |
| A command that reads the map | Reads what the editor has, unsaved changes included |
| A command that changes the map | Changes it in the editor. **Edit ▸ Undo** takes the whole command back |
| The file on disk | Changes only on a save. **File ▸ Save** in the editor writes it, with no download |
| A command given `--out` | Writes that file as always and leaves the editor alone |

The editor's status bar shows **Linked** while the map is in front, and its status line
names each command that changed the map. A change replaces the map in the editor, so the
selection is cleared; the view stays where it is.

- **Your own edits are safe.** If you edit the map while a command is working on it, the
  command stops with "The map changed in the editor while the command ran" and changes
  nothing. Run it again.
- **A change waits for you to finish.** If you are partway through a brush stroke, or have
  a dialog open that holds the map (such as the Trigger Editor), a command waits up to
  twenty seconds. If you have not finished by then, the command stops and asks you to
  finish or close the edit and run it again.
- **Ending the link.** Close the map or its tab, close the small scmjs tab that opened
  beside it, or press Ctrl+C in the terminal. The map stays open in the editor.
- **The small tab carries the messages** between the command and the editor. Keep it open.
- **The editor's game data serves the commands too.** A command that paints terrain,
  places doodads or sets a unit's numbers on a linked map reads the tileset and the tables
  from the editor, so it lays the ground with what you are looking at, a mod's tileset
  included, and needs no copy of StarCraft of its own. When the editor has no game data,
  or `--starcraft` names a folder, the command uses your own copy of StarCraft, as it does
  for a file.
- **Nothing leaves your computer.** The command listens on 127.0.0.1 only. The editor
  answers only the page that opened it, and only about the map that page handed it and the
  game tables a change to that map needs. It hands over no pictures of units and no
  sounds.
- **The browser, not the app.** `--live` opens the editor in your browser even when the
  desktop app is installed, because the desktop app cannot be linked yet.
- **An editor older than this command** opens the map as a copy, and the command says it
  cannot link.

An AI tool links a map the same way, and can also see what you have selected. See [Working
in the editor](ai-tools.md#working-in-the-editor).

## Making a map

### A blank map

`scmjs map new ridge.scx` writes the map File ▸ New makes: flat ground, eight open slots
and nothing else, 128 × 128 Badlands unless you say otherwise.

```
$ scmjs map new maps/ridge.scx --size 96x64 --tileset jungle --players 2
✔ maps/ridge.scx: 96 × 64 · Jungle World · Brood War 1.04 · 2 start locations · 3.0 KB
```

| Option | What it sets |
| --- | --- |
| `--size` | Width and height, each 64, 96, 128, 192 or 256, as the New dialog offers them |
| `--tileset` | badlands, platform, install, ashworld, jungle, desert, ice or twilight |
| `--name`, `--description` | The map's name (the file's name without its extension by default) and description, read as [`map set`](#name-description-and-revision) reads them: `<04>` is a colour code |
| `--players 2` | Start locations for players 1 and 2, placed in a ring as Tools ▸ Auto-place does, with the other slots closed, so the map passes Check Map as it is. `--layout corners` puts them in the corners (it needs `--players`) |
| `--revision remastered` | The file's revision, any of the five `map set` takes: original, hybrid, broodwar (the default), remastered, remasteredHybrid, in any case |
| `--force` | Writes over a file that is already there; without it the command refuses |

Without `--players` the map has no start locations, which Check Map warns about; the
command says so under its line.

A name ending in `.chk` writes the bare scenario, and a name with no extension gets the
revision's (`.scx`, or `.scm` for the original and hybrid ones). A name with another
extension is refused. Without the game's graphics the ground is written by its terrain
ids, as the editor does when it has no game data; the map opens as it should and the
editor fills in the tiles' looks when it saves. The same arguments always give the same
file, byte for byte, so a map made in a build step is the same map every time.

### A melee map from a seed

`scmjs map generate` makes a melee map ready to play. Each player gets a main on high
ground with one ramp down to a natural expansion; there are free bases where there is
room, and a middle of low ground broken up by mesas, lakes and patches of the tileset's
other ground. Every player's bases are copies of one another, and the command walks the
map before writing it to check that they are as far apart as they should be.

```sh
scmjs map generate "(2)Jungle Duel.scx" --seed 1207
scmjs map generate "(4)Crossing.scx" --players 4 --tileset desert --seed 2026
```

```
✔ (4)Crossing.scx: 128 × 128 · Desert · 4 players · seed 2026 · 29 KB
  Laid out   mirrored both ways · open · 4 ramps · 2 free bases
  Balance    walks the symmetry makes equal differ by 1.5% start to start, 5.0% to the free bases
  Check Map  no errors or warnings
  Layout     layout 2 of the 2 tried · StarCraft: Remastered 1.23.10.13515

    Player  Main                  Natural               Minerals  Gas     To the middle
    1       9 × 1,500 + 1 geyser  7 × 1,500 + 1 geyser  24,000    10,000  70 tiles
    2       9 × 1,500 + 1 geyser  7 × 1,500 + 1 geyser  24,000    10,000  71 tiles
    3       9 × 1,500 + 1 geyser  7 × 1,500 + 1 geyser  24,000    10,000  71 tiles
    4       9 × 1,500 + 1 geyser  7 × 1,500 + 1 geyser  24,000    10,000  70 tiles

  Ground distance start to start, in tiles (a straight line in brackets)
        P1         P2         P3         P4
    P1  –          141 (119)  93 (88)    123 (80)
    P2  141 (119)  –          124 (80)   92 (88)
    P3  93 (88)    124 (80)   –          141 (119)
    P4  123 (80)   92 (88)    141 (119)  –
```

![The four-player desert map made from seed 2026, drawn by map preview](images/cli-generated-map.webp)

*`(4)Crossing.scx` from the command above, drawn with `scmjs map preview --out`.*

It needs [your copy of StarCraft](#commands-that-need-starcraft), Remastered or 1.16.1.
The ground is painted with the editor's isometric brush, which needs the tileset's terrain
table to know which tile joins which, and the ramps are the tileset's own. Without a copy
the command says so and writes nothing.

| Option | What it does |
| --- | --- |
| `--players` | 2, 3, 4, 6 or 8 (2 by default). Three players get the four-player layout with the fourth main and natural left without a start location, for anyone to take |
| `--size` | 128 × 128 by default, 192 × 192 for eight players. Each side is 96, 128, 192 or 256, and at least 96 for two players, 128 for three to six and 192 for eight: the bases are a fixed size, so a small map runs out of room |
| `--tileset` | jungle by default, or badlands, platform, ashworld, desert, ice or twilight. Installation is not offered, since none of its ground can be built on, and a refused name lists these seven |
| `--symmetry` | How the players' halves or quarters relate. `rotational` turns the map half round its centre; it is the default on a square map, and `mirror-x` on one that is not. `mirror-x` mirrors left to right, `mirror-y` top to bottom, and `diagonal` (two players on a square map) across the diagonal. Four and eight players are always mirrored both ways, and the command says so when `--symmetry` asks for something else. Six players are three a side; `mirror-y` puts the sides at the top and bottom, which needs a map 192 wide or more |
| `--style` | `open` (the default) keeps the ways out of the naturals clear; `chokes` lays more and bigger mesas, two of them either side of each natural's way out |
| `--seed` | The number the map is made from. The same seed and options with the same copy of the game give the same file, byte for byte. Without `--seed` the command picks one and prints it, so you can make a map you like again |
| `--rush` | Also walks an SCV between the starts in the game itself, as [`map rush`](#rush-distances) does; this needs the game engine |
| `--name` | The map's name, the file's name without its extension by default; `<04>` is a colour code, as in `map set` |
| `--force` | Writes over a file that is already there |
| `--json` | The summary as JSON |

`-` as the file name writes the map to standard output.

### What a generated map has

Each main is a plateau with the start location, nine mineral fields of 1,500 and a geyser
of 5,000 behind the town hall, away from the ramp. The ramp leads down to the natural:
seven fields and a geyser, placed so the mineral line blocks neither the way up the ramp
nor the way to the middle. Free bases have six fields and a geyser. Resources are placed
the way the Melee Wizard plugin places them: each field three tiles from the town hall,
the closest the game allows, the line wrapping round the hall's corners and the geyser
past one end. Cliffs and shores are drawn as StarEdit draws them, and each ramp goes where
StarEdit's own rule places it, and is kept only if a unit can walk up it.

What it does not place: trees, rocks and other doodads besides the ramps, a third level of
ground, bridges, neutral buildings and critters. Open the map in scmJS to add them, and
look at it first with `scmjs map preview`:

```sh
scmjs map preview "(4)Crossing.scx" --out crossing.png --scale 8
```

### How a generated map is balanced

StarCraft's ramps all lead down to the south: no tileset has a ramp up a north-facing
cliff. So a player's bases are never turned upside down with the map. A player at the
bottom has their main above their ramp, like a player at the top, and the foot of the ramp
is where the symmetry puts it. Every walk out of a main goes down its ramp, so the walks
from the mains match to within a few percent start to start. The walks to the free bases
match less closely, because a bottom player's main lies between its ramp and the ground
above it. The summary gives both numbers.

Before the file is written, the map must pass Check Map, and every start location is
walked to every other and to every free base, over the ground a unit can walk, with
mineral fields and geysers in the way. Walks that the symmetry makes equal are compared: a
pair of starts against its mirror image, and each player's walks to the free bases against
those of the player it mirrors. A layout that fails is thrown away and the next one tried,
twelve at most. When none is within 8%, the closest is written, its balance is marked
"unbalanced" and the first line has a warning instead of a tick. When no layout passes,
nothing is written and the command exits with 1.

The distances in the summary come from the command's own walk, in tiles: from each
player's start to the middle of the map, and from start to start, with the straight-line
distance beside the walk.

## Changing a map

Each command here writes the map back over itself, or to another file with
`--out other.scx`, and keeps everything else in the file as it was: its sounds and other
files, and the way the scenario was compressed, as Save does in the editor. A sound
StarEdit stored with the game's own sound compression stays stored that way while it is
unchanged, so the file does not grow. Any missing folders in the `--out` path are created.
When the command succeeds, it always writes the file `--out` names, even if nothing
changed, so the next step of a script finds it; `--out -` sends the map to standard
output.

### Name, description and revision

`scmjs map set` does what Map Properties does in the editor. It sets only what you give
it, leaves the rest alone, and writes nothing when nothing changed.

```sh
scmjs map set ridge.scx --name "Ridge <04>2.1" --description "Final for the tournament."
scmjs map set ridge.scx --revision remastered
scmjs map set ridge.scx --encoding euc-kr
```

```
$ scmjs map set ridge.scx --name "Ridge 2.1"
✔ ridge.scx: Name Ridge → Ridge 2.1 · written to ridge.scx · 3.0 KB
```

In a name or description, `<XX>` is one of the game's colour codes, as in the string
files. `--revision` is one of original, hybrid, broodwar, remastered and remasteredHybrid,
and does what the editor's revision change does. `--encoding` is how the map's text is
stored for 1.16.1: utf-8, euc-kr (CP949), shift_jis, gbk, big5, windows-1251 or
windows-1252. Remastered reads UTF-8. Both options ignore case. Text that is plain ASCII
is the same in every encoding, and a map does not record which one it was written in, so
on such a map `--encoding` has nothing to change; the command says so and writes nothing.
`--dry-run` says what would change and writes nothing.

### Players, forces and other settings

`scmjs map settings` lists the Scenario menu's settings as a map has them: the twelve
players, the four forces, the unit types, upgrades and technologies the map changes from
the game's, and the switches it names.

```
$ scmjs map settings ums.scx
ums.scx
Players
  player  type      race      colour  force
  1       Human     Terran    Red     1 Defenders
  2       Computer  Zerg      Blue    2 Swarm
  3       Inactive  Inactive  Teal    1 Defenders
  …
Forces
  force  name       players              allied  allied victory  shared vision  random start
  1      Defenders  1, 3, 4, 5, 6, 7, 8  yes     yes             yes            no
  2      Swarm      2                    yes     yes             yes            no
  …
Unit settings
  Terran Marine  0  named "Test Marine" · 80 hit points, armor 2, build time 300, 75 minerals, 0 gas
Upgrades: as the game has them
Technologies: as the game has them
Switches: 1 "Alarm raised"
```

A unit, upgrade or technology is listed when the map gives it numbers or a name of its
own, or changes who may build or research it. `--unit <name>`, `--upgrade <name>` and
`--tech <name>` show one row whether the map changes it or not, with the game's own
numbers beside the map's when [your copy of StarCraft](#commands-that-need-starcraft) is
there to read them from. `--json` has every row with each player's availability, levels
and state.

`scmjs map set --settings <file>` sets them. The file is a JSON object with any of six
lists, and each entry names what it changes and gives only the fields to change:

```json
{
  "players": [{ "player": 3, "type": "Computer", "race": "Protoss", "force": 2 }],
  "forces": [{ "force": 2, "name": "Invaders", "randomStart": true }],
  "units": [
    { "unit": "Zergling", "hitPoints": 50, "name": "Ripper" },
    { "unit": "Terran Ghost", "available": [{ "player": "default", "value": false }, { "player": 1, "value": true }] }
  ],
  "techs": [{ "tech": "Stim Packs", "state": [{ "player": 1, "researched": true }] }],
  "switches": [{ "switch": 2, "name": "Gate is open" }]
}
```

```
$ scmjs map set ums.scx --settings settings.json
  Player 3       type                     Inactive → Computer
  Player 3       race                     Inactive → Protoss
  Player 3       force                    1 → 2
  Force 2        name                     Swarm → Invaders
  Force 2        random start             no → yes
  Zerg Zergling  name                     (none) → Ripper
  Zerg Zergling  uses the game's numbers  yes → no
  Zerg Zergling  hit points               35 → 50
  Terran Ghost   available by default     yes → no
  Terran Ghost   available to Player 1    default → yes
  Stim Packs     for Player 1             default → researched
  Switch 2       name                     (none) → Gate is open
✔ ums.scx: 12 settings changed · written to ums.scx · 4.0 KB
```

| List | Each entry |
| --- | --- |
| `players` | `player` (1 to 12), then `type`, `race`, `color` and `force` (1 to 4). A colour is a name such as Red, its number, or `[r, g, b]` for a Remastered custom colour. Colour and force are for players 1 to 8 |
| `forces` | `force` (1 to 4), then `name`, `players` (moved into the force), `allied`, `alliedVictory`, `sharedVision`, `randomStart` |
| `units` | `unit` (a name or id), then `name`, `hitPoints`, `shields`, `armor`, `buildTime`, `mineralCost`, `gasCost`, `weapons` (each `weapon`, `damage`, `bonus`), `available`, `useDefault` |
| `upgrades` | `upgrade` (a name or id), then `mineralCost`, `gasCost`, `timeCost`, the amount each grows by a level (`mineralFactor`, `gasFactor`, `timeFactor`), `levels`, `useDefault` |
| `techs` | `tech` (a name or id), then `mineralCost`, `gasCost`, `researchTime`, `energyCost`, `state`, `useDefault` |
| `switches` | `switch` (1 to 256) and `name`; an empty name clears it |

- **Times** are in frames, 24 to a second.
- **`available`, `levels` and `state`** are lists with one entry a player: `player` is 1
  to 12, or `"default"` for the column every player follows until given a value of their
  own. An `available` entry has `value` (true, false, or `"default"` to follow that column
  again), a `levels` entry `start` and `max`, a `state` entry `available` and
  `researched`.
- **A number** for a unit, upgrade or technology stops it following the game's own
  numbers, as unticking "use default" does in the editor, and the rest of its row is
  filled in from the game's tables. Those settings read [your copy of
  StarCraft](#commands-that-need-starcraft); names, availability, levels, players, forces
  and switches need none. `"useDefault": true` puts a row back on the game's numbers.
- **A weapon** must be one the unit fights with (the Zergling's is Claws). Any other
  weapon is refused.
- **A colour's name** is one of the 22 the Player Colors dialog lists, and its number is
  the one it has there, 0 for Red to 21 for Black: StarCraft: Remastered's numbers, in
  [the table under `COLR`](chk-format.md#colr). Part of a name will do when only one
  colour has it, and a whole name wins, so `Grey` is Grey (20) and not Bluish Grey (13).
  Only the first twelve, Red to Dark Aqua, are colours every version of the game takes
  from a map this way; [Player Colors](guide.md#map-properties-players-forces-colours)
  says what the game shows for the others and when `[r, g, b]` is the way to get one.

Every name is checked before anything is set. A name the map or the game does not have
stops the command, which reports the entry's place in the file and writes nothing:

```
$ scmjs map set ums.scx --settings bad.json
✖ players[1]: No race is called "Zergg"
  One of Zerg, Terran, Protoss, User Selectable, Random, Independent, Neutral, Inactive. Nothing was changed.
```

`--settings` goes with `--name` and the other options in one command, `--settings -` reads
the JSON from standard input, and `--dry-run` lists the changes and writes nothing. Sounds
and the Create Unit with Properties slots cannot be set here; use the editor for those.

### Resizing

`scmjs map resize ridge.scx --size 128x96` is Scenario ▸ Resize.

```
✔ ridge.scx: 96 × 64 → 128 × 96 · written to ridge.scx · 3.6 KB
```

`--anchor` says which part of the map stays where it is: center (the default), top-left,
top, top-right, left, right, bottom-left, bottom or bottom-right. Units and other things
that fall outside the new edge are dropped, and the command lists them, twenty at most
unless you pass `--all`; a start location that is dropped is always named, on a line of
its own. Locations that hang over the edge are pulled inside unless you pass `--no-clamp`;
the command names any location that ends up with no width or height, or, with
`--no-clamp`, any location left past the edge. New ground is the tileset's base terrain.
`--dry-run` says what would happen and writes nothing.

### Listing units and locations

`scmjs map units` lists the units placed on a map, and `scmjs map locations` its
locations. They are the lists to read before
[`map edit`](#editing-units-locations-sprites-and-fog): a unit is named there by its
index, a location by its name or number.

```
$ scmjs map units ums.scx --player 1
ums.scx  5 of 21 units
  index  unit                   player    x,y       tile
  0      Start Location         Player 1  336,1744  10,54
  16     Terran Command Center  Player 1  336,1744  10,54
  17     Terran Marine          Player 1  464,1616  14,50  hp 50%
  18     Terran Ghost           Player 1  496,1616  15,50  energy 75%, cloaked
  19     Protoss Carrier        Player 1  592,1552  18,48  hangar 4

$ scmjs map locations ums.scx
ums.scx  3 locations, and Anywhere
  number  name      pixels             tiles        units
  1       Base      192,1600–512,1856  6,50–16,58   4
  2       Nest      1536,192–1856,512  48,6–58,16   2
  3       Middle    896,896–1152,1152  28,28–36,36  0
  64      Anywhere  0,0–2048,2048      0,0–64,64    21
```

| Option of `map units` | What it does |
| --- | --- |
| `--unit <name>` | Only this type: a name such as "Terran Marine" or Zergling, or a units.dat id |
| `--player <n>` | Only this player's units, 1 to 12; 12 is neutral |
| `--location <name>` | Only units inside this location, by name or number |
| `--rect <l,t,r,b>` | Only units inside this rectangle, in pixels |
| `--tiles <x0,y0,x1,y1>` | Only units inside this rectangle, in tiles |
| `--all` | Every row; a long list is cut at 40 otherwise |
| `--json` | The rows as data, never cut |

A unit's index is its place in the file, counted from 0. A location's number is the one
triggers and `map dump` use, counted from 1. A unit is inside an area when its centre is
inside it; a rectangle's right and bottom edges count as just outside it. The last column
holds what the unit's record sets: resources, hit points, shields and energy in percent,
the hangar, and the states cloaked, burrowed, lifted, hallucinated and invincible. With
several filters, a unit must pass all of them. `map locations` takes no option other than
`--json`; its last column counts the units inside each location.

### Listing terrain and doodads

`scmjs map terrain` lists the terrains of the map's tileset and draws the map as a grid of
letters, and `scmjs map doodads` lists the doodads on it. They are the lists to read
before [painting terrain or placing doodads](#painting-terrain-and-placing-doodads). Both
read the tileset from [your copy of StarCraft](#commands-that-need-starcraft).

```
$ scmjs map terrain ridge.scx --cell 2
ridge.scx  64 × 64 · Jungle World
  letter  terrain             id  height  buildable  tiles  share
  w       Water               5   low     no         1,144  28%
  d       Dirt                2   low     yes        1,630  40%
  m       Mud                 4   low     yes        0      0
  j       Jungle              8   low     yes        0      0
  …
  D       High Dirt           3   mid     yes        500    12%
  U       High Jungle         10  mid     yes        0      0
  …
  # 802 tiles of an edge between two terrains (a cliff or a shore)
  * 20 tiles of a doodad

  Tiles 0,0 to 64,64, a character every 2 tiles
     0         20        40        60
   0 ddd#ww##d#www##ddd#wwwwwwwwwwwww
   2 dddd##ddd#wwww##ddd#wwwwwwwwwwww
  …
  16 ddddddddddddDDddddddddd#wwwww###
  18 ddddddddddd#DDDDDDDDddd#wwwwwwww
  20 ddddddddddd#DDDDDDDDDDdd#wwwwwww
  22 ddddddddddDDDDDDDDDDDD#d#wwwwww#
  …
```

A terrain's height is low, mid or high, and a cliff forms where two heights meet. Its
letter is lower case for low ground and upper case above it. In the grid, each character
shows the terrain that covers most of its cell; `#` is the edge between two terrains, a
cliff or a shore, and `*` a doodad. The grid is kept to 64 columns, so a 128-tile map is
drawn a character every 2 tiles; `--cell 1` with an area draws every tile of it.

| Option of `map terrain` | What it does |
| --- | --- |
| `--tiles <x0,y0,x1,y1>`, `--rect <l,t,r,b>`, `--location <name>` | Only this area: the counts and the grid |
| `--cell <n>` | Tiles a character of the grid |
| `--no-grid` | The table alone |
| `--starcraft <folder>` | Your copy of the game, when it is not in one of the usual places |
| `--json` | The terrains, the counts and the grid's rows as data |

```
$ scmjs map doodads ridge.scx --category ramp
ridge.scx  1 of 23 doodads · Jungle World
  index  doodad            id  tile   size
  0      Cliff #13 (ramp)  13  34,39  6 × 6

ℹ 102 doodads to place
  id   doodad                   size   goes on
  12   Cliff #12 (ramp)         6 × 6  High Dirt, Dirt, cliff or shore pieces
  13   Cliff #13 (ramp)         6 × 6  High Dirt, Dirt, cliff or shore pieces
  …
```

A doodad has no name of its own; it is known by its category and its id, such as "Cliff
#13". Its index is its place in the file, counted from 0, and its tile is its top-left
corner. Without an option the command lists the doodads on the map and the tileset's
categories. `--category <name>` narrows the list to one category and adds the doodads of
it that can be placed, each with its size and the ground it goes on; `--category ramp`
lists the ramps of every category. `--palette` lists every doodad the tileset has. The
area options list only the placed doodads whose centre is inside the area, and `--all`
removes the 40-row limit.

### Listing blends

A blend is terrain a mapper laid by hand, which no brush makes: a rock outcrop, a sunken
pit, a ruin, a cliff that runs where the isometric brush would never put one. It is built
from cliff pieces placed off the brush's grid and from doodad tiles put down as ground.
`scmjs map blends` finds the blends in maps, so that one can be laid in another map with
[`stamp_blend`](#laying-a-blend-from-another-map). It takes maps, or folders of maps.
Mappers share palette maps made for this, which hold nothing but blends.

```
$ scmjs map blends palettes/ --like ridge.scx --made terrain --min-cells 30 --out blends.png
Jungle World · 73 blends in 27 maps
  1 · 60ac42b5 · 18 × 12 · 143 tiles · terrain tiles · 7 unwalkable · on High Dirt 0 of 62 joins show · palettes/pits.scx 236,134
  2 · 55472d71 · 18 × 13 · 160 tiles · terrain tiles · 71 unwalkable · on Dirt 3 of 72 joins show · palettes/outcrops.scm 40,9 · cut straight in its own map (right)
  …
  … and 49 more (--offset 24 lists the next)
✔ 24 blends drawn → blends.png
```

Each row has the blend's number on the picture, its id, its size in tiles, what it is made
of, how many of its tiles block a walk, and the map and tile it was found at.
`on Dirt 3 of 72 joins show` is the result of a trial: the command lays the blend on each
plain terrain of the tileset and reports the one where the fewest of its joins with the
ground show. Blends that sit cleanly on plain ground come first, the largest of them
first. A blend with many joins showing is a piece of something larger, and ends in
straight cuts when laid on its own.

`cut straight in its own map (right)` marks a blend that was already sliced along that
side where it was found, such as a rock that ran into the edge of a palette's panel. On
open ground the slice shows, so these are listed after the whole ones. Put that side
against a cliff or the map's edge, or pick another.

| Option | What it does |
| --- | --- |
| `--like <map>` | Only blends of this map's tileset. Without it, the first map's |
| `--max-cols <n>`, `--max-rows <n>` | Only blends this many tiles across, or down, or fewer |
| `--min-cells <n>` | Only blends that lay this many tiles or more |
| `--walk open` or `blocked` | Only blends nothing of which blocks a walk, or of which half or more does |
| `--made doodads`, `terrain` or `mixed` | What the blend is made of. One made of doodad tiles alone is often a single doodad laid as ground |
| `--offset <n>` | Skip this many. A page is 24 |
| `--out <picture.png>` | Draw the page's blends, each under its number. A dark square is not part of the blend |

The same blend laid in several places is listed once. A run of hand-laid ground of more
than 400 tiles is a landscape, not one blend. It is listed after the blends with its
tiles, and `stamp_blend` takes part of it. Ground laid flat by hand and a palette map's
rows of single tiles are left out. A blend that closes in ordinary ground, such as a ring
of hand-laid cliff around a plateau, takes that ground with it.

The tiles are told apart with [your copy of StarCraft](#commands-that-need-starcraft). A
blend is its maker's work. When you reuse one, credit the mapper as mappers do.

### Editing units, locations, sprites and fog

`scmjs map edit` applies a list of edits to a map: its units, locations, sprites and fog
of war, and its [terrain and doodads](#painting-terrain-and-placing-doodads). The list is
a JSON file, so it suits a script or an [AI tool](#ai-tools) more than typing by hand. The
edits are applied together: when one of them cannot be done, nothing is written.

```json
[
  { "op": "place_unit", "unit": "Terran Marine", "player": 1, "x": 400, "y": 1700 },
  { "op": "update_units", "where": { "unit": "Terran Marine", "location": "Base" }, "invincible": true },
  { "op": "remove_units", "indices": [20] },
  { "op": "add_location", "name": "Ramp", "tiles": { "x0": 20, "y0": 40, "x1": 24, "y1": 44 } },
  { "op": "edit_location", "location": "Middle", "name": "Centre" }
]
```

```
$ scmjs map edit ums.scx --edits edits.json --out ums-edited.scx
  0  place_unit     Terran Marine · Player 1 · 400,1700 · unit 20
  1  update_units   2 units changed
  2  remove_units   1 unit removed
  3  add_location   4  Ramp · 640,1280–768,1408
  4  edit_location  3  Centre · 896,896–1152,1152
✔ ums.scx: 5 edits · 1 setting changed, 2 units added, 2 units removed, 1 location added, 1 location changed, 2 strings added · written to ums-edited.scx · 4.0 KB
```

Each line is one edit: its place in the list, its kind, and what it did. A placed unit or
sprite is shown with the index it has in the written map, a new location with its number.
The last line counts the change as [`map diff`](#comparing-two-maps) does, where a changed
unit counts as one removed and one added.

| Option | What it does |
| --- | --- |
| `--edits <file>` | The edits: a JSON list, or an object with the list as `edits`; `-` reads it from standard input |
| `--out <map>` | Write the result here instead of over the map; `-` for standard output |
| `--dry-run` | Print the change as `map diff` prints it, and write nothing |
| `--all` | List every edit and every change; long lists are cut otherwise |
| `--starcraft <folder>` | Your copy of the game, for the edits that read it, when it is not in one of the usual places |
| `--json` | What each edit did and the comparison, as data |

| Kind of edit (`op`) | Its fields |
| --- | --- |
| `place_unit` | `unit`, `player`, a position, and any unit properties; `snap` and `check` |
| `move_units` | Units, then a position (for one unit) or `dx` and `dy` in pixels (for any number) |
| `update_units` | Units, then `player` (the new owner) and any unit properties |
| `remove_units` | Units |
| `add_location` | `name`, and `rect` or `tiles` |
| `edit_location` | `location`, then `name`, `rect` or `tiles` |
| `remove_locations` | `locations`, a list of names or numbers |
| `place_sprite` | `sprite` (a sprites.dat id) or `unit` (a unit drawn as a sprite), then `player`, a position, `flipped`, `disabled` |
| `remove_sprites` | `indices`, or `where` with any of `sprite`, `unit`, `player` and an area |
| `set_fog` | `players` (a list of 1 to 8), `mode` (`fog` or `clear`), and an area; the whole map without one |
| `paint_terrain`, `heal_terrain`, `pin_terrain`, `place_doodad`, `scatter_doodads`, `remove_doodads`, `stamp_blend` | [Terrain and doodads](#painting-terrain-and-placing-doodads) |

- **A unit type** is a name ("Terran Marine", "Zergling") or a units.dat id. **A player**
  is 1 to 12; 12 is neutral.
- **A position** is `x` and `y` in pixels, or `tileX` and `tileY` for the centre of a
  tile.
- **An area** is one of `rect` (`left`, `top`, `right`, `bottom` in pixels), `tiles`
  (`x0`, `y0`, `x1`, `y1`) or `location` (a name or number).
- **Units** are named by `indices`, as `map units` lists them, or by `where`: any of
  `unit`, `player` and an area, all of which must hold.
- **Unit properties** are `hitPoints`, `shields` and `energy` in percent, `resources`,
  `hangar`, and the states `cloaked`, `burrowed`, `lifted`, `hallucinated` and
  `invincible`, each true or false. Only what you give is changed.

An index always means the map as it was before the edits, so removing unit 3 early in the
list does not shift what `"indices": [17]` means later in it. A `where` looks at the map
as the earlier edits left it, units placed by them included. A `where` that matches
nothing is not an error; the edit's line says "no unit matches".

An edit that cannot be done stops the list. The error names it by its place in the list,
counted from 0, and the map is left alone:

```
$ scmjs map edit ums.scx --edits bad.json
✖ edits[1] (remove_units): there is no unit 99: the map's units are 0 to 20
  Nothing was changed: the edits are applied together or not at all.
```

Edits that are refused include a unit or location name the map does not have, an index
past the end or already removed by an earlier edit, a position or rectangle off the map, a
field the kind of edit does not take, a second location with a name already in use, and
any change to Anywhere. A file that is not JSON, or an entry that is not an edit, makes
the command exit with 2; an edit the map refuses makes it exit with 1.

A unit's position is used as given, and nothing is checked against the terrain or other
units, unless the edit asks. Both of these read the unit tables and the tileset from [your
copy of StarCraft](#commands-that-need-starcraft):

- `"snap": true` puts a building on the building grid, as the editor places it. Without
  it, give the building's centre in pixels: a Command Center is 4 by 3 tiles, so with its
  top-left corner at tile 8,52 its centre is 320,1712.
- `"check": true` refuses a position the editor would refuse: unwalkable ground for a
  unit, unbuildable ground for a building, another unit in the way.

A list with neither, and with no terrain or doodad edit, needs no copy of the game.

A sprite is placed by its sprites.dat id, or as a unit sprite by the unit's name. Fog is
set per tile, so an area in pixels covers every tile it touches. The edits go through the
editor's own plugin host, the one `map run` uses, so a unit or location is written as a
plugin's `api.document.edit` would write it.

### Painting terrain and placing doodads

Terrain and doodad edits go in the same list as the others. Apart from pinning a whole
area, they read the tileset from [your copy of StarCraft](#commands-that-need-starcraft).
This list turns a flat map into the one pictured: lakes, a plateau with a ramp down, and
rubble.

```json
[
  { "op": "paint_terrain", "terrain": "Water", "cover": 0.12, "grain": 10, "seed": 7, "symmetry": "rot180" },
  { "op": "paint_terrain", "terrain": "High Dirt", "tiles": { "x0": 20, "y0": 16, "x1": 44, "y1": 40 }, "shape": "ellipse" },
  { "op": "place_doodad", "doodad": "ramp", "tileX": 30, "tileY": 38, "within": 8 },
  { "op": "scatter_doodads", "doodad": "Dirt", "density": 0.03, "seed": 3 }
]
```

```
$ scmjs map edit ridge.scx --edits terrain.json
  0  paint_terrain    Water · 2,080 tiles changed · 25 × 20 tiles at its widest, within 0–63, 0–63
  1  paint_terrain    High Dirt · 866 tiles changed · 26 × 24 tiles at its widest, within 19–44, 16–41
  2  place_doodad     Cliff #13 · 34,39 · 6 × 6 · doodad 0
  3  scatter_doodads  22 doodads placed
✔ ridge.scx: 4 edits · 5 sections changed · written to ridge.scx · 12 KB
```

![The map after the four edits: lakes mirrored through the centre, a plateau of high dirt with a ramp at its foot, rubble scattered on the dirt](images/cli-map-edit-terrain.webp)

| Kind of edit (`op`) | Its fields |
| --- | --- |
| `heal_terrain` | An area (the whole map without one), `strategy` (`multi`, `single` or `context`) and `handLaid` |
| `pin_terrain` | An area (the whole map without one), `handLaid` and `on` |
| `paint_terrain` | `terrain`, optional area and shape controls below |
| `place_doodad` | `doodad` and its top-left `tileX` and `tileY` or two ramp `points`. Optional `within`, `force`, `seed` |
| `scatter_doodads` | `doodad`, and an area (the whole map without one); `count` or `density`, `seed`, optional `decoration` |
| `remove_doodads` | `indices`, as `map doodads` lists them, or `where` with `doodad` and an area |
| `stamp_blend` | Its top-left `tileX` and `tileY`, and `blend` (an id), or `from` with `tiles` of that map. Optional `whole`, `pin` |

**Terrain** is a name or id that [`map terrain`](#listing-terrain-and-doodads) lists. It
is painted with the editor's isometric brush, so the edge forms on its own: a cliff where
the height changes, a shore beside water. A plateau is high ground painted on low ground.
The brush works on diamonds four tiles wide and two high, so an area is rounded to the
nearest diamonds and takes the brush's outline. Some joins have no tile in a tileset, such
as water against jungle in Jungle World. Where painting the area at once would leave such
a join, it is painted a diamond at a time, as the editor's brush paints. Any tile still
left blank (black, in the editor and the game) is counted in yellow after the edit.

| Field of `paint_terrain` | What it does |
| --- | --- |
| `shape` | `rect`, the area itself, `ellipse` inside the area, `polygon` or `path` |
| `points` | Tile coordinates `{x,y}` in order. At least 3 for a polygon or 2 for a path, up to 64 |
| `width` | Full path width in tiles, from 2 to 128. Defaults to 6. A point can override it with its own `width` |
| `curve` | Set to `true` to smooth a path through the points |
| `roughness` | How uneven the edge is, in tiles from 0 to 8. An ellipse, polygon or path has a natural edge without it, more uneven the larger it is; `0` gives the exact shape. A `rect` is exact unless you give it one |
| `cover` | From 0 to 1: paint that share of the area, in patches, instead of all of it |
| `grain` | How large a patch is, about, in tiles: 8 without it |
| `seed` | Controls the patches and the individual tile variations, even without `cover`. Defaults to 1 |
| `symmetry` | Repeat the stroke at its images: `h` (left and right), `v` (top and bottom), `hv` (all four), `rot180`, and on a square map `rot90`, `diag` and `adiag` |

**Paths and polygons** use absolute tile coordinates, including the far map edge. A
polygon closes itself. A path tapers between widths. For example, to paint a river across
a 64 × 64 map, use this edit.

```json
{ "op": "paint_terrain", "shape": "path", "terrain": "Water",
  "curve": true, "roughness": 1, "seed": 3,
  "points": [{"x":0,"y":32}, {"x":20,"y":29,"width":10}, {"x":42,"y":36}, {"x":64,"y":32}] }
```

**Natural edges** come from the seed, so another `seed` gives another shoreline. On an
ellipse, polygon or rect, bays cut in by up to the roughness and headlands reach out by a
third of it, so the shape keeps about the size you asked for. The side of a rect that lies
on the map's edge stays full. Use `"roughness": 0` where a size has to be exact, such as a
crossing or a channel for a bridge.

An optional area limits the brush centres before symmetry. Transitions can extend beyond
the area. Check narrow strokes and rough edges in the preview because the isometric grid
can leave gaps.

Every shape spares pinned tiles and the tiles under placed doodads, so a stroke never
strands a doodad without its picture. To paint where a doodad stands, remove it first with
`remove_doodads`.

**Pin** protects tiles from painting and healing. Set `handLaid` to `true` to select only
tiles the isometric data cannot reproduce, such as custom blends. This requires isometric
data. Set `on` to `false` to unpin. Pins are stored in a .scm or .scx archive. A bare .chk
cannot store them. Placing a doodad can still cover pinned tiles.

**Heal** starts with the editor's [Heal brush](guide.md#heal). It compares each tile with
its neighbours, including those just outside the area. Only tiles inside the area can
change. It skips pins and placed doodads and keeps the gameplay flags of every tile. When
the map's isometric data is up to date and describes most of its ground, it also skips
tiles that look hand-laid, such as a custom blend, and the report counts them. Set
`handLaid` to `true` to heal those too. Otherwise the report says hand-laid ground could
not be told apart, and the heal works on every tile as before.

- `multi` (default) then tries overlapping 2×2 patches around the remaining seams, worst
  first. A smooth neighbour may change to complete a transition. Each patch has to remove
  at least one visible seam without adding a new one. The report includes `patches`, the
  number of patches improved, and `extraSeamsRemoved`, the number of seams they cleared
  beyond the brush alone.
- `single` stops after the brush. Use it to compare or to limit edits to individual tiles
  on seams.
- `context` runs the brush and patches with a preference for tiles in the surrounding 7 ×
  7 area and smooth joins seen in the same direction on this map. It always skips tiles
  that look hand-laid. Use pins for details you want to keep on maps without reliable
  ISOM. The report counts the tiles the context decided: those laid otherwise than a heal
  without it would lay them. The [AI tools](ai-tools.md#blend-with-nearby-terrain) can
  also use same-tileset reference maps.

When nothing changes the report says why. For pictures of a proposed edit, see [Inspect
and blend terrain](ai-tools.md#inspect-and-blend-terrain).

**A doodad** is an id, a name such as "Jungle #180", a category's name for any one of its
doodads, `ramp` for whichever of the tileset's ramps fits, or `bridge` for whichever of
its bridges fits. `place_doodad` is refused where StarEdit would refuse it: a doodad goes
on the ground it is drawn for, and a ramp only on the cliff shape it was drawn for.
`within` says how many tiles around to search for a place where the doodad fits. That is
the way to place a ramp: paint the plateau, then ask for `ramp` within a few tiles of its
edge. `force` places one doodad, named by its id, whatever is under it. When a doodad does
not fit, the error says why (another doodad's tiles in the way, or which ground is under
it) and where the nearest place it fits is.

Each `paint_terrain` result says how far the terrain reaches once painted: its widest run
across and down, and where it lies, measured as `map terrain` reads the map. The brush's
diamonds and shores reach a little past the area, so a lake asked for 16 tiles across
measures about 20.

For **a ramp that connects two tiles**, give `place_doodad` the doodad `"ramp"` and two
`points`, for example `[{"x":32,"y":28},{"x":32,"y":48}]`. Pick one walkable tile on each
side of the cliff. The search starts near the midpoint unless you give `tileX` and
`tileY`. It tries up to 40 legal candidates within the search area (`within` defaults to
8), skipping pins and placed doodads. The first ramp that opens or shortens the walk wins.
If none fits, the edit fails and the file stays unchanged. Try a longer diagonal cliff
edge or move the search. You cannot combine this with `force`. A category's name works
too: only its ramps and bridges are tried.

For **a bridge across water**, give the doodad `"bridge"` and two `points`, one on each
bank. Six of the eight tilesets have bridges; Ashworld and Installation have none. A
bridge is drawn for water four to six tiles wide running on one of the isometric
diagonals, two tiles across for one down, so it fits almost no river painted any other
way. When none fits, the edit shapes one: it clears the stretch of river where the line
between the points crosses it, paints it again as a straight channel five tiles wide on
the diagonal nearest the river's own direction, joined to the river on both sides, and
places the bridge there. The result names the area it reshaped. The bridge has to open the
walk between the points, as a ramp does. For final checks on a whole proposal, see [Design
terrain and check ground routes](ai-tools.md#design-terrain-and-check-ground-routes). This
works for water running east–west or on a diagonal. A river running north–south, or a
crossing at a sharp bend, may take no bridge: choose points where the river runs straight
for about 20 tiles.

`scatter_doodads` places `count` doodads, or as many as cover the `density` share of the
area's tiles (0.1 without either), each where it fits and whole inside the area. A
category scatters a mix of its doodads. When no more fit, fewer are placed, and the line
says so. `remove_doodads` puts the ground under a doodad back.

To grow clusters, use `doodad` set to `vegetation` (trees and bushes), `trees`, `bushes`
or `rocks`. The tileset's categories and sprite names determine which are available. Use
`map doodads --category vegetation` to see the choices. You can also give any palette id
or category with `"decoration":{}` to use the same rules. Ordinary categories and ids keep
the original scatter behaviour when you omit `decoration`.

```json
[
  { "op": "scatter_doodads", "doodad": "trees", "count": 12, "seed": 4,
    "decoration": { "ground": "Dirt", "near": "Water", "distance": 7, "clusters": 3 } }
]
```

- `ground` must cover the entire footprint. `near` keeps each decoration off that terrain
  and within `distance` tiles of it, measured from the closest footprint tile. The
  distance ranges from 1 to 32 and defaults to 6. Either terrain can be omitted.
- `clusters` requests 1 to 64 groups. The default is one per five objects, up to 12.
  `spacing` leaves 0 to 12 tiles between footprints, including existing doodads. It
  defaults to 1. Without `count`, the target is the density times the number of eligible
  sites divided by average footprint area, rounded and capped at 2,000.
- Decoration respects the editor's placement rules, skips ramps and unit overlays, and
  reserves pins, starts, buildings and resources. It keeps a `routeBuffer` of 1 to 12
  tiles (default 2) around existing walks between starts and to natural expansions.
  [Terrain plans](ai-tools.md#decorate-a-shoreline) also protect explicit routes. Place
  scenery after shaping the terrain so the walks reflect the intended layout.

The result's `decoration` report includes `target`, `placed`, `shortfall`,
`eligibleSites`, `clusters` and `protectedWalks`. Eligible sites are possible top-left
tiles before placing this batch. Overlapping sites compete for space.

Painting terrain does not move what stands on it: a unit can end up in a lake, or a start
location on a cliff. Look at the result with [`map preview`](#a-picture-of-a-map) and run
[`map check`](#checking-a-map). Some older editors save a map without the isometric
terrain data the brush paints with. Such a map cannot be painted by terrain type until the
editor's Terrain palette rebuilds that data; `map terrain` tells you when that is the
case. Starting with the same map and tileset, repeating the same list paints the same
individual tiles.

#### Laying a blend from another map

`stamp_blend` lays a [blend](#listing-blends) from another map of the same tileset, as its
maker laid it. Name the maps it may come from with `--blend-from`, which takes maps or
folders of maps. Paint the ground the blend sits on first.

```json
[
  { "op": "paint_terrain", "terrain": "High Dirt", "tiles": { "x0": 26, "y0": 2, "x1": 62, "y1": 62 } },
  { "op": "stamp_blend", "blend": "60ac42b5", "tileX": 34, "tileY": 8, "pin": true }
]
```

```
$ scmjs map edit ridge.scx --edits pit.json --blend-from palettes/
  0  paint_terrain  High Dirt · 2,790 tiles changed · 38 × 62 tiles at its widest, within 25–62, 1–62
  1  stamp_blend    blend 60ac42b5 from pits.scx · 34,8 · 18 × 12 · 143 tiles laid · 7 of them unwalkable · no seam with the ground around · 143 tiles pinned
✔ ridge.scx: 2 edits · 3 sections changed · written to ridge.scx · 10 KB
```

- `blend` is an id from `map blends`. `tileX` and `tileY` are where its top-left tile
  goes. Its holes leave the map as it is.
- In place of `blend`, `from` and `tiles` take part of a map: `from` is the file name of
  one of the `--blend-from` maps and `tiles` a rectangle of that map (`x0`, `y0`, `x1`,
  `y1`), not of the map being edited. The hand-laid tiles inside are taken. With `whole`,
  every tile is, the ordinary ground between the pieces too. This is how to take part of a
  landscape, or a blend together with its surroundings.
- The blend's own tiles are never changed. The ground beside it is
  [healed](guide.md#heal): a tile there is traded for a look-alike that meets the blend
  better and plays the same.
- `pin` [pins](guide.md#pin) what was laid, so later painting and healing leave it alone.
  Pins need a `.scm` or `.scx`.
- The line says how many of the blend's joins with the ground show. It also says when the
  ground here is not the terrain the blend sits best on, and when the blend shows many
  joins on any ground, which makes it a piece of something larger. A blend that was
  already sliced along a side in its own map is named with that side.
- When the blend covers part of a cliff, a shore or another blend, or stands against one
  with a seam, the line says so and gives the nearest clear place: plain ground of the
  terrain it sits on, away from pins, doodads, units and start locations. The edit still
  goes through, because laying one piece over another is sometimes what you want. Undo it
  or use `--dry-run` first when it is not.
- An edit is refused when part of the blend would fall off the map, or when it would cover
  a placed doodad. `remove_doodads` clears the way.

A blend changes how the map plays as well as how it looks. Its cliff pieces block walks,
and its tiles may not be buildable. Run [`map check`](#checking-a-map) and, on a melee
map, [`map analyze`](#a-maps-layout) after laying one.

### Triggers and strings as text

A map's triggers and strings can live beside it as text files. In git a change to them
shows as a diff; in any text editor you can search and replace across a hundred triggers.
Then they go back into the map.

```sh
scmjs map triggers export mymap.scx > triggers.txt
scmjs map triggers import mymap.scx triggers.txt
```

`triggers export` prints the triggers in the text form the editor's trigger window uses
(the [trigger reference](triggers.md) lists every condition and action in it), or writes
them to `--out`. A file name ending in `.trg` writes the raw trigger records instead: the
file SCMDraft's Export Triggers makes and reads. `--briefing` exports the mission
briefing's triggers.

`triggers import` replaces the map's triggers with the file's, or adds them after the
map's own with `--append`. Text the map cannot resolve, such as a condition it does not
know or a location it does not have, is refused with its line number, and nothing is
written. A file with no triggers in it is refused too (exit 2), because importing it would
remove every trigger from the map; an export that failed and left an empty file would do
exactly that. `--allow-empty` imports it when that is what you mean. A `.trg` of mission
briefing triggers is refused as ordinary triggers, and a `.trg` of ordinary triggers is
refused with `--briefing`. `-` as the file reads the text from standard input, so one
map's triggers can go straight into another:

```sh
scmjs map triggers export a.scx | scmjs map triggers import b.scx -
```

```sh
scmjs map strings export mymap.scx > strings.txt
scmjs map strings import mymap.scx strings.txt
```

The strings file has one string a line: the string's number, a tab, and its text, with the
game's colour codes written as `<XX>`. A `#` starts a comment. `strings import` sets each
numbered string in place and adds any numbered past the end. Nothing is renumbered,
because the map's triggers and locations refer to strings by number; a line you take out
leaves that string as it is. A file with no strings in it, or one that gives a number on
two lines, is refused.

Both imports take `-` for standard input, `--dry-run` to say what would change and write
nothing, and `--json` for the result as JSON.

### Editing triggers or strings in your editor

`edit` exports, opens the text in your editor, and imports it when you close the editor:

```sh
scmjs map triggers edit mymap.scx
scmjs map strings edit mymap.scx --editor "code --wait"
```

The command waits until the editor is closed. If you saved a change, the text is imported
as `import` reads it and the map is written. If you saved nothing, or only a comment, the
map is left alone and the command says nothing changed.

Text that cannot be read, such as a condition the map does not know or a strings line that
is not a number and a tab, is not imported and the map is left alone. The error gives the
line. The file you edited is kept with your changes in it, and the command prints its path
and the `import` command that brings it in once you have fixed it. The same happens when
the map cannot be written, such as a read-only file: your text is kept, and the command
says how to bring it in. Taking every trigger out in the editor takes them out of the map;
taking every string line out changes nothing. `--json` gives the result as JSON.

The editor is `--editor`, or else the `VISUAL` or `EDITOR` setting as git uses them, or
else Notepad on Windows and vi elsewhere. An editor that opens a window has to be told to
wait for it to close, or the command sees the file unchanged straight away: `code --wait`,
`subl -w`, `gedit -s`. `triggers edit --briefing` edits the briefing's triggers. An empty
`--editor` is refused, and so is vi when the command has no terminal to give it (in a
script or a pipe), rather than waiting for keys that never come.

### Removing unused strings

`scmjs map strings prune ridge.scx` is the string editor's Delete Unused. A string that no
trigger, location, name, force, sound or setting refers to is blanked, and the blank slots
at the end of the table are dropped. Nothing is renumbered, so the triggers still point at
the right strings. `--dry-run` lists what would go and writes nothing; with `--out`, the
map is written there even when nothing was removed.

### Making a map smaller

`scmjs map optimize` removes from a map what the game never uses, and compresses the rest
as tightly as the game can still read. It writes over the map unless `--out` names another
file; `--dry-run` says what would go and writes nothing. A table shows what each step
saved:

```
$ scmjs map optimize "(3)Defenders of the Galaxy.scm"
✔ (3)Defenders of the Galaxy.scm: 44 KB → 36 KB (−17.7%) · written to (3)Defenders of the Galaxy.scm

  Step                                           Saved
  Unused sounds    none                          -
  Other files      none                          -
  Unused strings   23 strings                    243 B
  Editor sections  skipped: with --strip-editor  -
  Compression      PKWARE, rewritten             7.5 KB

Removed
  string    21 - Defend your Nexus at all costs.  nothing in the map refers to it
  …
```

In order, the steps are:

- Sounds that no trigger or briefing plays and the sound list does not name, and the sound
  list's entries for files the map does not hold. A sound only the list names stays: it is
  in the Sound Editor, waiting for a trigger.
- Any other file in the archive that nothing in the map names, listed one by one.
- The strings nothing refers to, as [`strings prune`](#removing-unused-strings) drops
  them.
- With `--strip-editor`, the sections only editors read (below).
- Every file compressed again. PKWARE is the default, since every version of the game
  reads it. A map that was already in zlib, which only Remastered reads, gets the smaller
  of the two. `--compression zlib` or `--compression pkware` chooses one, and the map is
  then written with it even when that comes out larger, since the option is there to
  decide which versions of the game can read the map.

Some files are kept whether or not anything refers to them. The game itself opens a few
files by name: `(attributes)`, `(signature)` and the marks Blizzard's own maps and the
ladder maps carry, such as `blizzard_2.cnd`. TrigScript's, Magenta's and the editor's
build files stay (`trigscript\`, `magenta\`, `scmjs\`), as do files the archive holds
without a name. A sound StarEdit imported is stored with the game's own sound compression,
which gives up a little quality to make the file about four times smaller. The editor can
read that compression but cannot write it, and storing the sound any other way would make
the map larger, so such a file is kept exactly as it is stored. A file stored in zlib is
recompressed in a map written with PKWARE, because 1.16.1 could not read it otherwise.
`--keep` names another file to keep, once per file: `--keep "notes\"` keeps a folder. The
command tells you when the map has no file by a name `--keep` gives.

A map built from a TrigScript script keeps its scenario as it was built, so the editor
still opens the map you were editing; only its stray files and its compression change. A
map whose triggers write to the game's memory (an EUD map) keeps every string, since such
a map can reach a string by its place in the table.

`--strip-editor` also drops `ISOM`, `TILE`, `DD2`, `IVER`, `IVE2`, `IOWN`, `UPUS`, `SWNM`
and `WAV`, the sections the [CHK reference](chk-format.md) marks as read by editors only,
with the strings and sounds only they named. The map plays the same, but an editor that
opens it has no isometric terrain to paint, no doodads to select, no sound list and no
switch names. It is the Save dialog's *Smallest that plays* for these sections; keep the
original to go on editing.

Before anything is written, the result is opened again as the editor would open it. When
the map cannot be made any smaller, nothing is written over it; `--out`, or standard
output when the map came from a pipe, still gets the map unchanged, and the list is headed
*Would go*. `scmjs map diff` between the original and the result shows only what was
removed.

### The archive as a folder

A map file is an archive: the scenario, `staredit\scenario.chk`, with the map's sounds, a
TrigScript script's files and anything else put in it. `scmjs map unpack` writes those
files into a folder at their paths in the archive, and `scmjs map pack` puts the folder
back together:

```sh
scmjs map unpack ridge.scx            # → ridge/staredit/scenario.chk, ridge/staredit/wav/…, ridge/archive.json
scmjs map unpack ridge.scx --list     # the files and their sizes, nothing written
scmjs map pack ridge                  # → ridge.scx again, beside the folder
```

`archive.json` in the folder records what the files cannot: the map's name, how the
scenario was compressed and whether it was encrypted, whether the archive had a file list,
and the files a protected map keeps without a name, which go under `stored/` byte for
byte. `pack` writes the archive as `archive.json` says, so an unpacked and repacked map
reads the same in the editor and the game.

A sound StarEdit stored with the game's own sound compression comes out as a plain WAV,
with its stored form kept under `stored/` beside it; as long as the WAV is unchanged from
what `unpack` wrote, `pack` puts back the stored form, so the map does not grow. A sound
you changed goes in as plain PCM, which is larger, and `pack` says so; `map optimize`
cannot make it smaller again. A folder with such sounds has `archive.json` version 3,
which versions of scmjs before 0.13.4 refuse rather than pack wrongly.

A file you add to the folder goes into the map at its path: a sound dropped into
`staredit/wav/`, a script's file under `trigscript/`. `--compression none|pkware|zlib`
changes how every file is stored, and `--out` names the folder or the file to write.
`pack --out -` writes the map to standard output; `pack --dry-run` builds and checks it
and writes nothing.

`unpack` never mixes two maps in one folder. Unpacking a map again over its own earlier
unpack replaces it, and a file the map no longer has is removed. A folder that holds
another map's unpack, or files changed or added since the unpack, is refused unless you
pass `--force`, so your edits are never thrown away silently. A folder that holds
unrelated files is refused even with `--force`. `--out -` is refused, since `unpack`
writes a folder.

Nothing is parsed or rebuilt along the way: the folder holds the archive's files exactly
as they are. A map the editor built from a TrigScript script unpacks into its built
scenario and the `scmjs/` files holding the source, and packs back into the same built
map. The packed file is opened as a map before it is written, so a folder whose
`scenario.chk` is not a valid scenario is refused (exit 2).

With `--text`, the scenario itself is written as text files under `scenario/` instead of
the one binary `staredit/scenario.chk`, so the map can be kept in git and read and merged
as text. [A map as a folder of text](#a-map-as-a-folder-of-text) explains the folder.

### Building a TrigScript map

The editor builds a map with a [TrigScript](trigscript.md) script every time it saves it:
the script's `trigger()` calls become triggers in the map, and its `program()`s are built
into the file. `scmjs map build` does the same without the editor, so a map kept in git
can be built where it is checked, and a script edited outside the editor can be applied
from the terminal.

```
$ scmjs map build maps/ridge.scx --test
✔ ridge.scx: 12 triggers → #4–#15 · 2 programs (Remastered) · 7 tests passed · written to maps/ridge.scx · 48 KB  TrigScript 4.4.0, TypeScript 6.0.3
```

The line ends with the versions of TrigScript and TypeScript that built the map.

The command builds the script stored in the map, with the copies of libraries stored
beside it. It is compiled against the map's names, settings and placed units, as the
editor compiles it. The built file opens in the editor as the map you were editing, with
the build kept beside it, just as a map saved in the editor does.

| Option | What it does |
| --- | --- |
| `--out` | Writes the built map to another file |
| `--test` | Runs the script's tests first, in the simulator; a failing test stops the build. A map whose script settings make tests guard the build runs them without the flag |
| `--check` | Compiles (and tests, with `--test`) and writes nothing: the check for a pull request |

An error in the script is printed as `main.ts:12:5 error …`, and a failing test with its
name and line. The command then exits with 1 and writes nothing.

The compiler is TrigScript's own, the version this release of the editor ships, so the
command and the editor build the same map. It compiles with TypeScript 6, which is not
part of the command: install it in the map's project (`npm install typescript@6`) or
globally (`npm install -g typescript@6`). A sound of two seconds or more is encoded as Ogg
Vorbis with an encoder the command fetches once, unless the project has
`wasm-media-encoders` installed.

Two things differ from the editor. In the tests, a unit type's hit points come only from
the map's own unit settings: the editor falls back on the game's unit data for a type the
map leaves at its defaults, and the command does not have that data. A test that counts on
a Marine's 40 hit points should set them in the map. And programs that other plugins add
to a build are not built here: a map with Magenta's triggers is refused; build it by
saving it in the editor instead.

### A map's script as files

A map with a script keeps the script's files inside it. `scmjs map script` takes them out
and puts them in, so a script can be written in any editor and a map can be given one
without opening the editor. `import` puts files into the map and says at once whether the
script compiles:

```
$ scmjs map script import ridge.scx script/
ridge.scx: arrive.ts, main.ts added · written to ridge.scx · 4.3 KB
main.ts:4:18 error There is no locations.Gate in the map. It has locations.Base, locations.Nest, locations.Middle, locations.Anywhere.
✖ 1 error in the script. The files are kept in the map: import the corrected ones.
```

The script named a location the map does not have, and the error lists the ones it has.
The files are in the map all the same, so the corrected file alone is enough:

```
$ scmjs map script import ridge.scx script/main.ts
ridge.scx: main.ts changed · written to ridge.scx · 4.3 KB
✔ compiles: 2 triggers · TrigScript 4.8.0, TypeScript 6.0.3
The map's triggers are as they were: scmjs map build applies the script.
```

Importing never changes the map's triggers.
[`scmjs map build`](#building-a-trigscript-map) makes them from the script.

A file goes in under its own name, so `script/main.ts` is `main.ts`. A folder adds every
`.ts` and `.tsx` file in it, at its path inside the folder, so `script/quests/shop.ts`
becomes `quests/shop.ts`; declaration files and `node_modules` are skipped. `-` reads
`main.ts` from standard input. A script starts at `main.ts`, and the other files are
imported from it. Files that are not named stay as they are; `--remove quests/old.ts`
takes one out. The command exits with 1 when the script does not compile, and `--out`
writes the map to another file.

`export` gives the files back. With no folder it prints them, each under a line with its
name when there is more than one, and says on standard error whether the map's triggers
are built from the current script. Naming files prints only those, and `--out` writes them
into a folder:

```
$ scmjs map script export ridge.scx --out script
✔ ridge.scx: 2 files, 362 B · applied: triggers #4 to #5 of the map are this script's
  main.ts → script/main.ts
  arrive.ts → script/arrive.ts
```

"Applied" means the map's triggers are what the files compile to. "Not applied" means the
files changed since the last build, or were never built.

`api` looks up what a script can call. With no words it lists every function, type and
table by name; with words, it prints the declarations that contain all of them, each with
its documentation. `--map` uses that map's own names, so its locations, switches and
sounds are there as a script writes them:

```
$ scmjs map script api bring --map ridge.scx
// ── Conditions ──
/** Bring — Player, Unit, Location, Comparison, Amount */
declare function bring(player: Player, unit: UnitType, location: Location, comparison: Comparison | number, amount: number): Condition;
…
```

The [TrigScript guide](trigscript.md) explains the language. For a script with media
files, or to see every file of the archive, use [`map unpack`](#the-archive-as-a-folder).

### Running a plugin over a map

`scmjs map run` gives a plugin the editor's [plugin API](plugins.md) with a map open and
no editor around it. The plugin can be a folder with a `plugin.json`, the manifest itself,
a single script file, `github:owner/repo` or a URL: whatever Plugins ▸ Add takes, and a
file on your disk too. A script is a file that exports `activate(api)` as a plugin's entry
does, so a few lines that read or change a map need no plugin around them:

```js
// starts.mjs
export default (api) => {
  const starts = api.document.scenario().units.filter((u) => u.unitId === 214);
  api.ui.status(`${api.document.info().name}: ${starts.length} start locations`);
};
```

```
$ scmjs map run starts.mjs "(4)Crossing.scx"
ℹ Crossing: 4 start locations
✔ (4)Crossing.scx: starts ran · the map is unchanged
```

A script that changes the map, run with `--dry-run` to see the change first:

```js
// gate.mjs
export default (api) => {
  api.document.update("Name switch 1", (tx) => tx.switches.setName(0, "Gate is open"));
};
```

```
$ scmjs map run gate.mjs ridge.scx --dry-run
…
✔ ridge.scx: gate ran · 1 setting changed, 1 string added · not written (--dry-run)
```

What the plugin would show is printed as it happens: its status line, its toasts, and the
warnings and errors in its log. Dialogs and panels are registered but show nothing, and a
request for a file gets no file. What the plugin writes to the console goes to standard
error, an error as one line, so standard output holds only the command's own result.
`--command <id>` runs one of the commands the plugin registered, with `--arg` values as
its arguments (`--arg` without `--command` is refused); `--json` includes what the command
returned. If a plugin's command starts work and returns without waiting for it, the
command line waits for that work: until the timers and file reads the plugin started are
done, for ten seconds at most. A plugin that shows its findings only in a dialog, as
Repair's Repair Map… does, shows nothing here; run it in the editor instead.

A folder whose `plugin.json` names a build that is not there yet (a plugin cloned and not
built) is run from its source, as `scmjs plugin dev` serves it. A path that does not
exist, a file that is not a plugin, or a folder without a `plugin.json` is reported in one
line (exit 2).

The map is written back only when the plugin changed it (`--out` writes it elsewhere, even
unchanged, and a map read from `-` always goes on to standard output), and the last line
says what changed, in the terms of [`map diff`](#comparing-two-maps). `--dry-run` prints
that comparison in full and writes nothing. Saving is the command's job:
`api.document.save()` writes nothing and resolves true, since the command writes the map
at the end, and `api.document.saveAs()` resolves false, having no dialog to show. A plugin
written in TypeScript needs TypeScript installed, as `map build` does; a built plugin or a
JavaScript script needs nothing more.

With [a copy of StarCraft](#commands-that-need-starcraft) on the computer, the plugin has
the game's data as it does in the editor: the map's tileset, so the terrain types, the
isometric brush and the doodads work, and the unit tables, so a unit's size and the
placement check do. `api.tileset.load()` and `api.data.load()` answer true. Without a
copy, those parts of the API do nothing and leave a note saying what they needed, and
everything else works as before. `--starcraft <folder>` names the copy, and `--no-game`
runs without one, which is how the plugin will run on a build server. `--json` says which
copy was used.

This is the editor's own plugin host, so a plugin's logic runs as it does in the editor.
You can try a plugin from a terminal, or run it over many maps from a shell loop, before
anyone installs it.

## Maps in git

A map file is binary, so git on its own can only say that it changed, and cannot merge two
changes to it. scmjs gives git a way to read maps as text and to merge them part by part,
and gives a pull request Check Map's findings.

### A map in git, and an old version back

In the folder that holds your maps:

```sh
scmjs init --git                  # once: makes the folder a git repository that reads maps as text
git add .
git commit -m "Ridge as it was sent"
```

Edit and save the map as usual, in the editor or with scmjs, then see what changed and
commit it:

```
$ git diff
@@ -1,7 +1,7 @@
 # scmjs map dump 2

 ## Map
-  Name         Ridge
+  Name         Ridge, revised
…
$ git commit -am "Rename to Ridge, revised"
$ scmjs map log ridge.scx
ridge.scx · 2 commits

8358aac  2026-11-15 23:33  Rae  Rename to Ridge, revised
         name changed

74dca6f  2026-11-15 23:33  Rae  Ridge as it was sent
         map added: 64 × 64 Jungle World, 16 units, 1 location, 0 triggers
```

To get an earlier version back, name its commit: the short hash `map log` shows
(`74dca6f`), or `HEAD~1` for the one before the last commit.

```sh
scmjs map diff ridge.scx --rev 74dca6f            # what going back would change
git restore --source=74dca6f ridge.scx            # the map as it was then, in place of yours
git show 74dca6f:ridge.scx > ridge-as-sent.scx    # or as a copy beside it
```

`git restore` replaces only the file. Every version stays in the history, so
`git restore ridge.scx` brings the newest back again, and committing the restored map
makes the old version the newest. If the map is open in the editor, close it before you
restore, or the next Save writes the open copy over the one you brought back.

That is all one person needs. The sections below cover what `init` set up and the rest:
[checks on GitHub](#checking-maps-on-github), [diffs](#reading-maps-in-git-diff), [a map's
history](#a-maps-history), [merging two people's changes](#merging-in-git), and keeping a
map [as a folder of text](#a-map-as-a-folder-of-text) in place of the map file, which
`scmjs map pack` builds back into the map.

### Setting up a folder of maps

`scmjs init` sets a folder of maps up for git and GitHub in one command. Run it in the
folder, or name the folder:

```
$ scmjs init maps
maps · 5 maps · in the git repository ladder
  ✔ .gitattributes                 written: maps diff as text and merge part by part
  ✔ .gitignore                     written: the .bak files Save leaves, map test's replays and clips
  ✔ ../.github/workflows/maps.yml  written: checks the 5 maps on push and pull request; scmjs 0.13.3
  ✔ README.md                      written: lists the 5 maps, and the commands
  ✔ git config diff.scmjs          set: textconv, xfuncname, cachetextconv
  ✔ git config merge.scmjs         set: name, driver
ℹ The workflow is at the repository's top, where GitHub reads it, and checks maps/ from there.
```

What it writes:

- `.gitattributes` has git read `.scx`, `.scm` and `.chk` files through `scmjs map dump`,
  so `git diff` and `git log -p` show what changed inside a map, and merge them through
  `scmjs map merge`, so two branches that changed one map in different places merge.
- The git settings (`diff.scmjs.textconv`, `.xfuncname` and `.cachetextconv`, and
  `merge.scmjs.name` and `.driver`) tell git what those lines mean. Git settings belong to
  a clone rather than to the repository. `init` sets them in the clone the folder is in,
  and everyone who clones the repository runs `scmjs init` once too; it writes nothing
  that is already there. `git diff` and `git merge` run `scmjs` by name, so it has to be
  installed (`npm install -g @scm-js/cli`); `init` says so when it is not.
- `.github/workflows/maps.yml` runs the [scmjs action](#checking-maps-on-github) on every
  push and pull request. Check Map runs over the folder's maps with `strict` on, so a map
  with errors or warnings fails the run and each finding shows on the pull request beside
  the map. A pull request also gets one comment saying what changed in each map it
  touches, with a picture of where. When a map keeps a TrigScript script, the workflow
  turns `build` on, which compiles the script and writes nothing. The workflow pins this
  version of the action and of scmjs, so runs give the same answers until you change the
  version; the workflow's first lines explain this. GitHub reads workflows only at the top
  of a repository, so for a folder inside a repository `init` writes the workflow at the
  top and points it at the folder's maps.
- `README.md` lists the maps (name, file, size, tileset, players) and the commands people
  need: `map check`, `map dump`, `map diff --rev HEAD`, settling a merge with `map merge`,
  and the git settings a new clone needs.
- `.gitignore` has `*.bak`, the copy of a map the desktop app keeps when Save replaces it,
  `*.tests/`, where `scmjs map test` keeps the replays of failed scenarios, and
  `*.clips/`, where it keeps their clips.

The workflow has no `map test` step: that needs a copy of StarCraft, which GitHub's
runners do not have. A comment in it shows the line for a runner of your own that has the
game.

`init` keeps the maps themselves in git and has git read them through scmjs. The other way
is to keep each map as a folder of text and build the map file from it when you need one:
see [A map as a folder of text](#a-map-as-a-folder-of-text).

Nothing is overwritten. `.gitattributes` and `.gitignore` get only the lines they lack, at
the end. A `README.md` or workflow that is already there is left as it is, and so is a git
setting that holds another value; each is reported on its own line. `--force` replaces the
README and the workflow and sets the git settings; it never takes a line out of the other
two files.

In a folder that is not in a git repository, the files are written and the git settings
are not. Run `scmjs init` again after `git init`, or add `--git` to have the command run
`git init` first; it never runs it unasked.

The workflow checks `.scx`, `.scm` and `.chk` files from the start, so a map of another
kind added later is checked too. Run `scmjs init` on a second folder of the same
repository and its maps are added to the workflow it wrote for the first; a workflow it
did not write is left as it is, and the command says which lines to add to it. The
workflow is strict, so a map that has errors or warnings now would fail every push: `init`
names those maps and gives the `scmjs map check … --write-baseline` line that records
their current findings as a baseline ([A baseline for old
maps](#a-baseline-for-old-maps)).

`--print` writes nothing and prints every file and the `git config` lines instead, to read
first or paste by hand. `--json` lists the files and what became of each (`would-write`
and the like with `--print`), with their text when given `--print` as well. The command
exits with 2 when the folder does not exist. It also exits with 2 when the folder has no
maps of its own but folders inside it do: it names those folders, since `scmjs init maps`
is probably what you meant, and `--force` sets up the folder anyway. `scmjs help init`
shows the command's full help.

### Checking maps on GitHub

The scmjs action runs the command on GitHub for a repository of maps. On every push and
pull request it checks the maps, and on a pull request it says what changed in each map
the pull request touches. This is all a workflow needs:

```yaml
name: Maps
on: [push, pull_request]
permissions:
  contents: read
  pull-requests: write
jobs:
  maps:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: scm-js/scm-js/action@v0.13.0
```

What a run does:

- It installs `scmjs`: the release's single program for the runner, checked against the
  release's `SHA256SUMS` and kept between runs, or `npx @scm-js/cli` with `install: npm`.
  Later steps of the job can run `scmjs` too.
- It runs Check Map over the maps. Each finding shows on the pull request beside its map.
  Errors fail the run, and so do warnings with `strict: true`. A
  [baseline](#a-baseline-for-old-maps) at `.scmjs-baseline.json` (or named with
  `baseline:`) is used when there is one, so only new findings fail. `sarif: true` sends
  the findings to code scanning as well.
- On a pull request, it compares each changed map with the base as `map diff --rev` does,
  and puts one comment on the pull request: a line for each map saying in a few words what
  changed, and the full text of the comparison folded under it. Each later push edits that
  comment rather than adding another. With `pictures: true` it also draws where each map
  changed, as [`map diff --picture`](#where-a-map-changed) does, and the comment links to
  the pictures. GitHub's runners have no copy of StarCraft, so the ground is drawn in
  plain greys, a shade for each kind of tile; the changes are marked as usual.
- With `build: true`, it compiles the TrigScript script of each map that keeps one, as
  `map build --check` does. The script compiles with the repository's own TypeScript when
  `npm ci` has installed it, and otherwise with `typescript@6`, installed for the run.

`maps:` takes globs relative to the repository's top, one per line (`maps/*.scx`); by
default it takes every `.scx`, `.scm` and `.chk` file in the repository. The action's
outputs are `problems` (the errors and warnings found), `new_problems` (those the baseline
does not hold) and `changed_maps` (a JSON list of paths). The [action's
page](https://github.com/scm-js/scm-js/tree/main/action) lists every input, with the
workflow that uses them all.

The action runs only the commands that need no game. `map test`, `map trace`,
`map coverage` and the other commands that play a map need a runner of your own with
StarCraft installed (`runs-on: self-hosted`), where a step after the action can run them:
`scmjs map test map.scx --format github --clips` keeps a clip of each failed scenario to
attach to the run.

### Reading maps in git diff

Once git is told to read maps through `scmjs map dump`, it shows what changed inside them
in `git diff`, `git log -p`, `git show`, and the pull requests of tools that honour
`.gitattributes`. `scmjs init` sets this up. To do it by hand, once in the repository:

```sh
git config diff.scmjs.textconv "scmjs map dump"
git config diff.scmjs.xfuncname "^## .*"
printf '*.scx diff=scmjs\n*.scm diff=scmjs\n*.chk diff=scmjs\n' >> .gitattributes
```

```
$ git diff
--- a/ridge.scx
+++ b/ridge.scx
@@ -100,7 +100,7 @@ ## Strings (20)
   2	Hold the base.
-  3	Force 1
+  3	Renegades
   4	Force 2
```

An edit the text does not spell out, such as painted terrain, shows as its section's line
under `## Sections`, whose hash changed. The second line makes each hunk's heading the
part of the map it is in, as `## Strings (20)` above. (With the value `"^## "` the heading
is a bare `##`; `scmjs init` replaces that value where it finds it.)
`git config diff.scmjs.cachetextconv true` keeps the text of each version, so a long
`git log -p` does not read every map again. git throws that text away only when the
setting's command changes, not when scmjs is updated: if a newer scmjs writes `map dump`
differently and `git diff` still shows the old form, clear the kept text with
`git update-ref -d refs/notes/textconv/scmjs`. The `.gitattributes` lines are committed,
so everyone who clones gets them; the `git config` lines are per clone, or for every
repository on your computer with `--global`.

### A map as a folder of text

`scmjs map unpack --text` writes a map as a folder of text files: the header and players
as JSON, the terrain as a grid, the units, locations and settings as tables, and the
strings and triggers in their usual text forms. Keep the folder in git in place of the map
file, and `scmjs map pack` builds the map from it:

```sh
scmjs map unpack ridge.scx --text     # → ridge/, the scenario under ridge/scenario/
scmjs map pack ridge                  # → ridge.scx, built from the text
```

```
ridge/
  archive.json                 how the archive was stored, as for any unpacked map
  staredit/wav/tone.wav        the map's other files, as map unpack writes them
  scenario/
    map.json                   type, revision, size, tileset, name, players, forces, sounds, switches
    strings.txt                the string table, as map strings export writes it
    triggers.txt               the triggers, as map triggers export writes them
    briefing.txt               the mission briefing, the same way
    terrain.txt                the tiles, a row of the map per line
    under-doodads.txt          the ground under doodads, where it differs from terrain.txt
    isom.txt                   the isometric terrain, a row per line
    mask.txt                   the fog of war, a row per line
    units.tsv                  the units, one per line, in the map's order
    sprites.tsv, doodads.tsv   the sprites and doodads, one per line
    locations.tsv              the locations in use, numbered as triggers number them
    cuwp.tsv                   the Create Unit with Properties slots
    settings/*.tsv             unit, weapon, upgrade and technology settings, one row each
    sections.json              every section of the scenario, in the file's order
    sections/                  the sections kept as they are: IVE2.bin, VCOD.bin, …
```

Each change to the map is then a change to a few lines. Moving a mineral field in the
editor and unpacking again, or editing the line by hand, gives:

```
$ git diff -U1
--- a/ridge/scenario/units.tsv
+++ b/ridge/scenario/units.tsv
@@ -2,3 +2,3 @@
 1	336	1744	214	0x0000	0x0000	0x0000	0	100	100	100	0	0	0x0000	0	0	Start Location
-2	176	1552	176	0x0000	0x0000	0x0010	11	100	100	100	1500	0	0x0000	0	0	Mineral Field (Type 1)
+2	272	1552	176	0x0000	0x0000	0x0010	11	100	100	100	1500	0	0x0000	0	0	Mineral Field (Type 1)
 3	240	1552	176	0x0000	0x0000	0x0010	11	100	100	100	1500	0	0x0000	0	0	Mineral Field (Type 1)
```

so two people who changed different units, triggers or strings merge with git's own line
merge, and a pull request shows the change itself. A conflict is a conflict in the text
file, settled there. Unpacking the map again over its folder is the normal step and needs
no flag; if a text file in the folder was edited since the unpack, `unpack` says which and
stops, so pack the folder first, or pass `--force` to replace the edit.

**Nothing is lost.** Before writing the folder, `unpack` packs it again in memory and
compares the result with the map, section by section; an untouched folder packs back into
the same scenario, byte for byte. A section the editor does not model (`IVE2`, `VCOD`, a
protected map's extra sections), a section the file has more than one copy of, and any
section whose text form cannot hold all of it are kept as bytes under `sections/`, and
`unpack` lists them:

```
$ scmjs map unpack ridge.scx --text
✔ ridge.scx: 24 files · 137 KB · → ridge
  Scenario as text  31 sections · 126 KB in 23 files
  Kept as bytes     IVE2 (not modelled), VCOD (not modelled)
```

A map StarEdit wrote also keeps its string table and its triggers' records beside their
text ("Bytes kept beside"). StarEdit lays out the string table its own way, and leaves
clear a flag in conditions and actions that the text form always sets. As long as the text
still says what it said when the map was unpacked, `pack` writes the kept bytes. A changed
string table is written the way the editor saves one, and a changed trigger is read from
its text, while every trigger whose text is unchanged keeps its record exactly.

**Editing the text.** The text files are what count: `pack` reads each file into the
editor's model of the map and writes each section as the editor would save it.

- In the `.tsv` tables the columns are the fields of the record in the order the file
  stores them; positions are in pixels, owners count from 0 (Player 1) to 11 (neutral),
  and flags are hexadecimal. The `name` column is only there for you to read; `pack`
  ignores it and uses the number columns.
- `terrain.txt` holds a tile id per cell in hexadecimal, the tileset's group times 16 plus
  the megatile within it, so a whole tile group shares its first three digits.
- `strings.txt` and `triggers.txt` are what `map strings export` and `map triggers export`
  write. A trigger in `triggers.txt` spells out its text rather than giving a string
  number, so `triggers.txt` decides what a trigger says: changing a message there adds it
  to the string table (as `map triggers import` does), and the old one stays until
  `scmjs map strings prune`. To change a message in place, change it in both files.
  Triggers name locations by name too, so renaming a location in `strings.txt` alone stops
  the pack with `Unknown location` at the trigger's line: rename it in `triggers.txt` as
  well.
- `map.json` names players' types, races and colours, and the forces' flags, by name;
  `nameString` and the like are numbers in the string table. A colour is one of the 22
  names in [the table under `COLR`](chk-format.md#colr), or its number there.

A file that cannot be read stops the pack, which reports the file and line:

```
$ scmjs map pack ridge
✖ scenario/units.tsv, line 3: x: "abc" is not a number
```

The map's size is in `map.json` and in the shape of every grid, so a map is resized with
`scmjs map resize`, not by hand. `map dump` and the git textconv are unchanged: they read
a map file, which this folder builds.

**TrigScript.** A map built from a TrigScript script unpacks as the editor saved it: the
built scenario as text, beside the script's files under `trigscript/` and `scmjs/`.
Packing the folder does not build the script again; run `scmjs map build` on the packed
map after changing the script.

### Comparing two maps

`scmjs map diff a.scx b.scx` says what changed between two maps, in a map maker's terms:
the name, size, tileset and version; each player's type, race, colour and force; units and
locations added or removed; triggers and briefing triggers added or removed, one line
each; strings added, removed or changed; the archive's other files; and which sections of
the scenario differ at all. A location is shown by the number triggers give it, from 1,
and a string by its number.

```
old.scx → new.scx

Map
  ~ Name           Ridge → Ridge, revised

Triggers +1 −1
  − Player 1: Bring("Player 1", "Terran Marine", "Middle", At least, 1) → Victory()
  + Player 1: Bring("Player 1", "Terran Marine", "Middle", At least, 4) → Victory()

Strings ~1
  ~ 7  Hold the base. → Hold the base. Reinforcements at 4:00.

Sections
  ~ STR   355 B → 371 B
  ~ TRIG  7.0 KB → 7.0 KB
```

A trigger that changed shows as the old one removed and the new one added; the same
triggers in another order show as `Triggers reordered`, since the game runs them in order.
Long lists stop at twenty; `--all` lists everything. Like `diff`, the command exits with 1
when the maps differ and 0 when they are the same, so a script can ask whether a step
changed anything.

`--rev` compares a map with the version git has at a revision, so one command says what a
commit changed in a map, or what is not committed yet:

```sh
scmjs map diff --rev HEAD~1 maps/ridge.scx     # what the last commit changed
scmjs map diff --rev main... maps/ridge.scx    # what this branch changed
```

`main...`, with git's three dots, is the commit this branch and `main` last had in common,
so the second line shows what the branch changed and nothing `main` did since.
`--rev main` compares with `main` as it is now, which shows `main`'s later changes too, as
if this branch had undone them. `--rev` takes one revision: a range such as `HEAD~3..HEAD`
is refused, since `map log` and `map blame` are the commands for a range.

The older version is read with `git show`, so this works wherever `git diff` does. A file
that is not in a repository, or not at that revision, is refused with git's own message.

### Where a map changed

`--picture` shows where the map changed rather than what. It draws the second map as
[`map preview`](#a-picture-of-a-map) does, with your copy of StarCraft, and darkens the
ground that did not change:

| Mark | Means |
| --- | --- |
| Magenta tiles | Tiles that changed |
| Green box | A unit added |
| Red box | A unit removed |
| Yellow box, with a frame and a line | A unit moved a few tiles (same type and owner): the frame is where it was. A unit edited where it stands is yellow too |
| Outline | A location that changed: green when added, red where one was, yellow where it is now |
| Grey stripes | Tiles only one of the maps has, when one was resized |

Start locations, mineral fields and geysers are drawn as landmarks, with start locations
and geysers in greys so they do not look like changes. A line under the picture counts the
changes.

![map diff --picture: the second map with the ground that did not change darkened and the changes marked](images/cli-map-diff.webp)

*`scmjs map diff before.scx after.scx --picture --out review.png --scale 8`: Marines and
buildings added (green), mineral fields removed (red) and one moved (yellow), and a patch
of ground changed (magenta).*

In the terminal the picture is drawn as `map preview` draws it, two pixels a character.
Without colour it is letters: `A` added, `R` removed, `M` moved or edited, `x` a changed
tile, `/` a tile only one map has, `#` a location.

```sh
scmjs map diff old.scx new.scx --picture
scmjs map diff --rev main maps/ridge.scx --picture --side-by-side --out review.png
```

`--out diff.png` writes a PNG at `--scale` pixels a tile (4 by default). `--side-by-side`
puts the first map, the changes and the second map in one picture, also in the terminal
when it is wide enough for three pictures of 32 columns; otherwise you get the changes
alone. `--json` adds what was drawn to the comparison: how many tiles, units and locations
changed, and the box of tiles round the changes.

Without a copy of StarCraft the ground is drawn in plain greys, the same grey for every
tile of a kind, so cliffs, water and doodads still show as patches of their own; the
changes are marked the same way. This is how the pictures are drawn on a build server.

Tiles are compared by position, so a map resized with its content moved shows every tile
as changed. Maps of two tilesets cannot be drawn as one picture: they are drawn side by
side with nothing marked, and the command says so. The exit code is the comparison's,
picture or not.

### A map's history

`scmjs map log` lists the commits that changed a map, newest first, and says under each
one what it changed in the map, in the words `map diff` would use:

```
$ scmjs map log maps/ridge.scx
maps/ridge.scx · 8 commits

d5587bc  2026-11-07 09:00  Jeany  Tidy the trigger order
         triggers reordered

dbf21a0  2026-11-06 14:00  Mina   Rename Middle to Ridge top
         1 location changed

daa8752  2026-11-06 08:30  Jeany  Say what to do
         description changed

d25740d  2026-11-05 13:10  Mina   Spread the minerals
         2 units moved, 1 removed

68033b5  2026-11-04 16:40  Mina   Room for a third base
         resized 64 × 64 → 96 × 96 · 1 location changed

d38a14e  2026-11-03 09:05  Jeany  Waves, and four marines to win
         3 triggers added, 1 changed · 3 strings added

55d0fd9  2026-11-02 11:20  Mina   Call it Ridge
         name changed

3927771  2026-11-01 10:00  Jeany  Start Ridge from the test scenario
         map added: 64 × 64 Badlands, 21 units, 4 locations, 3 triggers
```

Each commit is compared with the version before it. A trigger that was replaced in the
same place counts as changed. One that only moved in the list is not counted at all, and
when that is all a commit did, the entry says the triggers were reordered. A unit in a new
place with nothing else different has moved. A string that is a name (the map's, a
location's or a force's) is counted as a change to that name, not as a string as well. A
commit that saved the file again without changing the map says so. For the details of one
commit, `git show <commit>` shows its changes as text, once the map's text form is set up
as [Reading maps in git diff](#reading-maps-in-git-diff) describes.

`-n 5` (or `--max-count 5`) shows the newest five commits. `--rev` takes a revision, as
`map diff --rev` does, and a range as well. `--rev main..HEAD` lists what this branch did
to the map. The commits come in the order `git log` lists them. A merge is compared with
its first parent, so the entry shows what the merge brought in. `--json` gives each
commit's hash, parents, author, date, subject and the list of changes.

### Who last changed what

`scmjs map blame` is `git blame` for a map. Instead of a line of text, each row is a
trigger, a location, a string, a group of units or a setting, with the commit, author and
date that last changed it. With no option it shows the triggers, or the settings when the
map has no triggers:

```
$ scmjs map blame maps/ridge.scx
Triggers (6) · maps/ridge.scx
39277712 (Jeany 2026-11-01 1) Player 1: Always() → Display Text Message(Always Display, "Hold the ridge."); …
d38a14e1 (Jeany 2026-11-03 2) Player 1: Bring("Player 1", "Terran Marine", "Ridge top", At least, 4) → …
39277712 (Jeany 2026-11-01 3) Force 1: Switch("Alarm raised", set) → Victory()
d38a14e1 (Jeany 2026-11-03 4) Player 2: Elapsed Time(At least, 60) → Display Text Message(Always Display, …
d38a14e1 (Jeany 2026-11-03 5) Player 2: Elapsed Time(At least, 180) → Display Text Message(Always Display, …
d38a14e1 (Jeany 2026-11-03 6) Player 2: Elapsed Time(At least, 120) → Display Text Message(Always Display, …
```

`--locations`, `--strings`, `--units` and `--settings` show the other kinds, and can be
given together. Units get one row for each kind of unit and owner, and the row counts as
changed when one of them was added, removed, moved or edited. Settings are the name,
description, size, tileset and version, each player and force, the terrain, doodads and
sprites, the unit, upgrade and tech settings and availability, the switch names, the sound
list and each file in the archive.

```
$ scmjs map blame maps/ridge.scx --locations
Locations (4) · maps/ridge.scx
39277712 (Jeany 2026-11-01 Base     ) #1  192,1600–512,1856
39277712 (Jeany 2026-11-01 Nest     ) #2  1536,192–1856,512
dbf21a0c (Mina  2026-11-06 Ridge top) #3  896,896–1152,1152
68033b5d (Mina  2026-11-04 Anywhere ) #64  0,0–3072,3072
```

Things are matched between versions the way `map diff` matches them. Triggers and units
are matched by what they are, so moving a trigger up the list does not change it.
Locations and strings are matched by their number, and settings by name. A trigger's text
is a string, so editing what a trigger says changes the string, not the trigger, and
`--strings` shows who did that.

`--trigger 4` shows one trigger with its whole text and the commit's subject.
`--location "Ridge top"`, by name or by the number triggers give it (`--location 3`), and
`--string 16` do the same for a location and a string. `--triggers` asks for the triggers
when another kind is given too.

Without `--rev` the map is read as it is on disk. What differs from the last commit is
marked as `git blame` marks it, with a hash of zeros:

```
$ scmjs map blame maps/ridge.scx --strings
…
00000000 (Not committed yet 2026-11-07 16) Hold the ridge.
```

`--rev HEAD~3` blames the map as that revision has it. `--rev v1.0..HEAD` looks only at
the commits since `v1.0`. Anything older is put on the commit at the start of the range,
with a `^` before its hash, as `git blame` does. Changes made on a branch and merged are
put on the branch's commit, not on the merge. `--json` gives every row with its commit.

Both commands work from any folder of the repository, read every version of the map from
git once, and stop with a message when the file is not in a repository or has not been
committed. Neither follows a map that was renamed, so the history starts at the commit
that gave the map its present name.

### Merging two versions of a map

When two people change copies of one map, `scmjs map merge` puts both sets of changes into
one map, the way `git merge` does for text files. It takes three files: the version both
started from (the *base*), yours (*ours*) and the other one (*theirs*):

```
$ scmjs map merge ridge-base.scx ridge.scx ridge-alex.scx
✔ ridge.scx merged: 3 changes from ours, 2 from theirs · written to ridge.scx
  Units      2 from ours
  Locations  1 from theirs
  Triggers   1 from ours, 1 from theirs
  Strings    1 string of theirs renumbered
```

Each part of the map is compared with the base on both sides. What only one side changed
is taken from that side, and what both changed the same way is taken once. What both
changed differently is looked at more closely, and is a conflict only where the two
changes are to the same thing:

| Part | Merged | A conflict when |
| --- | --- | --- |
| Terrain | Tile by tile (the isometric record and fog of war the same way) | Both changed the same tile differently; the tiles are listed as rectangles |
| Units, doodads, sprites | One by one. They have no names, so each is matched by its type, owner, place and properties. A unit removed and one of the same type and owner added within four tiles is one unit moved or edited | Both edited the same unit differently, or one side removed a unit the other edited |
| Locations | By number; the place, the elevation flags and the name each on their own | Both changed the same field of one location differently |
| Triggers, briefing | As an ordered list: triggers either side added are kept (both, when both added at one place), and triggers either side changed or removed are changed or removed | Both changed the same trigger differently, or one side removed a trigger the other changed |
| Players, forces, unit, upgrade and technology settings, unit properties, switch names, sounds | Field by field: one player's race, one unit's hit points, one force's name | Both changed the same field differently |
| Name, description, revision, text encoding | Each on its own | Both changed it differently |
| Size and tileset | When either side resized the map or changed its tileset, the terrain and everything on it come from that side | Both sides changed the terrain or what is on it, and one of them resized the map or changed its tileset |
| The archive's other files (sounds, scripts) | File by file | Both changed the same file differently |
| Sections the editor does not read | Section by section, compared as bytes | Both changed the same section |

Triggers are matched by what they say, with their text compared as text, so two maps that
number their strings differently still match the same trigger. A trigger names a location
by its number, so renaming a location on one side does not count as changing every trigger
that mentions it.

Strings follow what uses them. A string theirs changed in place keeps its number. A new
string of theirs keeps its number unless ours put another string there; then it takes a
free number, and the trigger, location or setting that uses it is changed to match. That
is the "renumbered" line above. Strings nothing in the map uses are merged by number.

Everything the merge did not change is written exactly as it was in your version, and the
file is written as yours was, compressed and encrypted the same way. When only one side
changed the map at all, that side's file is taken as it is.

The merged map is written over your version (the second file), as `git merge-file` does
and as git expects of a merge driver. `--out` writes it somewhere else, and `--out -` to
standard output. `--dry-run` says what would happen and writes nothing. `--json` gives
each part's changes, and each conflict with what the base, ours and theirs had.

### Conflicts

When both sides changed one thing differently, the command says what each side did, writes
nothing, and exits with 1:

```
$ scmjs map merge ridge-base.scx ridge.scx ridge-alex.scx
✖ ridge.scx: 1 conflict; nothing written
  Triggers  1 from ours, 1 from theirs

Conflicts
  Triggers · trigger 1 of the base
      base   Player 1: Always() → Display Text Message(Always Display, "Hold the line.")
      ours   Player 1: Always() → Display Text Message(Always Display, "Hold fast.")
      theirs Player 1: Always() → Display Text Message(Always Display, "Stand firm.")

Add --ours or --theirs to settle each with that side's version.
```

`--ours` or `--theirs` settles every conflict with that side's version and writes the map;
everything that did not conflict is still merged from both. The conflicts are listed
again, marked with the side taken. To settle some one way and some the other, merge with
one of them and change the rest in the editor afterwards. In `--json`, `kind` is
`conflicts` when conflicts were left unsettled and nothing was written, and `merged` when
the map was merged.

### Merging in git

`scmjs init` makes `map merge` git's way of merging maps. To do it by hand, once in the
repository:

```sh
git config merge.scmjs.name "StarCraft maps, part by part (scmjs map merge)"
git config merge.scmjs.driver "scmjs map merge %O %A %B --out %A --name %P"
printf '*.scx merge=scmjs\n*.scm merge=scmjs\n*.chk merge=scmjs\n' >> .gitattributes
```

After that, `git merge`, `git pull` and `git rebase` merge maps that both branches
changed. A map with no conflicts is merged and git carries on. A map with a conflict stops
the merge as a text file would: git says
`CONFLICT (content): Merge conflict in ridge.scx`, the command's list says what clashed,
and the file is left as your version. Settle it by giving the map's name alone, which
reads the three versions git keeps during a merge, then carry on as usual:

```sh
scmjs map merge ridge.scx            # the conflicts again
scmjs map merge ridge.scx --theirs   # settled, and written over ridge.scx
git add ridge.scx
git commit
```

Without the setting, git cannot merge a map at all, and a map both branches changed is
always a conflict. As with `git diff`, git runs `scmjs` by name, so it has to be installed
for each clone.

The merge cannot lay one side's terrain over a map the other side resized, so if one side
resized the map and both sides changed its ground, the whole map is a conflict. Triggers
that a TrigScript script generates are merged as triggers; when both sides changed the
script, its files conflict, and the map should be built again with `scmjs map build` once
the script is settled. A built map is merged as the map it was built from and written that
way, so build it again after merging.

## Triggers in the game

These commands start the map in the game itself, the engine of the play page, with the
game's files from your copy of StarCraft ([what they
need](#commands-that-need-starcraft)). Nobody has to play: the game runs as fast as the
computer can run it. Alternatively, the players of a recorded game can play it: `--replay`
gives the game the commands from a replay, so the game in a bug report can be traced and
tested.

| Command | Answers |
| --- | --- |
| [`map trace`](#which-triggers-fire) | Which triggers fire when nobody plays, and why the others never do |
| [`map cost`](#what-the-triggers-cost) | What the triggers cost Remastered each frame |
| [`map trace --replay`](#triggers-in-a-replays-game) | Which triggers fired in a game somebody played, and when |
| [`map test`](#testing-a-maps-triggers) | Whether the triggers do what you meant: scenarios you write, played and checked |
| [`map test record`](#a-test-from-a-replay) | The same from a replay: its game's end written down as a test |
| [`map coverage`](#which-triggers-fired-across-many-games) | Which triggers ever fire across a folder of replays |

A map in the original StarCraft 1.00 form is run as Brood War, as the editor would convert
it, and a campaign map saved as a file, such as Enslavers, runs as any other map. Each
command exits with 2 when the game could not start, a wrong `--starcraft` folder included.

### From a bug report to a test

The commands work together when someone sends you a replay of a game where the map went
wrong:

```sh
scmjs map trace --replay report.rep --order
scmjs map test record ridge.scx report.rep --name "bunker bug"
scmjs map test ridge.scx
```

1. `map trace --replay` plays the replay's game and lists every trigger that fired, in
   order, and each one that never did with the condition that stopped it. That usually
   shows the fault.
2. `map test record` plays the replay on your map and writes a scenario into
   `ridge.tests.json` with what the game ended with as its expectations, the fault
   included.
3. In the tests file, keep the lines the fault is about and change them to what should
   have happened. Delete the rest.
4. Fix the map. `map test` now plays the replay on the fixed map, and fails until the fix
   holds. Keep the test: it fails again if the fault comes back.

A fix to the triggers alone usually keeps the game in step with the replay. A change to
units, terrain or resources usually does not ([Triggers in a replay's
game](#triggers-in-a-replays-game) says why).

### Which triggers fire

`scmjs map trace` starts the map as a Use Map Settings game, with your seat left idle and
the computers as the map sets them, runs it for a while, and records every condition the
game checks and every action it runs. The report has a line per trigger, with how often it
fired, when first and last, and whose it is. Then come the triggers that never fired, each
with the condition that last failed.

![map trace on a test map: one trigger fired once, two never fired](images/cli-map-trace.webp)

*`scmjs map trace ums.scx`. Nobody brings a Marine to the middle, so the trigger waiting
for one never fires.*

The game runs the triggers about every two seconds; each run is a pass, and a trigger that
fires on every pass is a preserved one. A count followed by `+n` means a Wait action
paused the trigger and then let it carry on, `n` times.

| Option | What it does |
| --- | --- |
| `--frames` | How long to run, at 24 frames a second, or a time such as `1:40`. The default, 2,400, is 100 seconds of play; the game may end sooner if a trigger ends it |
| `--every` | Frames between the progress lines, 600 by default (a minute of play, 1,440, with `--replay`); `0` for none |
| `--seed` | Fixes the game's luck, so the same map and seed give the same run. A replay's game has the replay's own seed, so `--seed` with `--replay` is refused |
| `--all` | Lists every trigger, when the map has more than forty |
| `--json` | The same, per trigger, as data: each with its number as the text gives it, its text, and its players from 1 (`playerNumbers`; `players` counts from 0) |

Nobody plays, so nothing a player would do happens. A trigger waiting for a unit to be
brought somewhere shows up as never firing, which is exactly what the trace is for. When
the map ends the game early, as a map that defeats an idle player does, the report says
so. To play the map with a player's actions, use [`map test`](#testing-a-maps-triggers),
which plays a scenario with steps. The progress lines go to standard error, so the report
alone can be sent to a file.

### What the triggers cost

`scmjs map cost` runs the map the same way and measures what every trigger the game
checks, and every condition and action it runs, costs in StarCraft: Remastered. It uses
the same cost model as TrigScript's editor, measured on the real game: a Deaths condition
costs about five nanoseconds, and the game stays smooth up to about fifteen milliseconds
of triggers a frame. The report gives the average and the highest cost of a frame in which
triggers ran, how that compares with what a frame can carry, and which triggers cost the
most:

```
✔ trigscript-frame-cost.scx: triggers cost 0.025 ms a frame on average where they ran (599 of 601 frames), 1.10 ms at the most (frame 2: 83,787 records, 53,192 triggers)
  Remastered on a fast computer: smooth to about 15 ms of triggers a frame, slows past 37 ms
  83,787 of the records ran in no trigger of the map — a program's own (TrigScript, eudplib), 1.10 ms in all
```

A TrigScript or eudplib program runs its own records through the EUD trigger chain rather
than through the map's trigger list. For such a map, the program's cost is in the report's
first lines, and the triggers listed are only the ones that start the program.
TrigScript's editor shows a program's cost line by line.

### Triggers in a replay's game

When someone sends a replay of a game where the map went wrong, `--replay` plays that game
with the trace on. The players' own commands drive it, people and computers as they
played, to the end of the replay.

```sh
scmjs map trace --replay report.rep --order
```

A replay of a mod needs that mod named with `--mod`, and the command checks that the mod's
data set is the one the replay names before it plays. A replay of a game in which the
mod's plugins ran is refused, because the engine's runners lay a mod's files over the
game's but cannot run its plugins.

The report is the one above, with two differences. The first and last firings are given on
the game's clock, `m:ss` at Fastest as the replay viewer counts it, and only the triggers
owned by the players in the game are listed. `--order` adds every firing in the order the
game ran them: the time, the frame, whose copy of the trigger it was, and the trigger.

```
$ scmjs map trace --replay 1631.rep --order
1631.rep 128 × 128, jungle · 4 players · 10:16 · 1,713 triggers (12 copies in the game) · Remastered files

✔ 1631.rep: 1,713 triggers (5 owned by the players) · 14,662 frames (10:16), Ever)Z(bOy won · 473 passes · 4 fired · 1 never · 6.2 s

  #     Fired  First  Last   Players      Trigger
  1709  2      0:00   0:00   P3 P4        Elapsed Time(At least, 0) → Set Resources("Current Player", S…
  1710  2      0:00   0:00   P5 P6        Always() → Run AI Script("Turn ON Shared Vision for Player 1"…
  1711  0      –      –      P3 P4        Command("Current Player", "Buildings", At most, 0) → Defeat()
  1712  1      10:13  10:13  P3 P4        Command("Non Allied Victory Players", "Buildings", At most, 0…
  1713  4      0:00   0:00   P3 P4 P5 P6  Elapsed Time(Exactly, 0) → Display Text Message(Always Displa…

  Never fired (1 of 5)
  ▸ #1711  Command("Current Player", "Buildings", At most, 0) → Defeat()
      Command (condition 1) was the last to fail, at frame 14,634

  In the order they fired (9)
  Clock  Frame   Player          #      Trigger
  0:00   2       P3 ErOs_Class   #1709  Elapsed Time(At least, 0) → Set Resources("Current Player"…
  0:00   2       P3 ErOs_Class   #1713  Elapsed Time(Exactly, 0) → Display Text Message(Always Dis…
  0:00   2       P4 Ever)Z(bOy   #1709  Elapsed Time(At least, 0) → Set Resources("Current Player"…
  0:00   2       P4 Ever)Z(bOy   #1713  Elapsed Time(Exactly, 0) → Display Text Message(Always Dis…
  0:00   2       P5 ErOs_Kyoung  #1710  Always() → Run AI Script("Turn ON Shared Vision for Player…
  0:00   2       P5 ErOs_Kyoung  #1713  Elapsed Time(Exactly, 0) → Display Text Message(Always Dis…
  0:00   2       P6 iCoN`MisO    #1710  Always() → Run AI Script("Turn ON Shared Vision for Player…
  0:00   2       P6 iCoN`MisO    #1713  Elapsed Time(Exactly, 0) → Display Text Message(Always Dis…
  10:13  14,603  P4 Ever)Z(bOy   #1712  Command("Non Allied Victory Players", "Buildings", At most…
```

With no map named, the game is played on the map inside the replay. Name a map as well to
play the replay's commands on that map instead, such as the fixed version of the one in
the bug report:

```sh
scmjs map trace fixed.scx --replay report.rep
```

The command says first how the map differs from the one in the replay. A replay is only
the players' commands, so a changed map can make the game go out of step. When a unit a
player clicked is not there, or a building cannot be placed, the game plays on with
commands meant for another game. Changes to triggers alone usually keep it in step.
Changes to units, terrain or resources usually do not. The game checks each command
against what it has, and the report says when and where the game went out of step with the
replay. What fired before that point is what happened.

`scmjs map cost --replay` weighs the triggers of the replay's game in the same way.
`--frames` stops the game sooner; without it, the whole replay is played. In a game that
is not Use Map Settings, the game runs its own melee triggers rather than the map's, and
the report says so.

### Testing a map's triggers

`scmjs map test` checks that a map's triggers do what you meant, in the game. You write
scenarios in a tests file: what the game starts with, what happens at given times, how
long to play, and what must be true at the end. Each scenario is one game. A scenario that
fails says what did not hold and what was there instead, and keeps the game's replay so
you can watch what happened.

The smallest tests file is one scenario with something to expect. This one plays ten
seconds of the map and expects the first trigger to fire and its text to show:

```json
{
  "scenarios": [
    {
      "name": "the opening text shows",
      "frames": "0:10",
      "expect": [
        { "trigger": 1 },
        { "text": "Hold the base." }
      ]
    }
  ]
}
```

Saved as `ums.tests.json` beside `ums.scx`, it runs with the map's name alone:

```
$ scmjs map test ums.scx
ums.scx 64 × 64, badlands · 3 triggers · 1 scenario (ums.tests.json) · Remastered files
  ✔ the opening text shows  2.1 s · 2 of 2 expectations held

✔ the scenario passed (2.6 s)
```

When an expectation does not hold, the scenario says what the game had instead. Here the
file expected "Hold the line.":

```
  ✖ the opening text shows  2.0 s · 1 of 2 expectations held
      ✖ "Hold the line." was shown — it was not; 6 lines shown, the last "Hold the base."
      …
      replay: ums.tests/ums.tests.the-opening-text-shows.rep, open it with scmjs replay open …

✖ the scenario failed (2.5 s)
```

The test map's own tests file has three scenarios, and the third fails:

![map test on a test map: two scenarios pass, the third fails with five expectations listed](images/cli-map-test.webp)

*`scmjs map test ums.scx`, with the tests file kept beside the test map.*

Here the third scenario found something real: the test map has no ground a Marine can
stand on, so the Marine never appeared and the trigger waiting for it never fired. This is
why a failed scenario also lists the warnings the game gave when it started.

### The tests file

The tests are read from `<map>.tests.json` beside the map (`ums.tests.json` for
`ums.scx`), or from the files named after the map on the command line. The file is JSON.
Here is a fuller one than the first, with a setup, timed steps and more expectations:

```json
{
  "scenarios": [
    {
      "name": "the alarm wins the game",
      "frames": "0:20",
      "steps": [
        { "at": 24, "chat": "glhf" },
        { "at": "0:02", "create": "Terran Wraith", "player": 1, "location": "Middle" },
        { "at": "0:05", "switch": "Alarm raised", "state": "set" }
      ],
      "expect": [
        { "trigger": "Opening", "fired": 1 },
        { "text": "Hold the base." },
        { "units": "Terran Wraith", "player": 1, "location": "Middle", "is": 1 },
        { "switch": "Alarm raised", "is": "set" },
        { "outcome": "victory", "player": 1 },
        { "ended": true }
      ]
    },
    {
      "name": "a Marine brought to the middle raises the alarm",
      "frames": "0:25",
      "setup": [
        { "create": "Terran Marine", "player": 1, "location": "Middle" }
      ],
      "expect": [
        { "trigger": 2 },
        { "switch": "Alarm raised", "is": "set" }
      ]
    }
  ]
}
```

A scenario has a `name` and an `expect` list, and may have `frames`, `seed`, `setup` and
`steps`. A scenario that expects nothing would pass whatever the game did, so it is
refused, as are two scenarios with the same name in one file. A key the tests do not know,
at any level, is refused with where it is and the nearest key they do know
(`"frams": did you mean "frames"?`), so a misspelt key never goes unnoticed. A key that
starts with `//` is a comment and is left alone. `frames` is how long to play: a number of
frames, 24 to a second at Fastest, or `"m:ss"`. The default is 2,400 unless the file or
`--frames` says otherwise. `frames` and `seed` at the top of the file apply to every
scenario that does not set its own.

A scenario may name a `replay` instead of `setup` and `steps`. The replay's commands drive
the game, played on the map being tested, and the scenario plays to the replay's end
unless `frames` says otherwise:

```json
{
  "name": "the bunker fills at 7:30",
  "replay": "reports/bunker.rep",
  "expect": [
    { "trigger": "Bunker full", "fired": 1 },
    { "outcome": "victory", "player": 1 }
  ]
}
```

The path is relative to the tests file's folder. `seed` does nothing here, because the
game uses the replay's own. Such a scenario takes no `setup` or `steps`, since anything
added to the game would take it out of step with the replay. `scmjs map test record`
writes these scenarios for you ([below](#a-test-from-a-replay)).

Things are named as the trigger window names them:

| Thing | Written as |
| --- | --- |
| Player | A number from 1 to 12, or `"Player 1"`. Where a trigger would take a group, `"All Players"`, `"Force 1"`, `"Foes"` and `"Allies"` too |
| Unit | Its name (`"Terran Marine"`, or `"Marine"` when that is clear), a class (`"Any unit"`, `"Men"`, `"Buildings"`, `"Factories"`), or its number in units.dat |
| Location | Its name, `"Anywhere"`, or its number |
| Switch | Its name, `"Switch 3"`, or a number from 1 to 256 |
| Trigger | The number `scmjs map trace` prints for it, or the text of its Comment action |

A name the map does not have is an error that lists the names it does have.

`setup` is what the game starts with. Each entry does one thing:

| Entry | Does |
| --- | --- |
| `{ "create": unit, "player": p, "count": n, "location": l }` | Creates the units (one unless `count` says) |
| `{ "kill": unit, "player": p, "count": n, "location": l }` | Kills the units (all of them unless `count` says), as Kill Unit does: it adds to no death count, so a Deaths condition does not see it. Set the count with `deaths`, or create units that fight |
| `{ "remove": unit, "player": p, "count": n, "location": l }` | Removes the units, as Remove Unit does |
| `{ "give": unit, "player": p, "to": q, "count": n, "location": l }` | Gives the units to player `q` |
| `{ "switch": s, "state": "set" }` | Sets the switch (`"clear"` and `"toggle"` too) |
| `{ "minerals": n, "player": p }`, `{ "gas": n, "player": p }` | Sets the player's minerals or gas; `"+100"` adds, `"-100"` takes away |
| `{ "deaths": unit, "player": p, "count": n }` | Sets the death count, with the same `+` and `-` |
| `{ "action": "Set Countdown Timer(Set To, 60)" }` | Any action, in the trigger window's text form; a list of them works too |

`location` is Anywhere when left out.

`steps` happen during the game. Each has `at`, a frame or `"m:ss"`, and one of the entries
above, or one of these, which are your own commands as a player would give them:

| Entry | Does |
| --- | --- |
| `{ "at": t, "order": "move", "unit": u, "location": l, "to": m }` | Orders your units of that type in location `l` to location `m`: `"move"`, `"attack"` (attack-move) or `"patrol"`; `"stop"` and `"hold"` need no `to`. `unit` is Any unit and `location` Anywhere when left out. `to` may also be a tile, `[x, y]`, so the map needs no location for every place a test walks to |
| `{ "at": t, "chat": "text" }` | Sends a chat line, which shows on screen like any other |

You play the map's first slot that is open to a person, as when you start the map alone,
and the computers play as the map sets them. Your commands reach the game at the frame
given. The other steps are carried out by the game's triggers, which run about every 31
frames (1.3 seconds), so they happen at the first pass after the game's clock reaches
their time.

`expect` is what must be true when the scenario ends:

| Entry | Holds when |
| --- | --- |
| `{ "trigger": t, "fired": n }` | The trigger fired that many times; `true` (the default) is at least once, `false` is never |
| `{ "switch": s, "is": "set" }` | The switch is set, or `"clear"` |
| `{ "deaths": unit, "player": p, "is": n }` | The player's death count for that unit |
| `{ "minerals": n, "player": p }`, `{ "gas": n, "player": p }` | The player's minerals or gas |
| `{ "units": unit, "player": p, "location": l, "is": n }` | How many of the units the player has there, counted as the Bring condition counts them (as Command counts them when there is no `location`; `player` is All Players when left out) |
| `{ "text": "words" }` | The words were on your screen at some point: trigger text, transmissions, chat. `"shown": false` for words that must not appear. In a replay's game, the screen is the replay viewer's |
| `{ "outcome": "victory", "player": p }` | The player's game ended in victory (`"defeat"`, `"draw"`, or `"none"` for no outcome yet) |
| `{ "ended": true }` | The game ended before the scenario's frames ran out (`false`: it was still going) |

A count is a number, meaning exactly that many, or a comparison such as `">= 2"`, `"< 5"`
or `"!= 0"`. The text shown and how often a trigger fired cover the whole game; everything
else is read when the scenario ends.

### How a test runs

The setup and the timed steps become triggers in a copy of the map. The setup is one
trigger placed before the map's own, owned by the first player in the game, with the
condition Always, so it runs first in the first pass. Each step is a trigger placed after
the map's own with an Elapsed Time condition. Your map file is not changed, and the
trigger numbers in the report are the map's own.

Because these triggers are part of the copy, the replay holds them. A failed scenario's
replay is kept in `<map>.tests/` beside the map (or where `--out` says) and plays back the
scenario exactly as it ran. It is named after the tests file and the scenario, as the
clips are (`ums.tests.loses.rep`), and it is removed once the scenario passes.
`scmjs replay open` opens it in the editor, where the test's own triggers show first and
last among the map's.

`--clips` also keeps a clip of each failed scenario, to see what went wrong without
opening the replay: the eight seconds of its game up to the moment it ended, and two more,
as [`replay export`](#a-video-or-gif-of-a-replay) draws them, the camera following your
units. A clip is a GIF named after the tests file and the scenario, such as
`ums.tests.a-marine-brought-to-the-middle-raises-the-alarm.gif`, in `<map>.clips/` beside
the map, or in the folder `--clips` names. `--clips-format webm` makes WebM files instead.
Each clip gets a line after the summary, `--json` lists them, and `--format github`,
`junit` and `sarif` name a scenario's clip in its failure. The clips are drawn in a
browser on your computer, as `replay export` draws, so they need Chrome, Chromium or Edge;
without one, the command says so once and still reports the test results. A scenario that
plays a replay has no clip of its own, since its game is that replay.

```
$ scmjs map test ums.scx --clips
…
✖ 1 of 3 scenarios failed (7.3 s)
  ✔ ums.clips/ums.tests.a-marine-brought-to-the-middle-raises-the-alarm.gif · 254 KB · 0:08 · 0:17–0:25 of the game
  1 clip of the failed scenario in ums.clips
```

| Option | What it does |
| --- | --- |
| `--clips [folder]` | A GIF of the end of each failed scenario's game, in `<map>.clips/` or the folder named |
| `--clips-format webm` | The clips as WebM files rather than GIFs |
| `--seed` | The game's random seed for scenarios that do not set one; the same map, scenario and seed give the same game every time |
| `--frames` | How long to play, for scenarios and files that do not say: frames, or a time such as `0:20` |
| `--out` | Where the failed scenarios' replays go |
| `-u`, `--update` | For scenarios that play a replay: the expectations that no longer hold are rewritten to what the game gives now |
| `--json` | Every scenario with each expectation, whether it held and what the game had |
| `--format github`, `junit`, `sarif` | The failures in the forms CI tools read, as for [`map check`](#checking-a-map), each placed on the scenario's line in the tests file |

The command exits with 1 when a scenario fails, and with 2 when the tests file or the map
cannot be read or the game could not start. It needs the game, so it does not run on
GitHub's own runners; the workflow `scmjs init` writes leaves it out and says how to run
it on a runner of your own that has the game.

A test cannot yet have a player leave (you are the only person in the game) or give the
computers' own commands, except by playing a replay of a game where they did.

### Seeing what a game did

A passing scenario prints one line. `--show` adds what its game did: where it ran to and
how it ended, the lines you were shown, and the map's triggers that fired, in the order
they first did.

```
$ scmjs map test ums.scx --only "the opening text shows" --show
ums.scx 64 × 64, badlands · 3 triggers · 1 scenario (ums.tests.json) · 1.16.1 files
  ✔ the opening text shows  0.8 s · 2 of 2 expectations held
      ran to 0:10 (frame 240): the game was still going; Player 1 has 0 minerals and 0 gas
      shown (6 lines):
        0:00  "WARNING: Unit unplaceable! (Terran Marine) (1040,976)"
        …
        0:00  "Hold the base."
      fired (1 trigger), by when first:
        0:00  #1 "Opening"

✔ the scenario passed (1.1 s)
```

A list longer than 30 lines is cut unless `--all` is given. `--only` plays the scenario of
that name and no other; give it again for each further one.

To try something without writing a file, send the scenarios on standard input with `-` in
place of a tests file: a list of scenarios, or a whole tests file. A scenario sent this
way may leave `expect` out. It is then played to see what happens, and what its game did
is printed without `--show`:

```
$ echo '[{"name": "what happens in ten seconds", "frames": "0:10"}]' | scmjs map test ums.scx -
ums.scx 64 × 64, badlands · 3 triggers · 1 scenario (standard input) · 1.16.1 files
  ℹ what happens in ten seconds  0.8 s · expects nothing
      ran to 0:10 (frame 240): the game was still going; Player 1 has 0 minerals and 0 gas
      …

ℹ 1 scenario played, expecting nothing (1.2 s)
```

`--save` writes the scenarios read from standard input into `<map>.tests.json` once they
have been played, replacing one of the same name. A scenario that is kept needs a name and
something to expect. `--json` has what each game did as `happened` beside its results.

### A test from a replay

`scmjs map test record` turns a replay into a test. It plays the replay on the map, as
[`map trace --replay`](#triggers-in-a-replays-game) does, and writes a scenario into the
map's tests file with everything the game ended with as expectations:

```
$ scmjs map test record 1631.scx 1631.rep --name "2v2 to the end"
✔ Recorded "2v2 to the end" into 1631.tests.json · 14,662 frames (10:16) · 40 expectations · 6.5 s
  5 triggers, 1 line shown, 4 outcomes, 1 end, 8 unit counts, 4 minerals, 4 gas, 13 death counts
```

The scenario it wrote begins:

```json
{
  "name": "2v2 to the end",
  "replay": "1631.rep",
  "frames": 14662,
  "expect": [
    { "trigger": 1709, "fired": 2 },
    { "trigger": 1710, "fired": 2 },
    { "trigger": 1711, "fired": 0 },
    { "trigger": 1712, "fired": 1 },
    { "trigger": 1713, "fired": 4 },
    { "text": "ErOs_Class has left the game.", "shown": true },
    { "outcome": "defeat", "player": 3 },
    { "outcome": "victory", "player": 4 },
```

The expectations are a snapshot of the end of the game: how often each trigger the players
own fired (`0` for the ones that never did), the switches that are set and the named ones
that are clear, the lines shown that were not chat, each player's outcome, whether the
game ended, each player's men and buildings, minerals and gas, and every death count.
Triggers, switches and units are named as the map names them, where the map has a name for
them. Each expectation is one line of the file, so delete the lines you do not care about
and keep the ones the test is for.

| Option | What it does |
| --- | --- |
| `--name` | The scenario's name; the replay's file name by default. A scenario with that name is replaced |
| `--tests` | The tests file to write into; `<map>.tests.json` beside the map by default, made if it is not there |
| `--frames` | How much of the replay to play, in frames or as a time such as `5:00`; all of it by default |
| `--json` | The scenario as written, with the game's end |

From then on `scmjs map test` plays the replay against the map as it is now. After a
change you meant to make, `scmjs map test map.scx -u` rewrites the expectations of
replay-driven scenarios that no longer hold to what the game gives now. Only the values
change. The expectations you deleted stay deleted, and a comparison such as `">= 3"` that
still holds is left alone. Scenarios with steps are never rewritten. If the map changed so
much that the game went out of step with the replay, the report says when, as
`map trace --replay` does.

### Which triggers fired across many games

`scmjs map coverage` plays a folder of replays on the map, each as
[`map trace --replay`](#triggers-in-a-replays-game) plays one, and adds up what fired. It
answers whether a trigger ever fires when people play the map. A trigger that never fired
in any of the games is either one nobody reaches or one that is broken, so those are
listed clearly.

```sh
scmjs map coverage td.scx replays/
```

Replays are files or folders, sub-folders included. Only replays of this map count: the
same map, or one with the same name and size, as for
[`map heatmap`](#where-things-happened-across-many-games). Only Use Map Settings games
count too, since in the other game types the game runs its own melee triggers. Every
replay left out is listed with the reason, as for `map heatmap`. A file that cannot be
read is left out and the rest are counted; when none of the files can be read, the command
says so and exits with 2. Several games are played at once: one for every two processors,
at most four, or as many as `--parallel` says.

```
$ scmjs map coverage fs.scx replays/ --any-map
fs.scx · 4 triggers · 6 replays to play, 4 at a time
1/6 ▲ 1570.rep  25:24 · 6 players · 2 triggers fired · out of step at 0:00, counted up to there · 6.6 s
2/6 ▲ 1571.rep  31:59 · 6 players · 2 triggers fired · out of step at 0:00, counted up to there · 7.3 s
3/6 ▲ 1544.rep  49:11 · 4 players · 2 triggers fired · out of step at 1:46, counted up to there · 10.7 s
4/6 ▲ 1631.rep  10:16 · 4 players · 2 triggers fired · out of step at 0:34, counted up to there · 5.5 s
5/6 ▲ 1635.rep  37:42 · 3 players · 2 triggers fired · out of step at 0:00, counted up to there · 8.1 s
6/6 ✔ 1603.rep  34:08 · 4 players · 3 triggers fired · 30.5 s

▲ fs.scx: 3 of 4 triggers fired in 6 games; 1 never fired
▲ 5 games went out of step with the map: 1544.rep at 1:46, 1570.rep at 0:00, 1571.rep at 0:00 and 2 more. What fired after that is not counted: the players' commands were meant for another game.

  #  Games  Fired  First  Players            Trigger
  1  6/6    12     0:00   P1 P2 P3 P4        (no conditions) → Set Resources("Current Player", Set To, …
  2  6/6    15     0:00   P3 P4 P5 P6 P7 P8  (no conditions) → Run AI Script("Turn ON Shared Vision for…
  3  0/6    0      –      P1 P2 P3 P4        Command("Current Player", "Buildings", At most, 0) → Defea…
  4  1/6    1      34:06  P1 P2 P3 P4        Command("Non Allied Victory Players", "Buildings", At most…

  Never fired (1 of 4)
  ▸ #3  Command("Current Player", "Buildings", At most, 0) → Defeat()
      Command (condition 1) was the last to fail, in 1603.rep at 34:08
```

*`--any-map` took replays played on other maps, so five of the six games went out of step
with this one early. Only the last game ran this map as it was played.*

For each trigger the table gives the games it fired in, how often it fired in all of them,
and its first firing on the game's clock. Only triggers owned by a player in at least one
of the games are listed. The first line counts the rest separately, and `--all` lists them
too. A game whose players' commands went out of step with the map, as [explained
above](#triggers-in-a-replays-game), counts only what fired before that point, and is
marked ▲.

`--tests` counts the scenarios of the map's [tests file](#testing-a-maps-triggers) as
games as well, and a tests file named among the replays (any `.json`) counts its
scenarios. Whether a scenario passes does not matter here; that is `map test`'s job.

| Option | What it does |
| --- | --- |
| `--tests` | Also count the games of `<map>.tests.json` beside the map |
| `--strict` | Exits with 1 when a trigger a player owned never fired |
| `--format` | `github`, `junit` or `sarif`: the triggers that never fired, for CI. Warnings, or errors with `--strict`, and a note for each game that parted |
| `--all` | Lists every trigger, even ones no player in the games owned |
| `--any-map` | Takes replays played on another map too: their players' commands are played on this map, so expect those games to part early |
| `--parallel` | Games played at once |
| `--json` | Every game, every trigger with its counts, its text and why it never fired |

Each replay takes about a second for every minute or two of play, so a folder of a hundred
games takes a few minutes. Like the other commands that run the game, it needs your copy
of StarCraft, so in CI it runs only on a machine that has one.

## Melee maps: layout and balance

Three commands say whether a melee map is fair to every start, from the quickest to the
most thorough:

| Command | What it does | Takes | Needs |
| --- | --- | --- | --- |
| [`map analyze`](#a-maps-layout) | Reads the layout without running the game: mains, naturals, walks and chokes | About a second | Your copy of StarCraft |
| [`map rush`](#rush-distances) | Has the game walk a unit between every pair of starts | A few seconds | StarCraft and the game engine |
| [`map balance`](#is-the-map-fair-to-every-start) | Plays bots against each other from every start | Minutes | StarCraft, the engine and a bot |

`scmjs map generate` makes a map to try them on ([A melee map from a
seed](#a-melee-map-from-a-seed)), and `scmjs map heatmap` shows where the fighting was in
games people played on the map ([Where things happened across many
games](#where-things-happened-across-many-games)).

### A map's layout

`scmjs map analyze` reads a melee map's layout without running the game, in about a
second: where each start is, its main and its natural, the walking distance between every
pair of starts with the straight-line distance beside it, the narrowest points on the way,
and how much of the map is walkable, buildable and raised ground. It needs [your copy of
StarCraft](#commands-that-need-starcraft) for the map's tileset, which says which ground
is walkable and at what height, but not the game engine.

```
$ scmjs map analyze "(4)Crossing.scx" --out crossing.png
✔ (4)Crossing  128 × 128 · desert · 4 start locations · 10 bases · StarCraft: Remastered 1.23.10.13515 · 0.7 s

  Start                      Main            Natural                      Way out         Height
  1 top left, 11 o'clock     9 fields + gas  33 (air 31)  7 fields + gas  3.5 at 35, 23   on mid, raised 86%
  2 bottom right, 4 o'clock  9 fields + gas  33 (air 31)  7 fields + gas  3.5 at 92, 103  on mid, raised 87%
  3 top right, 1 o'clock     9 fields + gas  33 (air 31)  7 fields + gas  3.5 at 92, 23   on mid, raised 87%
  4 bottom left, 8 o'clock   9 fields + gas  33 (air 31)  7 fields + gas  3.5 at 35, 103  on mid, raised 87%

  Pair   Ground              Ratio  Zergling  Marine  Zealot  Narrowest
  1 ↔ 2  141 tiles  air 119  1.18×  33.9 s    47.2 s  47.2 s  3.5 at 35, 23, 1's way out
  1 ↔ 3  93 tiles   air 88   1.06×  22.5 s    31.3 s  31.3 s  3.5 at 36, 22, 1's way out
  1 ↔ 4  123 tiles  air 80   1.54×  29.6 s    41.3 s  41.3 s  3.5 at 35, 23, 1's way out
  2 ↔ 3  124 tiles  air 80   1.54×  29.8 s    41.5 s  41.5 s  3.5 at 91, 102, 2's way out
  2 ↔ 4  92 tiles   air 88   1.04×  22.1 s    30.8 s  30.8 s  3.5 at 91, 102, 2's way out
  3 ↔ 4  141 tiles  air 119  1.18×  33.9 s    47.2 s  47.2 s  3.5 at 92, 23, 3's way out
  Shortest 2 ↔ 4, longest 1 ↔ 2: 53% apart

  Terrain  walkable 93.3% (high 0%, mid 12.4%, low 87.6%) · buildable 91.7% · unwalkable 6.7%

✔ Every start's walks to its opponents match the others', nearest to farthest, within 2%; near and far pairs differ by 53%.
✔ Every main has 9 mineral fields and 1 geyser, 13,500 minerals and 5,000 gas.
✔ Naturals 33 tiles from their mains by ground.
✔ Every main's way out is 3.5 tiles at its narrowest.

  Picture: 512 × 512 PNG, 4 pixels a tile, written to crossing.png · 93 KB
```

Distances are in tiles (32 pixels) and places are tile coordinates from the top left.

| Column | Means |
| --- | --- |
| Start | The player, which third of the map the start is in, and its place as a clock face from the middle, as [`map rush`](#rush-distances) gives it |
| Main | The mineral fields and geysers nearest this start and within 12 tiles of it, as [`map balance`](#is-the-map-fair-to-every-start) counts them |
| Natural | The nearest other base on foot that is nobody's main: how far it is walked from the start location and in a straight line, and what it holds. A base is a group of resources close together that a unit walks between directly (a main and a natural below its cliff stay two bases); fields holding fewer than 100 minerals are a wall, not a base |
| Way out | The narrowest point on the walk from the start to its natural, in tiles across, and where it is: the main's ramp, as a rule |
| Height | The start's own ground height, and how much of the walkable ground within 12 tiles of it is raised (mid or high). In some tilesets the "high" terrain is the middle level, so raised ground is what is compared |
| Ground, air, ratio | The walk between two starts, the straight line, and the one over the other |
| Zergling, Marine, Zealot | The walk's time at Fastest for each, at the unit's speed in your copy's game data, without upgrades |
| Narrowest | The narrowest point on that walk, and whose way out it is when it is one |

With more than four starts, a table of the ground distances takes the place of the pairs,
followed by the shortest and longest pair; `--all` lists every pair, and every base on the
map with whose main or natural it is. `--json` gives everything as data: the starts, every
pair with both distances and the seconds, the narrowest points with their places, the
bases, the terrain shares and the verdicts.

**How the ground is walked.** The map is read as a grid of minitiles, sixteen to a tile,
each walkable or not by the tileset, the way the game's own pathing reads it; a grid of
whole tiles would close one-tile passages and open cliffs a unit cannot climb. Buildings
and resources the map places, pre-placed neutral buildings and the units a doodad brings
(doors, traps) stand in the way; units that move do not. A walk keeps one minitile off
every wall, about the room a Zergling or a Marine needs, and goes straight or diagonally
from minitile to minitile (a diagonal step costing 1.4 straight ones), never across a
wall's corner. Walks are measured from start location to start location.

**What narrow means.** At each point of a walk, the passage is as wide as the shortest
straight line through it from wall to wall, across, down or along either diagonal. The
narrowest such point on a walk, leaving out the first and last three tiles, is its
narrowest point. A patch of unwalkable ground standing on its own and smaller than 16
tiles (a rock, a doodad, a lone geyser) is not counted as a wall, since a unit walks round
it on either side; a cliff, a mineral line against it, or a building is.

**The verdicts** are facts with their numbers, marked ▲ when a number crosses its
threshold:

| Verdict | Marked when |
| --- | --- |
| Ground distances | The pairs differ by more than 8% (the tolerance [`map generate`](#how-a-generated-map-is-balanced) holds its maps to). With three or more starts, each start's walks to the others are also compared nearest first: a square of four starts has near and far pairs by design, and is fair when every start's nearest, second and third opponents are as far as everyone else's |
| Islands | No ground joins two starts |
| Mains | A start's main has another number of fields or geysers, or other amounts |
| Naturals | A start has none, shares its natural with another start, has one 5 tiles or more farther or nearer than the starts' middle (than the other start's, with two), or has no gas there while others do |
| Way out | A start's way out is a tile or more wider or narrower than the starts' middle |
| Chokes | A walk between two starts goes through a passage under 2 tiles wide, where a Dragoon or a Siege Tank barely gets through |
| Height | A start has 15 points more or less raised ground round it than the starts' middle |

**The picture.** `--out` writes the map as [`map preview`](#a-picture-of-a-map) draws it,
at `--scale` pixels a tile (4 by default), with the analysis over it. The picture has no
labels, so here is what it shows:

| Drawn | Means |
| --- | --- |
| White lines | The walk between every pair of starts |
| Yellow lines | Each start's walk to its natural |
| Circles in a player's colour | That player's natural |
| Orange squares | Each main's way out, as wide as the passage |
| Red squares | The narrowest point of a walk between starts, where it is not a way out |

![map analyze's picture of a four-player desert map: white walks between the starts, yellow walks to the naturals, a circle on each natural and an orange square on each ramp](images/cli-map-analyze.webp)

*`scmjs map analyze "(4)Crossing.scx" --out layout.png --scale 8`. This map has no red
squares: its only narrow points are the mains' ramps.*

**Against the game.** These walks are not the game's: the game's pathfinder goes from
region to region and turns as a unit turns, which [`map rush`](#rush-distances) measures
by walking a unit in the game. Over nine maps (seven of Blizzard's and two from
`map generate`, 103 walks with a Zergling), the ground distance here was within 2.5% of
the game's walk on average and 8% at most. The game's walk is usually a little longer, so
the seconds here are a few percent quicker than `map rush`'s. Use this command to see a
layout in a second while you work, and `map rush` to time it in the game.

The command exits with 2 for a map with fewer than two start locations, and with 1 when no
copy of the game is found.

### Rush distances

`scmjs map rush` measures how long a rush takes between each pair of start locations. The
game walks a unit from each start location to every other, along the path a unit sent
there in a game would take, and times each walk. An SCV walks unless you name another unit
with `--unit`: by its name in the editor (`"Zerg Zergling"`), without the race
(`Zergling`, `Dragoon`), or by its number in units.dat. The rows of the table are the
starts walked from and the columns the starts walked to, each with its place on the map as
a clock face from the middle:

```
$ scmjs map rush "(4)Crossing.scx" --unit Zergling
(4)Crossing.scx 128 × 128, desert · 4 start locations · a Zergling walked 12 times · Remastered files
  1 → 2  4,376 px, 34.6 s
  …

✔ (4)Crossing.scx: a Zergling walked between 4 start locations by the game · 12 walks · 3.4 s

  from ╲ to                    1                 2                 3                 4
  1 11 o'clock                 –  4,376 px, 34.6 s  2,957 px, 23.5 s  3,826 px, 30.5 s
  2 4 o'clock   4,408 px, 34.9 s                 –  3,847 px, 30.9 s  2,871 px, 22.3 s
  3 1 o'clock   2,858 px, 22.7 s  3,847 px, 30.9 s                 –  4,535 px, 36.4 s
  4 8 o'clock   3,857 px, 30.7 s  2,937 px, 23.1 s  4,576 px, 36.8 s                 –

  Shortest 2 → 4: 2,871 px (90 tiles), 22.3 s · air 2,816 px, 1.02× the straight line
  Longest  4 → 3: 4,576 px (143 tiles), 36.8 s · air 3,806 px, 1.20× the straight line
```

The pixels are the distance the unit walked (32 to a tile) and the seconds are game time
at Fastest. The unit sets out five tiles from its start toward the middle of the map and
stops at the edge of the town hall at the other start: a neutral Nexus stands on every
start while the walks run, so the walk ends where a real rush ends, at the base. The two
directions between a pair can differ by a second or so, because the way out of each base
is not the same. The shortest and longest walks, by the pixels walked, are compared with
the straight line between the two starts, the distance a flyer goes. When the terminal is
too narrow for both figures, the seconds and the pixels come as two tables.

A walk that does not arrive is a finding too. Two starts with no ground between them, on
an island map or where the terrain walls one off, are reported as having no way; on a map
where no two starts are joined, the report says so under a warning and lists the straight
lines instead. On a map that places units of its own for player 1, the game walks those
beside the unit asked for, and only the unit asked for is reported; where the game did not
walk it at all, the pair is reported as not walked, with the reason. A unit that stops
short (at a wall of minerals or buildings the map places, say), gets stuck, or is still
walking after seven minutes of game time is named with how far from the base it ended.

The walks run in one game with nobody else in it: about four seconds for a four-player map
and fifteen for an eight-player map of 256 × 256. `--seed` changes the game's random
choices, such as which way a unit steps round another; the default is the one the editor's
Walkability plugin uses, so the two agree. `--json` gives every walk and the table as
data. A building or a flyer is refused (exit 2), as is a map with fewer than two start
locations, before the game starts. [`map analyze`](#a-maps-layout) gives the same
distances in a second without the game, within a few percent, beside the map's naturals
and narrow points.

### Is the map fair to every start

`scmjs map balance` is a melee map's report card. The same two sides play game after game
on the map, and the report has a row for each start location: how often the side that
started there won, how long its games lasted and how soon it met the enemy, beside the
numbers that need no game. The sides are your [bots](#bots): one bot plays the game's own
computer, or two bots play each other, as [`bot ladder`](#a-ladder-for-bots) plays them.

```sh
scmjs map balance "(4)Crossing.scx" --bots out/mybot.scmbot:p --races p --games 12 --parallel 4
scmjs map balance "(4)Crossing.scx" --bots mybot.scmbot,mybot.scmbot --games 12
```

```
$ scmjs map balance "(4)Test4.scx" --bots ualbertabot.scmbot:p,ualbertabot.scmbot:p --games 12 --parallel 4
12 games · UAlbertaBot vs UAlbertaBot (ualbertabot-2) · 4 start locations · 1248410ad2a0 · 4 at once
 2/12 ✔ UAlbertaBot (ualbertabot-2) P (start 4, 8 o'clock) beat UAlbertaBot P (start 3, 1 o'clock) · 9:39 · first contact 2:32 · seed 2
 …

(4)Test4.scx 128 × 128 · 12 games played · UAlbertaBot 8-4 vs UAlbertaBot (ualbertabot-2) 4-8 · 176 s

  Start              Games  Won  Lost  Win rate  Expected  Length  Contact  Rush    Minerals           Gas
  1      11 o'clock  8      1    7     13%       50%       8:10    2:22     32.0 s  9 × 1,500 · 6.4 t  1 × 5,000 · 7.8 t
  2      4 o'clock   3      2    1     67%       33%       11:05   2:16     32.7 s  9 × 1,500 · 6.4 t  1 × 5,000 · 7.8 t
  3      1 o'clock   9      7    2     78%       59%       7:40    2:26     32.0 s  9 × 1,500 · 6.4 t  1 × 5,000 · 7.8 t
  4      8 o'clock   4      2    2     50%       42%       9:13    2:27     32.8 s  9 × 1,500 · 6.4 t  1 × 5,000 · 7.8 t

  Pairs met: 1–2 ×3, 1–3 ×5, 3–4 ×4 · never: 1–4, 2–3, 2–4

▲ Start 1 (11 o'clock) wins only 13% where 50% was expected — its resources and distances are within 10% of the others', so the difference is in the ground or in how the games went.
```

The map above was made by `map generate` with its four quarters mirrored, so its starts
differ only in where they face. Twelve games of one bot against itself are enough to see
that this bot does worse from the top left; they are not enough to say why. Before you act
on a verdict, play more games, with more than one bot.

| Column | Means |
| --- | --- |
| Games, Won, Lost | The games a side started at this start location, and how they went. A game stopped at `--frames` is counted in Games only |
| Win rate | Won out of won and lost |
| Expected | What the two sides' own records predict for those games. With two sides of a strength it is 50%; when one side is stronger, a start it was dealt more often is expected to win more |
| Length, Contact | The average game, and the average time the first unit was lost to the other side |
| Rush | The average walk to the other starts, as [`map rush`](#rush-distances) measures it; `--no-rush` leaves it out |
| Minerals, Gas | The main's fields and geysers: those nearest this start and within 12 tiles of it, the amount each holds and their average distance in tiles |

The verdict compares each start's win rate with what was expected. When every start is
within 10 points, the map is called balanced, and the verdict gives the largest
difference. A start further off is named, with the number that sets it apart from the
others when one does (less gas, a mineral line further away, shorter walks to the enemy,
earlier fights). When the games are too few to tell the difference from chance, the
verdict says so and how far chance alone would move that start. When one side won every
game, the games say nothing about the starts, and the verdict asks for two sides of equal
strength; the same bot on both sides gives that.

The game deals the start locations itself, as it does in any melee game, and there is no
way yet to ask for a particular one. So each game's replay is played back afterwards to
see which start each side was dealt, and the rows are filled from those. Enough games give
every start its turn; the line under the table lists the pairs of starts that met and
those that never did. A bot playing itself plays each seed once, since the other lobby
order deals the same starts and gives nearly the same game.

A game takes from ten seconds to a minute or so, depending on the bots and how long it
lasts; `--parallel` plays several at once (by default up to four, as the computer's cores
and memory allow; a game takes about 1.5 GB for each bot in it). The replays are deleted
afterwards unless `--out` names a folder to keep them in, for `scmjs replay watch`.
`--json` gives every row, every game with the starts dealt, and the verdict as data. The
command exits with 1 when a game could not be played, and with 2 for a map with fewer than
two start locations.

## Replays

`scmjs replay` reads replays from any version, from 1.16 to Remastered. To see which of
the map's triggers fired in a replay, and when, see [Triggers in a replay's
game](#triggers-in-a-replays-game). To make a test from one, see [A test from a
replay](#a-test-from-a-replay).

### What a replay holds

`scmjs replay info` (or `scmjs info`) shows the players in their colours with race, APM
and team, the map, the game's length and speed, when it was played, and how much chat
there was. APM is counted the way the replay viewer counts it: every action except chat,
until the player left.

```
$ scmjs replay info ualbertabot-vs-computer-z_jungle-duel_PvZ_seed1.rep
UAlbertaBot vs Garm Brood  PvZ
Melee on (2)Jungle Duel

  Length       5:02 · 7,180 frames · Fastest
  Map          (2)Jungle Duel · 128 × 128 · Jungle World
  Game         oracle hosted by UAlbertaBot
  Recorded by  Brood War · 1.16 or earlier
  Mod          none
  File         ualbertabot-vs-computer-z_jungle-duel_PvZ_seed1.rep · 179 KB

  Players
    UAlbertaBot  Protoss  129 APM   team 1
    Garm Brood   Zerg     computer  team 2
```

That replay is from a [bot ladder](#a-ladder-for-bots), whose replays carry the game's
seed where a real game has its start time, so there is no `Played` line; a replay with
chat has a `Chat` line saying how many lines were said. A team game is headed by its
sides, `A & B vs C & D`, with the matchup after it (`TZvPZ`).

With `--json` each replay is an object with `path`, the file as you typed it; a file that
could not be read is `{ "file": <path>, "error": <why> }` in the same list.

The `Mod` line says which mod the game was played with, for a replay scmJS saved from a
game of a mod: the mod's name, the hash of its data set, its makers' link, and a `Plugins`
line below it with the plugins that ran. A replay of the game itself says `none`. See
[Replays of modded games](mods.md#replays-of-modded-games).

A player whose race is one a mod adds (a number past the game's eight) is named by the
replay's mod section when it lists the mod's races, else by the `races` of the `mod.json`
of the mod `--mod` names ([Races a mod adds](mods.md#races-a-mod-adds)), and otherwise
shows as `Race` and the number, `Race 69`. In the matchup such a race is the letter the
mod gives it (or the first of its name), or `?` when nothing names it. `--json` has each
player's `race` as shown in English and `raceId`, the number.

`--builds` adds what each player ordered: every unit, building, upgrade and technology,
when it was first ordered, how many times, and what one costs. These are the players'
orders, not what the game made: a player who clicks Train five times with money for two
has ordered five. The costs come from your copy of StarCraft's tables; without one the
names are there and the costs are left out. When `--starcraft` names a folder that is not
a copy of the game, the command tells you so instead of leaving the costs out.

```
$ scmjs replay info game.rep --builds
…
  Builds  (what each player ordered, first when, how often, and what one costs)
    Question
      Protoss Probe              0:01  ×186  50 minerals
      Protoss Pylon              0:47  ×17   100 minerals
      Protoss Gateway            1:18  ×4    150 minerals
      Protoss Assimilator        1:38  ×2    100 minerals
      Protoss Cybernetics Core   2:04  ×1    200 minerals
      Protoss Dragoon            2:47  ×70   125 minerals, 50 gas
      Singularity Charge         2:56  ×1    150 minerals, 150 gas
```

A mod's replay names its units by the mod, so `--builds` on one shows ids (`unit 7`) until
`--mod` names the mod: a folder, an `.mpq`, a mod's `.exe` or a `.zip`, as `scmjs mod`
reads them. The names and costs then come from the mod's tables.

The mod is checked first. [Its hash](mods.md#the-mods-hash), with its plugins or without
them, must be the one the replay names, or the command stops and prints both (exit 2). A
replay saved when the hash was calculated by an earlier rule is matched against the hash
the mod had then; [Replays of modded games](mods.md#replays-of-modded-games) has the
rules. With a replay that names no mod, `--mod` warns that its names may not match the
game in the replay, and uses them anyway. The `Names` line then says only where they are
from, since nothing in the replay says whether it is the same data set.

```sh
scmjs replay info game.rep --builds --mod "Cosmonarchy BW"
```

### The map a replay was played on

`scmjs replay map game.rep` writes out the map the replay was played on. A replay carries
the whole scenario the game loaded, so the map is there whether or not you still have the
file. It goes beside the replay with the replay's name and `.scx`, or to `--out`, as a
bare `.chk` or as an archive like a new map's, and opens in the editor like any map.
`--out` takes a name ending in `.scx`, `.scm` or `.chk` and creates its folder if needed;
a file that is there is refused unless `--force`. Only the scenario is in a replay, not
the map's sounds or other files, so Check Map may say a sound is missing. `--out -` writes
it to a pipe:

```sh
scmjs replay map game.rep --out - | scmjs map info -
```

### Watching a replay in the terminal

`scmjs replay watch game.rep` plays the replay in the terminal. The game is the play
page's engine, which plays the replay as the game itself does. You see a minimap redrawn
as the game goes: a dot for every unit in its player's colour, buildings as blocks,
mineral fields and geysers dim, and the ground shaded where the terminal has 24-bit
colour. Under it are the clock and frame, a line per player with minerals, gas, supply,
units alive and APM so far, and the last three lines of chat.

![replay watch three and a half minutes into a bot game on a generated jungle map](images/cli-replay-watch.webp)

*`scmjs replay watch` on a replay from a bot ladder, stopped at 3:33.*

A replay of a mod (one whose `replay info` names a mod) is refused, with the mod's name
and link: the engine here plays only with the game's own files, so the replay would play
out as a different game. `replay export` refuses one for the same reason.

Space pauses, `+` and `-` double and halve the speed, and `q` stops and leaves the last
picture on screen.

| Option | What it does |
| --- | --- |
| `--speed 4` | Plays at four times the game's Fastest; the default is 8. The engine plays a ten-minute game in a few seconds, so any speed holds. In a terminal only |
| `--from 6:30` | Starts there. A time past the replay's end is refused |
| `--cells 80x30` | The picture's size in characters; by default it fills as much of the terminal as the map's shape allows. In a terminal only |
| `--every 300` | Into a pipe or a file: the frames between lines, `0` for none. By default a line at each minute of the game's clock |
| `--json` | Into a pipe or a file, JSON lines: the start, a line at each minute (or each `--every` frames) with every player's figures and every unit's place, and the end, for a script or a plot |

When the output goes to a pipe or a file there is no picture. Instead, a line at each
minute of the game's clock (1:00, 2:00 and so on) gives every player's figures, with the
chat between them. The replay then plays as fast as the engine can, so `--speed` and
`--cells` do nothing there. The players' names, colours, chat and APM come from the replay
file, read as `replay info` reads it; the figures and the picture come from the game.

A player who leaves shows as `left at 10:05` on their line from then on, instead of the
zeros the game keeps for them. When the replay has played to its end, the last line says
who won (`Question won`), or that the game ended at the replay's end when nobody had won
by then. A replay from any version plays, except one from a game that held more units at
once than 1.16.1 allows, which is refused as the play page refuses it. It needs [your copy
of StarCraft and the engine](#commands-that-need-starcraft).

### Where things happened across many games

`scmjs map heatmap map.scx replays/` plays every replay on that map in the game and draws
where things happened as heat over the map's picture. By default that is where units died.
It can also be where units were killed, where buildings went up, or where the armies
walked. Name the replays one by one, or give folders to take every `.rep` file in them.

```sh
scmjs map heatmap "Fighting Spirit.scx" replays/
scmjs map heatmap fs.scx replays/ --what buildings --out buildings.png
scmjs map heatmap fs.scx replays/*.rep --what kills --player 1 --until 10:00
```

![map heatmap side by side: the map on the left, and on the right the same map in grey with heat where units died](images/cli-map-heatmap.webp)

*`scmjs map heatmap "(4)Crossing.scx" games --side-by-side --out heat.png`, over 18 games
a bot played against the game's computers on a map from `map generate`: 2,878 deaths, most
of them on two of the mains' ramps. No side was dealt the bottom right start in these
games, so it has no heat.*

Only replays played on this map count. A replay carries the map the game loaded, so the
replay counts when that is the same map as the file, or a map with the same name and size,
such as an earlier version of it. The others are listed as left out, with the map they
were played on, and `--any-map` takes them anyway: each replay's own game is played and
laid over this map. What happened off this map, in a replay of a bigger one, is reported
and not counted. [`replay map`](#the-map-a-replay-was-played-on) gets you the map from one
of the replays when you do not have the file.

Each replay is played to its end, as [`replay watch`](#watching-a-replay-in-the-terminal)
plays it, a few at once. A line reports each one as it is done, with its races, its length
and what it gave. A 35-minute game takes about 25 seconds. What each replay gave is kept
in your cache folder, keyed by the replay's contents, so the next run plays only the
replays it has not seen. Changing `--what`, `--player` or `--until` needs nothing played
again.

| Option | What it does |
| --- | --- |
| `--what deaths` | Where units died (the default). Every unit the game counts as killed, placed where it last stood, except a Reaver's Scarabs and spells running out |
| `--what kills` | The same places, counted for the player who killed the unit; deaths with no killer are left out |
| `--what buildings` | Where buildings were placed, a Drone's buildings and refineries on geysers included; what stood at the start is not |
| `--what paths` | Where the armies walked: every second, each army unit that has moved to another tile. Workers are left out, or their mining would outshine everything |
| `--player 2` | One player's events, by number as the map's slots count them, or by name as the replays have it (`--player Flash`). For kills, that is the killer |
| `--until 8:00` | Only what happened by then in each game |
| `--out heat.png` | Writes a PNG at `--scale` pixels per tile, 4 by default, as `map preview` does. `--out -` writes it to standard output |
| `--side-by-side` | The map as `map preview` draws it beside the heat |
| `--parallel 2` | How many replays are played at once: half your processors by default, at most 4. Each takes about 750 MB of memory |
| `--json` | The counts per tile, the busiest first, and per unit type, with the replays taken and left out |

The ground is drawn in grey so that no colour of the tileset reads as heat, with the
mineral fields and geysers in grey too and the start locations framed in white. The heat
spreads each event over a tile or two and goes from dark violet where little happened to
pale yellow where the most did. Under the picture are the count, the busiest tile and the
units most counted. The terminal draws it as `map preview` does, and `--width` sets its
columns.

A file that is not a replay, or that cannot be read (an empty file, a cut-off one), is
listed as left out with the reason, and the others still count; when no file named could
be read, or a folder holds no replays, the command says so and exits with 2. A replay the
game cannot play is listed with the reason, and the others still count; the command then
exits with 1. It needs [your copy of StarCraft and the
engine](#commands-that-need-starcraft).

### A video or GIF of a replay

`scmjs replay export game.rep` makes a video of the replay with the game's own pictures,
to share where nobody has the game, such as a Discord channel, a forum post or a web page.
The play page's replay viewer draws it in a browser already on your computer, Chrome,
Chromium or Edge started without a window, with the pictures from your own copy of
StarCraft.

```sh
scmjs replay export game.rep --from 14:00 --to 14:30           # game.webm beside the replay
scmjs replay export game.rep --out fight.mp4 --follow 2 --from 20:30 --to 20:58
scmjs replay export game.rep --out game.gif --whole-map --speed 16 --to 6:00
```

![One frame of a clip: Zealots attacking a burning Barracks in a Terran base](images/cli-replay-export.webp)

*One frame of
`scmjs replay export game.rep --out fight.webm --follow starter --from 7:10 --to 7:25`, at
1280 × 720: the camera has followed the bot's Zealots into the computer's base.*

The game is stepped picture by picture rather than played and filmed, so the clip plays at
the speed you ask for, however fast your computer is, with no frames dropped. A 720p clip
takes about as long to make as it lasts, less for a quiet part of the game and more for a
big fight. Before that, the game has to run on to `--from`, which takes about two seconds
for each minute of the game, some forty seconds to reach twenty minutes in.

| Option | What it does |
| --- | --- |
| `--out clip.webm` | The file: `.webm`, `.mp4` or `.gif`. By default the replay's name with `.webm`, beside it |
| `--from 4:30`, `--to 5:00` | Where the clip starts and ends in the game; the whole game by default |
| `--follow <player>` | The camera stays on that player's play. Name them, give the start of the name, or a number as `replay info` lists the players. The first person in the replay by default |
| `--at 64,40` | The camera holds on this tile |
| `--whole-map` | The whole map, scaled to fit |
| `--speed 4` | Four times the game's Fastest. The default is 1, the game's own pace |
| `--resolution 1920x1080` | The clip's size in pixels: 1280x720 by default, 640x360 for a GIF. Each side is even; an odd one is made the next even one, and the command says so |
| `--fps 30` | Pictures per second, 24 by default and 12 for a GIF. A GIF counts in hundredths of a second, so 12 becomes 12.5 |
| `--browser <path>` | The browser to draw with, or the `SCMJS_BROWSER` setting. Otherwise one is found in the usual places |
| `--json` | The file as you named it, its size and the time each part took, as JSON. Progress still goes to standard error |

Following a player, the camera goes where their army is, and to the biggest fight the army
is in. To know that, the engine runs the game through first and reports every unit, as it
does for `replay watch`. The camera holds still while what it shows stays near the middle
of the screen, pans to a place within reach, cuts to one further away, and does not chase
a lone scout. The view shows as much of the map as the game's own screen does, at a whole
number of pixels for each of the game's, two at 720p, so the pictures stay sharp.

A `.webm` (VP9) or a `.gif` needs nothing more. An `.mp4` (H.264) is made from the `.webm`
with [ffmpeg](https://ffmpeg.org/download.html) when it is installed. Without it the
command says so and makes nothing. The GIF is made from the pictures as drawn, each with a
palette of its own, which keeps the game's colours exact. A GIF of a camera that moves is
large, so keep it short: eight seconds of a fight at 640x360 is about 12 MB. A 30-second
720p `.webm` is about 8 to 10 MB. Progress is shown as it goes, and the file's name and
size are printed at the end. When the browser stops before the clip is made, the command
tells you what to try: `scmjs doctor` says whether a browser is found and starts, and
`--browser` names another.

The pictures are the classic game's, whichever copy you have. Remastered's own pictures
are not drawn yet, and there is no sound. Besides your copy of StarCraft, the command
needs [the engine](#commands-that-need-starcraft) and the play page itself, both fetched
once from scmjs.dev and kept.

### Opening a replay in scmJS

`scmjs replay open game.rep` opens the replay in the replay viewer of the scmJS desktop
app, or of the editor in your browser when the app is not installed, the same way
[`map open`](#opening-a-map-in-scmjs) opens a map.

`scmjs replay share` gives a link that anyone opens to watch the replay: see [Sharing from
the terminal](#a-link-to-a-replay).

## Mods

A mod is the game with other data: other tables, animation scripts, pictures, sounds,
strings and AI. `scmjs mod` reads a mod as its makers ship it (a folder, an `.mpq`, a
self-executing `.exe` or a `.zip`), unpacks it into a folder of text and pictures to edit
and keep in git, checks it, compares two versions, packs it back into the MPQ the
launchers load and hands it to the play page:

```sh
scmjs mod info MyMod.mpq
scmjs mod unpack MyMod.mpq mymod
scmjs mod build mymod -o MyMod.mpq
scmjs mod play mymod --map "(2)Ridge.scx"
```

[The commands](mods.md#the-commands) in the mods guide go through each, with its options
and output; the guide also has the folder's form, [the mod's hash](mods.md#the-mods-hash)
and how the folder works with PyMS, MPQDraft, FireGraft and samase.

## Sharing from the terminal

These commands use your [scmjs.dev account](guide.md#your-scmjsdev-account). Besides them,
only a command given a [scmjs.dev link](#links-in-place-of-files) in place of a file talks
to scmjs.dev, and it needs no account. An AI tool running `scmjs mcp` can use the account
too, with the session `scmjs login` keeps, and asks you before it uploads or deletes: see
[Your scmjs.dev account](ai-tools.md#your-scmjsdev-account).

### Signing in

`scmjs login` opens a page in your browser, which opens Discord's sign-in as the editor
does (`--provider google` or `battlenet` for the others). The command says who signed in
once you have approved it. It waits two minutes for you. With `BROWSER=none` it prints the
page's address for you to open.

Over SSH, in a container, or anywhere else the browser cannot reach the computer the
command runs on, sign in by code instead with `scmjs login --device`. The command prints
an address and a code:

```
$ scmjs login --device
ℹ On any device with a browser, open https://api.scmjs.dev/device and enter this code:

    WDJB-MJHT

  Waiting for you to allow it · 9:41 left · Ctrl+C cancels
```

Open the address on your phone or another computer, enter the code, and sign in there with
Discord, Google or Battle.net. The page then shows which computer is asking
(`scmjs on <its name>`) and the code again: check that it is the one in your terminal and
press **Allow**, and the command says who signed in. **Deny** tells the command no. Allow
only a code you started yourself: whoever holds the session can use your account's maps,
replays and links, and its balance for AI features. The code expires after ten minutes.
`--qr` also draws the address with the code filled in as a [QR code](#qr-codes), so a
phone can open it without typing.

You often do not need the option: in an SSH session with no display, or in a container,
`scmjs login` signs in by code by itself and says so in one line; `--no-device` keeps the
browser sign-in, for example when you forward the port yourself. A server that does not
offer sign-in by code says so, and then you sign in on a computer with a browser.

The session is kept in a file only you can read: `~/.config/scmjs/session.json`, or
`%APPDATA%\scmjs\session.json` on Windows. `scmjs logout` ends the session on scmjs.dev
and deletes the file.

`scmjs account` (or `scmjs account show`) says who you are signed in as, how much of your
storage is in use, and the maps you are sharing for editing with their links, each also as
a QR code with `--qr`. `--json` prints it as JSON. `scmjs account login` and
`scmjs account logout` are the same as `scmjs login` and `scmjs logout`. What the account
keeps, with every link, is [`scmjs library`](#your-library).

When scmjs.dev refuses something, for instance because your storage is full or you are
sharing too many maps at once, the command shows scmjs.dev's own message. Until you sign
in, `share`, `map share`, `replay share`, `replay sync`, `account` and `library` say "Sign
in first: scmjs login" and exit with 2 (`library get` with a link needs no sign-in).
`map play` does not need it: the play page asks you to sign in there.

### A link to a map

`scmjs map share ridge.scx` does what the editor's **Account ▸ Copy Link to This Map…**
does, from the file: the map is saved to your scmjs.dev account and you get a link anyone
can open a copy of it with, in their own editor and without signing in. The copy is
theirs; nothing they do changes yours. The user guide's [Giving someone a
copy](guide.md#giving-someone-a-copy) says more about such links.

```
$ scmjs map share ridge.scx
https://scmjs.dev/editor/map/sJ5Z3w12SFSoLCD6zej-b46a
Ridge · 128 × 128 · 61 KB · revision 1, a new map on your account
Anyone with the link opens a copy in their editor, without signing in.
```

The link is the first line on its own, so `scmjs map share ridge.scx | head -1` is just
the link. When your account already has a map with the same file name, the file is saved
as its next revision and the line says which; `--new` makes a new map anyway. Sharing a
file that is already on the account unchanged stores nothing and gives the link it had.
The link opens the revision you shared, so a link you have posted does not change when you
share the map again.

| Option | What it does |
| --- | --- |
| `--name` | The map's name on your account (the scenario's name otherwise) |
| `--note` | The revision's note |
| `--new` | A new map on the account, even when one has this file name |
| `--qr` | A [QR code](#qr-codes) of the link under it |
| `--copy` | The link on the clipboard too ([Copying the link](#copying-the-link)) |
| `--no-link` | The map on your account and no link ([Keeping a file without a link](#keeping-a-file-without-a-link)) |
| `--no-picture` | No picture for the link's card |

With a copy of StarCraft on the computer, as for `map preview`, the command draws the
map's picture for the link's card; without one the map goes up without a picture and the
card shows its size instead. `-` in place of the map reads it from a pipe. Account ▸ My
Maps… in the editor lists the map with its revisions and links, and can remove them.

### Editing a map together

`--edit` makes a link to edit the map together instead, as **Account ▸ Share this Map…**
does: whoever opens it edits the same map with you, each in their own editor (see the user
guide's [Editing a map together](guide.md#editing-a-map-together)). It stays open until
everyone has left, and closes after a while if nobody comes. `--keep day`, `week`, `month`
or `forever` keeps it open that long after its last edit, saved on your account as a map
of its own, or as the next revision of the one with the same file name, as the Share
dialog's *Keep it open* does.

```
$ scmjs map share ridge.scx --edit --keep week
https://scmjs.dev/editor/share/49vlCkKoYvMJGzIah5I0Vo_y
Ridge · 128 × 128 · 61 KB · shared for editing, kept open for a week after its last edit, stored on your account
Anyone with the link edits the map with you in their editor, without signing in.
```

### A link to a replay

`scmjs replay share game.rep` stores the replay on your account (My Maps ▸ Replays; up to
8 MB each, counted with your maps) and prints its link,
`https://scmjs.dev/replay/<token>`. Anyone can open that link to watch the replay in the
editor's analysis, and where links get a card, it shows the map and the players. The map's
picture on the card is drawn from the map in the replay when your copy of the game is on
the computer. `--note` adds a note, `--no-picture` leaves the picture out, and `--qr`
draws a QR code. The same replay shared again gives the link it already has.

```
$ scmjs replay share game.rep
https://scmjs.dev/replay/xU9wy1hINIMnnVb5EU3JzdNn
투혼 1.3 · PvT · Question vs Drywater · 10:08 · 151 KB · stored on your account
Anyone with the link watches it in the editor, without signing in.
```

### A moment in a replay

`--at` makes the link open at a moment of the game, as **Share** on the analysis's
timeline does. Whoever opens it finds the replay paused there. The time is game time, as
the timeline shows it: `6:42`, `1:02:03`, or a number of seconds.

```
$ scmjs replay share game.rep --at 6:42
https://scmjs.dev/replay/xU9wy1hINIMnnVb5EU3JzdNn?t=6:42
투혼 1.3 · PvT · Question vs Drywater · 10:08 · 151 KB · already on your account
Anyone with the link watches it from 6:42 in the editor, without signing in.
```

`--play` sends whoever opens the link to the play page instead, to play on from that
moment as one of the replay's players: the card there runs the game to the moment and
seats them, as the user guide's [Sharing a replay](guide.md#sharing-a-replay) describes.
They need their own StarCraft files, as the play page always does. Name the player by name
(the start of one is enough when only one player's name starts that way) or by the slot
number the game gave them. `--play` with no player lets the person choose on the card, and
`--play` without `--at` plays from the start.

```
$ scmjs replay share game.rep --at 6:42 --play Drywater
https://scmjs.dev/replay/xU9wy1hINIMnnVb5EU3JzdNn?t=6:42&play=2
투혼 1.3 · PvT · Question vs Drywater · 10:08 · 151 KB · already on your account
Anyone with the link plays on from 6:42 as Drywater on the play page, with their own copy of StarCraft.
```

A replay has one link, and the moment is part of the address, so sharing it again at
another moment stores nothing and makes no second link. A time past the end of the game,
or a player the replay does not have, is refused with exit 2 and a line that says how long
the game is or who played it, by slot:

```
$ scmjs replay share game.rep --play 1
✖ --play 1: no player of game.rep is in slot 1
  Its players, by slot: 0 Question, 2 Drywater.
```

| Option | What it does |
| --- | --- |
| `--at` | The moment the link opens at: `m:ss`, `h:mm:ss` or seconds |
| `--play` | Whoever opens the link plays on as this player: a name or a slot; with no player, they choose |
| `--note` | A note, as My Maps shows it |
| `--qr` | A [QR code](#qr-codes) of the link under it |
| `--copy` | The link on the clipboard too ([Copying the link](#copying-the-link)) |
| `--no-link` | The replay on your account and no link ([Keeping a file without a link](#keeping-a-file-without-a-link)) |
| `--no-picture` | No map picture for the link's card |

### Sharing several files at once

`scmjs share` takes maps and replays together and gives each its link, telling a map from
a replay as `scmjs info` does. A map is shared as `map share` shares it and a replay as
`replay share` does. Each file's link is the first of its lines, with a blank line between
files, so `scmjs share ridge.scx | head -1` is still just the link.

```
$ scmjs share ridge.scx game.rep --at 6:42
https://scmjs.dev/editor/map/sJ5Z3w12SFSoLCD6zej-b46a
Ridge · 128 × 128 · 61 KB · revision 1, already on your account as it is
Anyone with the link opens a copy in their editor, without signing in.

https://scmjs.dev/replay/xU9wy1hINIMnnVb5EU3JzdNn?t=6:42
투혼 1.3 · PvT · Question vs Drywater · 10:08 · 151 KB · already on your account
Anyone with the link watches it from 6:42 in the editor, without signing in.
```

It takes both commands' options. `--name`, `--edit`, `--keep` and `--new` apply to the
maps and `--at` and `--play` to the replays; an option given when none of the files is of
its kind is refused (exit 2), and so is `--name` with more than one map. A file that
fails, for instance because your storage is full, is reported on standard error and the
others carry on; the command then exits with 1. `--json` prints each file's result with
its `link` at the top (`null` with `--no-link`), one object for one file and a list for
several.

### Copying the link

`--copy` on `share`, `map share` and `replay share` puts the link on the clipboard as well
as printing it, one link a line when there are several. It uses the system's own tool:
`clip.exe` on Windows and in WSL, `pbcopy` on macOS, and on Linux `wl-copy`, `xclip` or
`xsel`, whichever is installed. Without one, the command says so on standard error and
carries on; the link is still printed.

### Keeping a file without a link

`--no-link` saves the map or replay to your account and makes no link, for files you want
kept on scmjs.dev without handing them to anyone. A map is saved as a new map or as the
next revision of the one with the same file name, as for a link. The output says that
nothing was linked:

```
$ scmjs share ridge.scx --no-link
Ridge · 128 × 128 · 61 KB · revision 2, a new revision of Ridge
Not linked: nobody else can open it yet. scmjs map share gives it a link.
```

Sharing the file later makes its link then, without storing it again. `--no-link` cannot
be combined with the options that only make sense for a link: `--edit`, `--keep`, `--at`,
`--play`, `--copy` and `--qr`.

### Your library

`scmjs library` lists what your account keeps, as the site's Library page and the editor's
**Account ▸ My Maps…** do: your maps with their revisions and copy links, your replays
with theirs, and the maps you are sharing for editing. Each link is printed whole, so you
can copy it, with how many times it has been opened:

```
$ scmjs library
Maps
  Ridge     3 revisions · 2.8 KB · 64 × 64 · 2026-11-14  3f2a9c1e
    https://scmjs.dev/editor/map/sJ5Z3w12SFSoLCD6zej-b46a · revision 3, opened 12 times
    https://scmjs.dev/editor/map/Qm8vT0aYc2LrXk1pWd7eNf3h · the newest revision, not opened yet
    https://scmjs.dev/editor/share/49vlCkKoYvMJGzIah5I0Vo_y · shared for editing
  Test map  1 revision · 2.8 KB · 64 × 64 · 2026-11-10  a81b22c0

Replays
  Fighting Spirit · PvT  Ann vs Bob · 12:34 · 33 KB · 2026-11-12  77aa01bc
    https://scmjs.dev/replay/pX4nR8Lq0Tz6Vw2yBc9dFg1J · opened 3 times

Shared for editing  2 of 3 at once
  Ridge   kept open for a week · nobody in it
    https://scmjs.dev/editor/share/49vlCkKoYvMJGzIah5I0Vo_y
  Sketch  open until everyone leaves · 2 people in it
    https://scmjs.dev/editor/share/Hk2mP7sQ9rT4uW6xZ8bD0fG3

Storage  44 KB of 250.0 MB · 2 maps, 4 revisions, 1 replay
```

`scmjs library maps`, `library replays` and `library shared` list one part. `--json`
prints the list as JSON, every link with its token, revision and count of opens.

The other `library` commands name one map or replay in any of these ways: a link to it,
its id (the eight characters at the end of its row, or more), a map's name or file name,
or a replay's file name. Names are matched without regard to case. When a name fits more
than one, the command lists them with their ids and you name one by its id.

`scmjs library get Ridge` downloads the map's newest revision into the current folder,
under the file name it has on the account; `--revision 1` downloads an older one, `-o`
names another file, and `-o -` writes to standard output. It does not write over a file
that is there unless you add `--force`. Given a link to a map or a replay, it downloads
that file, whoever it belongs to and whether or not you are signed in:

```
$ scmjs library get Ridge --revision 1 -o ridge-1.scx
✔ Ridge, revision 1 · from your account · written to ridge-1.scx · 2.8 KB
$ scmjs library get https://scmjs.dev/replay/pX4nR8Lq0Tz6Vw2yBc9dFg1J
✔ Fighting Spirit · PvT · Ann vs Bob · from the link · written to game.rep · 33 KB
```

A link to edit a map together is not a file. You get the map through it only when the map
is yours and kept open; then it is the map's newest revision.

| Command | What it does |
| --- | --- |
| `scmjs library rm <map or replay>` | Deletes the map with all its revisions and links, or the replay with its links |
| `scmjs library rm <map> --revision 2` | Deletes one revision of a map, and the links to that revision |
| `scmjs library unlink <link>` | Makes one link stop working: a copy link, a replay's link, or a map shared for editing |
| `scmjs library rename <map> <name>` | Gives a map another name on the account |
| `scmjs library note <map> <note>` | The note on the newest revision, or on `--revision n`; `""` clears it |

`rm` and `unlink` cannot be undone, so each says first what goes, and who loses what:

```
$ scmjs library rm Ridge
Deletes the map Ridge: its 3 revisions (8.5 KB) and its 2 links.
People with those links can no longer open it.
It is shared for editing too: that link stops working and anyone in it is sent out.
Delete it? [y/N]
```

Then it asks. Where there is no terminal to ask on, in a script or a pipe, the command
stops with exit code 2 unless you add `--yes`. `--dry-run` says what would go and changes
nothing. You cannot delete a map's last revision; delete the map instead. Deleting the
newest revision makes the links to "the newest revision" open the one before it. Unlinking
a map shared for editing ends the sharing: the people in it are sent out, and a map kept
open stays on your account as it was last edited, while one shared until everyone leaves
is not kept anywhere.

### Links in place of files

Every command that reads a map or a replay also takes a scmjs.dev link to one, and reads
it as if it were the file:

```sh
scmjs replay info https://scmjs.dev/replay/pX4nR8Lq0Tz6Vw2yBc9dFg1J
scmjs map preview https://scmjs.dev/editor/map/sJ5Z3w12SFSoLCD6zej-b46a
scmjs map diff https://scmjs.dev/editor/map/sJ5Z3w12SFSoLCD6zej-b46a ridge.scx
```

The file is downloaded the way the editor opens the link, without signing in, and counts
as one open of the link. Each form of link the site gives works: `/editor/map/…`,
`/replay/…` and `/editor/replay/…` (a moment such as `?t=6:42` is ignored; the whole
replay is read), and the play page's `/play/?replay=…`. A link to edit a map together is
not a file, and is refused.

A link is never written to. A command that would write the map back over its input, such
as `map set` or `map triggers import`, asks for a file with `-o` instead, and one that
writes a file beside its input, such as `replay map`, writes it in the current folder.
`map open` and `replay open` open the link itself in your browser. `map log`, `map blame`
and `map diff --rev` read git's history, which a link does not have.

### Your replays on your account

`scmjs replay sync` stores the replays of your games on your scmjs.dev account, so they
are in My Maps ▸ Replays wherever you sign in. With `--watch` it keeps running and stores
each game as soon as StarCraft saves its replay:

```
$ scmjs replay sync --watch
Replays in /mnt/c/Users/ann/OneDrive/Documents/StarCraft/Maps/Replays
ℹ Watching for new games. Ctrl+C stops.
✔ 143500,(2)Bottleneck.rep · Bottleneck · TvP Ann vs Auriga Tribe · 0:39 · stored
✔ 2026-11-16 133639,Twin Lanes of Char.rep · Twin Lanes of Char · TvZ Ann vs Garm Brood · 1:59 · stored
^C
✔ Uploaded 2 replays (91 KB) · 6 already on your account
Storage: 1.1 MB of 250.0 MB
```

Each replay gets one line: its file, the map, the matchup and players, the game's length,
and `stored`. Without `--watch` the command stores what is new and stops.

**Where it looks.** With no folders named, the command looks where StarCraft saves
replays:

- StarCraft: Remastered keeps them in your Documents folder, under
  `StarCraft\Maps\Replays`. Games saved by name are at the top, the copies saved
  automatically are in `AutoSave`, in a folder for each day, and the last game is always
  `LastReplay.rep`. When Windows keeps Documents in OneDrive, the folder is under
  `OneDrive\Documents` instead, and the command looks there too.
- StarCraft 1.16.1 keeps them in its installation's `maps\replays` folder.

From WSL the command looks in the Windows users' Documents under `/mnt/c/Users`. Every
`.rep` file in the folders and their sub-folders counts. Name the folders yourself, as in
`scmjs replay sync D:\Replays`, to look somewhere else.

**The first sync.** The first time you sync, the replays already in the folders are not
uploaded, so years of games do not fill your storage at once. In a terminal the command
asks first, with how many there are and their size. From then on, every game saved after
that first sync is stored. `--since 2026-11-01` takes the replays from that date on,
`--since 7d` those of the last week, and `--all` every one; `--dry-run` lists what would
be stored without storing anything.

**What is not sent twice.** A replay your account has already is not sent again, whatever
its file is called. `LastReplay.rep` holds a different game each time you play, and each
of those games is stored once, under the date and time it was saved and the map's name.
When StarCraft has also saved the game in `AutoSave`, it is stored under that name
instead. The command remembers what it has read in `replay-sync.json`, next to your
session file, so a second run reads only the replays that are new or changed.

A file that is not a replay, or is larger than the 8 MB scmjs.dev takes, is skipped and
named in the summary. A replay StarCraft is still writing is stored once it stops
changing. When your storage is full, or the account has as many replays as it may keep,
the command stops with scmjs.dev's message. Delete replays or old map revisions in My
Maps, then run it again.

**Links.** The replays are stored, not shared: nobody sees them until you share one.
Running `scmjs replay share` on a stored replay gives it a link without storing it again.
`--link` makes a link for each replay as it is stored, printed in place of `stored`, with
the map's picture for its card when your copy of the game is on the computer.

| Option | What it does |
| --- | --- |
| `--watch`, `-w` | Keeps running and stores each game as it is saved, until Ctrl+C |
| `--since <date>` | Replays from that date on (`2026-11-01`), or from that many days back (`7d`) |
| `--all` | Every replay in the folders, however old |
| `--dry-run` | Lists what would be stored, and stores nothing |
| `--link` | A link for each replay too |
| `--no-picture` | With `--link`, no map picture for the links' cards |
| `--starcraft <folder>` | Your installation of StarCraft, for the pictures |
| `--json` | One JSON object at the end; with `--watch`, a JSON line for each replay as it is stored, then one for the summary |

In `--watch`, the command looks at the folders every five seconds. It checks only whether
the folders and `LastReplay.rep` have changed, and reads a replay only when one has, so it
stays light on a folder of thousands of replays and on a Windows drive seen from WSL.

### A game with other people

`scmjs map play ridge.scx` opens scmjs.dev/play in your browser with the map and asks it
for a lobby. The page hosts the game, as when you press Invite Players there, and the
command prints the invite link for you to send around:

```
ℹ Opening ridge.scx in the play page in your browser
✔ Lobby open: send this link to the people you want to play with
  https://scmjs.dev/play/?game=invite1x4hunfg
✔ Handed to the play page
```

Opening a lobby needs a scmjs.dev account, so the page asks you to sign in when you are
not, and opens the lobby once you have. The first time, it asks for the game's files too,
as the play page always does. The people you send the link to need their own StarCraft
files and no account. The command waits up to five minutes for the page. `--json` prints
the link, the invite code and what the page said on the way, with the hand-over's own
lines on standard error, and `--qr` draws a QR code. With `BROWSER=none` nothing is opened
and the command prints the page's address for you to open.

### QR codes

`--qr` on `share`, `map share`, `replay share`, `map play` and `account` draws each link
as a QR code under it, for the people next to you to open on a phone. The link stays the
first line. On `login --device` it draws the sign-in page's address with the code filled
in.

![A QR code drawn in the terminal under a map link](images/cli-qr.webp)

*A link and the code `--qr` draws under it.*

The code is drawn with half-block characters, two rows of the code to a line, black on
white where the terminal shows colour. Without colour it is drawn for a dark terminal,
light marks on the dark background, which phone cameras read too. The old Windows console
has no such characters, so there it is drawn with `#`, twice as wide.

### Settings

| Setting | Effect |
| --- | --- |
| `SCMJS_SESSION` | Another file for the session |
| `SCMJS_REPLAY_SYNC` | Another file for what `replay sync` remembers (`replay-sync.json` next to the session otherwise) |
| `SCMJS_SERVER` | Another server than `https://api.scmjs.dev`, such as one of your own; its links carry its address for the editor, and a link that carries none is downloaded from it. The play page does not read that address, so a `--play` link made this way opens only where the play page is set to the same server |

## Bots

`scmjs bot` builds a [BWAPI](https://github.com/bwapi/bwapi) 4.4.0 bot, the C++ AI modules
of the bot tournaments, into one `.scmbot` file, and plays it. It also plays a bot written
in JavaScript, which needs no build. [The bot guide](bots.md) starts from the bot rather
than the command: [which BWAPI bots play here](bots.md#bringing-a-bwapi-bot), and [a first
bot in JavaScript](bots.md#a-first-bot).

### Building a bot

You can play against a built bot at [scmjs.dev/play](https://scmjs.dev/play/): **Options →
Community bots → Add a bot from a file…**, then choose it for a computer slot. Building
needs [Docker](https://docs.docker.com/get-docker/): the toolchain is a Docker image, a
few GB, downloaded the first time.

Run the commands in your bot's folder:

```sh
scmjs bot init      # scmbot.json, read from the bot's Visual Studio project
scmjs bot build     # out/<key>.scmbot
```

With no bot yet, `scmjs bot new` writes one to start from, which mines, trains workers and
builds supply. A bot for a mod is written against the mod's own names, which
`scmjs mod header --bot` puts in its folder ([a bot made for a
mod](mods.md#a-bot-for-your-mod)). A build needs a licence file for the bot (`LICENSE`,
with any licence you choose), since it goes into every build and is shown with the bot.
`bot new` names `LICENSE` in `scmbot.json` and leaves the file to you; `bot build` says
when it is missing before Docker starts. When Docker is not installed or not running, or
the toolchain's image cannot be fetched or started, the command exits with 2.

`scmjs bot update` fetches the newest toolchain, the one the play page expects. The
toolchain's guide, with what it does for code written for Visual Studio and the fields of
`scmbot.json`, is at [github.com/scm-js/scmbot](https://github.com/scm-js/scmbot).

### Playing a bot

`scmjs bot run out/mybot.scmbot "(2)Jungle Duel.scx"` plays the bot against the game's own
computers with no page open. The game is the play page's engine, and the bot sits in the
player's seat. It needs [your copy of StarCraft and the
engine](#commands-that-need-starcraft).

```
UAlbertaBot on (2)Jungle Duel.scx 128 × 128, jungle · bot zerg vs computer zerg · seed 1794078640 · Remastered files
  Loaded the AI Module: bot
  UAlbertaBot: BWAPI 4.4.0.0 RELEASE is now live using "bot".
  UAlbertaBot: Enabled Flag UserInput
  frame   2000  P1 bot Z 152/0 4/9  |  P2 computer Z 252/0 9/9
  frame   4000  P1 bot Z 88/0 9/9  |  P2 computer Z 56/0 0/17
✔ the bot won at frame 5194 · 39 KB of orders · 0.21 ms a frame game, 0.32 bot · 4.5 s
```

| Option | What it does |
| --- | --- |
| `--race` | The bot's race: `zerg`, `terran`, `protoss` or `random`, or its first letter, in any case |
| `--opponents zerg,terran` | The computers' races, one computer each (`z,t` alike). More than the map's start locations leave room for is refused |
| `--seed` | Fixes the game: the same seed, bot and map give the same game |
| `--frames` | Stops a game nobody has won, at 24 frames a second: 50,000 is about 35 minutes of play. A time, `20:00`, works too |
| `--every` | The frames between progress lines; 0 for none |
| `--data folder` | Keeps the files the bot writes between games (its `bwapi-data/write`), as the play page does |
| `--mod` | Plays a mod, its plugins and FireGraft project with it ([a bot on a mod](#a-bot-on-a-mod)) |
| `--ums`, `--melee` | The map with its own settings, or a melee game; by default the map's own settings when it looks made for them, or when the mod has plugins |
| `--json` | Everything as data, the mod's name and hash at the top under `mod` |

The bot can also be one written in JavaScript or TypeScript for the play page's own bot
interface: a `.js`, `.mjs` or `.ts` file whose default export has a `name` and either
`onFrame(game)`, called every few frames with the game and the means to order it about
(`game.want("Marine", 40)`, `game.army.attack(game.enemyBase())`), or `create`, for a bot
that keeps its own books from the plain view. Nothing is built:
`scmjs bot run mybot.js "(2)Jungle Duel.scx"` plays the file as it is, on the same game
and with the same options; BWAPI tells the bot about the game and carries out its orders.
With `--mod`, the bot is told the mod's name and hash and given its tables, every unit
called by the mod's name ([a bot made for a mod](mods.md#a-bot-for-your-mod)). A
TypeScript file needs Node 22.18 or newer, which reads TypeScript itself; with an older
Node, compile it to JavaScript first. `--data` is for BWAPI bots only. [The bot
guide](bots.md) has a first bot to start from and everything `game` offers.

The bot's own text is printed as it comes. A loss is a result, not a failure: the command
exits with 0 whoever won, with 1 when the bot printed errors, and with 2 when the game
could not start. Every option value, the bot file and the map are checked before anything
starts. If the map and the bot are given the wrong way round, or a replay is given in
place of the map, or the bot's folder in place of its file, the command says what each one
is. A map compressed with zlib, which only StarCraft: Remastered opens, is refused (the
game here plays as 1.16.1; `scmjs map optimize --compression pkware` writes a copy it
opens). When the game itself refuses something, the command gives the game's message
without its addresses and stack, and `SCMJS_DEBUG=1` shows it whole.

#### A bot on a mod

```sh
scmjs bot run out/cosmonarchy-example.scmbot "(4)Exodus 1.0.scx" --mod "Cosmonarchy BW" --race terran
```

`--mod` takes a mod as `mod info` does: a mod folder, an `.mpq`, a mod's `.exe` or `.zip`,
or the release folder as its makers ship it. The mod's files are laid over the game's, and
its code runs beside the bot: every module of it the mod's hash has a line for (the
plugins it carries as files, the plugins its patcher `.exe` carries in itself, the
libraries they load) and its FireGraft project, loaded before the game starts, as the play
page loads them. The map is played with its own settings, as a mod's maps are meant to be,
when the mod has plugins or the map looks made for its own settings; a melee map under a
mod with no plugins (one whose only code is a FireGraft project, say) is played as melee.
`--melee` and `--ums` choose either way. If the map's own settings seat no other player,
so that nobody plays against the bot, the command says so and suggests `--melee`. The
first lines say what the game read of the mod, the mod's name and
[hash](mods.md#the-mods-hash), the plugins loaded, and how the bot fits the mod:

```
Cosmonarchy Example on (4)Exodus 1.0.scx 128 × 128, desert · computer terran vs … · seed 7 · 1.16.1 files
  mod: 1823 of the mod's 7,762 files read; the startup data read again (2,367 files)
  mod: Cosmonarchy BW · ac3f86533e4b5a31 · 4 plugins loaded · FireGraft project Cosmonarchy BW.fgp (7 edits) · the map's own settings
  ✔ made for Cosmonarchy BW
  …
▲ the bot lost at frame 11308 · 80 KB of orders · 12.26 ms a frame game, 0.52 bot · 150.9 s
```

"Made for" means the `.scmbot` file names the mod by the same hash ([a bot made for a
mod](mods.md#a-bot-for-your-mod)). A bot that names no mod "plays vanilla data": it plays,
and reads the mod's types from the game, but its plans are for the game's own units. A bot
made for another mod, or for another version of this one, plays all the same, with a
warning that names both. The game's own computer players are the mod's AI. A mod with
plugins needs a game of 2 GB and the bot's room above it, which the engine makes; a bot
built before bots could run beside a mod's plugins is refused, with a message telling you
to build it again: `scmjs bot update`, then `scmjs bot build` in the bot's folder, since
an older toolchain builds the same bot again. A mod that is only plugins changes none of
the game's startup data, so the game does not read it again and nothing is laid under the
mod on a Remastered copy.

### A ladder for bots

`scmjs bot ladder` plays bots against each other and against the game's own computer,
every pairing on every map, and keeps every game's replay. Name the bots, `computer` for
the game's computer, and the maps:

```sh
scmjs bot ladder out/mybot.scmbot:p ../rival/out/rival.scmbot computer --maps "(2)Jungle Duel.scx" "(4)Crossing.scx" --races tzp
```

A bot written in JavaScript or TypeScript (`mybot.js`, `mybot.ts`) takes a side as a
`.scmbot` does, named after its file: JavaScript bots, BWAPI bots and the computer play in
one ladder.

A race after a colon is the race that side always plays: `mybot.scmbot:p`,
`computer:terran`; a part after the colon that is not a race is an error. A side without
one plays each race of `--races` in turn (`z`, `t`, `p`, and `r` for random, which the
game draws from the seed, run together as `tzp` or as words with commas,
`terran,zerg,protoss`); `computer` alone is then one computer for each of those races. Two
bots play each other twice on each map, once each as the lobby's first player, and a bot
plays each computer once. `--games 3` plays each of those games three times, with the
seeds 1, 2 and 3, or `--seeds 4,9` names the seeds. The same seed, bots and map give the
same game, so a ladder run again after you change your bot shows what the change did.

A line comes as each game ends, then the standing:

![bot ladder: eight games on two generated maps, then the standing and the head-to-head table](images/cli-bot-ladder.webp)

*`scmjs bot ladder` with UAlbertaBot, the BWAPI example bot and the Zerg computer on two
maps made by `map generate`.*

| Column | Means |
| --- | --- |
| Elo | Every side starts at 1500 and moves by up to 32 points a game; a game stopped at the frame limit counts as a draw. Games are counted in the order they were scheduled, so the same ladder gives the same ratings however the games ran |
| Length | The average game |
| ms a frame | The time the bot took to think, on average per frame |
| Longest | The bot's slowest frame; usually the first, where most bots read the map |
| > 55 ms | The frames over the 55 milliseconds the bot tournaments allow |

The time is counted, not enforced. The bot runs in WebAssembly beside a game that is
itself translated code, so it is slower here than in the real game. With three sides or
more, a head-to-head table follows, with each row's wins and losses against each column.

Everything goes in a folder of its own, `ladder-<date>-<time>` where you ran the command,
or the folder `--out` names. A folder an earlier ladder wrote is refused, so that its
replays and `ladder.json` do not mix with the new run's; `--force` removes them first but
keeps the bots' files. A folder holding anything else is refused either way:

- a replay of each game, named by the two sides in lobby order, the map, the races and the
  seed (`mybot-vs-computer-t_jungle-duel_PvT_seed1.rep`), so a loss opens with
  `scmjs replay watch` or `scmjs replay open`;
- `ladder.json`, the whole result as data (`--json` prints the same);
- `bwapi-data/`, what each bot wrote to its `bwapi-data/write` folder, which it reads
  again before its next game, as in the tournaments. Nothing is kept from a game in which
  the bot failed. `--data folder` keeps these files somewhere that outlasts one ladder.

`--mod` plays every game of the ladder on a mod, with its plugins, as
[`bot run`](#a-bot-on-a-mod) does: the lines before the first result name the mod and say,
for each bot, whether it was made for the mod, plays vanilla data or was made for another;
`ladder.json` has the same under each game's `mod`, and each game's replay says which mod
it was played with, as one saved on the play page does, so that `replay info` names the
mod and `replay watch` refuses to play it with the game's own files. Two bots on a map
with its own settings take its first two slots open to a person.

### How ladder games are played

A game between two bots is two copies of the game, one bot in each, kept in step on your
computer. Every frame, both bots' orders go to both copies, so a slow bot slows the game
as it would in a tournament, and the two copies are checked against each other as they go.
A game against the computer is one copy.

A frame of a replay holds only so many orders, so two bots share that room: orders past a
bot's half wait for the next frame, as they would in the real game with its turn full, and
the replay plays back as the game that was played. A map from the original StarCraft
(before Brood War) is played converted to Brood War, so that its replay plays back too.

`--frames` stops a game nobody has won (50,000 by default, about 35 minutes of play).
`--parallel 4` plays four games at once, which suits a computer with the cores and memory:
a game takes about 1.5 GB for each bot in it. With games running side by side, a bot's
files from one game are not always there for the next.

A bot that fails is treated as having left the game, and the other side wins. A bot fails
when it throws, runs out of memory, or takes longer than `--timeout` seconds over one
frame: 60 by default, and at least five minutes for its first frame, where it reads the
map. The command exits with 1 when a game could not be played or a bot failed, so a script
can tell a broken bot from a losing one.

## AI tools

`scmjs mcp` gives an AI tool on your computer, such as Claude Code, Cursor or Claude
Desktop, the commands of this guide as tools. You ask in words, and the model reads,
checks, changes and runs your maps. It serves the map tools unless `--tools` adds the
other sets: `mods`, `replays` and `account` (sharing and what your scmjs.dev account
keeps, once you have signed in), or `--tools all` for every one. To add it to Claude Code,
run this once in the folder your maps are in:

```sh
claude mcp add scmjs -- npx -y @scm-js/cli mcp
```

An app that starts the server in a folder of its own takes `--folder <your maps folder>`
after `mcp`. Claude Desktop installs it from one file, the `scmjs-mcp-….mcpb` for your
computer on the release page, and asks for the maps folder itself. [AI tools](ai-tools.md)
is its guide: setting it up in each app, what to ask, working on the map open in the
editor, and every tool.

## For developers

### Writing a plugin

`scmjs plugin new "Base Check"` writes a plugin to start from in `plugin-base-check/`: its
manifest, a `plugin.ts` that adds a Tools menu item, the Korean catalogue and the test
that keeps it complete, the typings, and the build and CI every scm-js plugin uses. Then:

```sh
cd plugin-base-check
npm install
npm start
```

The folder is named after the plugin's id, which is made from its name: lowercase letters,
digits and dashes. A name with none of those, such as one in Hangul, makes no id, so the
command asks for one: `scmjs plugin new "기지 검사" --id base-check`. `-o, --out <folder>`
writes the plugin into another folder.

`npm start` runs `scmjs plugin dev`. It builds the plugin, serves its folder on your own
computer and opens the editor with it. The first time, the editor asks you to add the
plugin, as for any plugin. After that, each time you save a file the plugin is built again
and the editor reloads it. A build that fails is shown in the terminal and in the editor,
and nothing is reloaded until it is fixed. Ctrl+C stops it.

The editor remembers the plugin by its address, `http://127.0.0.1:5310/`, so it is the
same plugin next time. `--port` serves it on another port, and `--no-open` prints the
editor's address instead of opening it. A change that leaves the plugin unloadable, such
as a `plugin.json` that is not JSON, is shown in red and nothing is reloaded until it is
fixed.

`scmjs plugin check` reads the folder the way the editor loads it and says what would go
wrong: a manifest the editor would refuse, an API version it does not have, a missing
icon, entry or build, a build older than its source, and, for a plugin without a build,
imports of files that are not there or of npm packages. It also notes an `id` the editor
would keep in another form (`Bad Id!` is kept as `bad-id`) and a `version` that is not
three numbers. It exits with 1 when the editor would not load the plugin, so it can stop a
CI step. The [plugin guide](plugins.md) covers the rest, and
[`map run`](#running-a-plugin-over-a-map) runs a plugin over a map from the terminal.

### TrigScript in your text editor

`scmjs lsp` is a language server for [TrigScript](trigscript.md). It speaks the Language
Server Protocol on standard input and output, so VS Code, Neovim, Helix or any editor with
an LSP client can check a script as you type, outside scmJS's TrigScript window. It offers
what that window offers:

- The errors `scmjs map build` would stop on, TypeScript's and TrigScript's own, checked
  against the map's names, as you type and when you save. When there are none, the server
  waits for a longer pause and then asks whether the map can be built with the programs.
  What the build would refuse is marked at its line in the same way.
- Completions: the script's own names, the standard library's, a library's exports,
  keywords, and after `locations.`, `units.`, `switches.` or `players.` what the map has.
- A hover with the signature and doc comment, what a program's variable holds, and which
  of the map's things a name is (`locations.Nest` is location 2: 10 × 10 tiles at 48, 6).
- Go to definition, into the script's other files, a library's module and the standard
  library's (`trigscript/fog`).
- The outline of a file.

A script is the `trigscript/` folder of a map unpacked with
[`scmjs map unpack`](#the-archive-as-a-folder), where its files are kept at their paths in
the archive. The map's locations, switches, unit names and sounds are read from
`staredit/scenario.chk` beside that folder, and read again when the file changes. The
copies of other plugins' libraries that the map keeps are in `trigscript/@libraries/`. The
round trip is:

```sh
scmjs map unpack ridge.scx            # ridge/trigscript/main.ts, ridge/staredit/scenario.chk, …
# edit ridge/trigscript/*.ts in your editor
scmjs map pack ridge                  # back into ridge.scx
scmjs map build ridge.scx --test      # the triggers applied and the programs built, as Save does
```

Any other folder called `trigscript` is a script too, checked against the names every map
has. For a script kept somewhere else, `--map` names the map whose names it uses, as a map
file or an unpacked map's folder. With a map file, a `.ts` file belongs to the nearest
folder above it that has a `main.ts`. Files that are not part of a script get nothing from
the server, so it is safe to run the server for every TypeScript file.

The server needs TypeScript, as `map build` does, either in the maps folder's project or
installed globally. Install the command once rather than running it through `npx`, so the
editor starts it quickly:

```sh
npm install -g @scm-js/cli typescript
```

**VS Code.** TrigScript's repository has a small extension in
[`editors/vscode/`](https://github.com/scm-js/plugin-trigscript/tree/main/editors/vscode)
that starts the server for the files under a `trigscript/` folder. Its README says how to
install it. VS Code's own TypeScript checks the same files without TrigScript's names and
marks `program`, `units` and the rest as unknown, so turn that check off for the maps
folder in `.vscode/settings.json`:

```json
{ "typescript.validate.enable": false }
```

**Neovim** (0.11 or later), in `init.lua`:

```lua
vim.lsp.config("scmjs", {
  cmd = { "scmjs", "lsp" },
  filetypes = { "typescript", "typescriptreact" },
  root_markers = { "archive.json" },
})
vim.lsp.enable("scmjs")
```

On an older Neovim, `vim.lsp.start` does the same from an autocommand:

```lua
vim.api.nvim_create_autocmd("FileType", {
  pattern = { "typescript", "typescriptreact" },
  callback = function(args)
    local root = vim.fs.root(args.buf, "archive.json")
    if root then vim.lsp.start({ name = "scmjs", cmd = { "scmjs", "lsp" }, root_dir = root }) end
  end,
})
```

If `ts_ls` also runs on these files, it reports TrigScript's names as unknown. Leave the
maps folder out of its `root_dir`.

**Helix**, in a `.helix/languages.toml` in the maps folder, so it applies there only:

```toml
[language-server.scmjs]
command = "scmjs"
args = ["lsp"]

[[language]]
name = "typescript"
language-servers = ["scmjs"]
```

Typed at a terminal, `scmjs lsp` says what it is and exits with 2, since it would only
wait for an editor's messages. When the input ends before an editor has sent it anything,
the server says so on standard error, which an editor shows as the server's log.

**Other editors** take the same three things: the command `scmjs lsp` (`--stdio`, which
some editors add, changes nothing), standard input and output, and the TypeScript file
types. Zed starts language servers only from its extensions, and there is no TrigScript
extension for it yet.

What the server says about each check goes to standard error, which an editor shows as the
server's log. It names the script and the map it found, and how long each check took,
about half a second for a script that imports the standard library.

### In scripts and pipes

`--json` prints what a command found as JSON: one object for one file, a list for several.
The text output may change between versions, so scripts should read the JSON.

`-` as a map's path is standard input, and `--out -` is standard output. A map read from
`-` is written to standard output when there is no `--out`. So the commands chain in a
pipe:

```sh
scmjs map new - --size 64x64 --players 2 | scmjs map set - --name "Ridge" | scmjs map check -
cat ridge.scx | scmjs map resize - --size 128x96 --out - > ridge-wide.scx
```

While a map is on standard output, what the command says goes to standard error, and
`--json` is refused, since both would need the pipe. A map from a pipe has no name: it is
called `stdin.scx` or `stdin.chk`, depending on its contents, and is written back in the
same form.

Colour is off when the output is not a terminal, when `NO_COLOR` is set, and with
`--no-color`. The language is chosen by `--lang` or `SCMJS_LANG` ([In
Korean](#in-korean)); `--json` keys are English in every language.

These settings are read from the environment. Each applies to every command that has the
option shown beside it:

| Setting | What it does | Option |
| --- | --- | --- |
| `SCMJS_LANG` | The language, `en` or `ko` ([In Korean](#in-korean)) | `--lang` |
| `SCMJS_STARCRAFT` | Your installation of StarCraft, when it is not in one of the usual places | `--starcraft` |
| `SCMJS_CACHE` | The folder the game engine is kept in, instead of `~/.cache/scmjs` (or the local app data folder on Windows) | |
| `SCMJS_PLAY_URL` | Another play page, or a folder holding the game engine: where the game commands fetch the engine, and the page `map play`, `mod play`, `replay export` and `map test --clips` open | |
| `SCMJS_EDITOR_URL` | Another editor, such as one on your own computer, for `map open`, `replay open` and `plugin dev` | |
| `SCMJS_APP` | The desktop app's path, when it is installed somewhere unusual | |
| `SCMJS_BROWSER` | The browser `replay export` and `map test --clips` draw in | `--browser` |
| `SCMJS_FFMPEG` | The ffmpeg program `replay export` makes an `.mp4` with, when it is not on your `PATH` | |
| `SCMJS_SESSION` | The file your scmjs.dev session is kept in | |
| `SCMJS_SERVER` | Another server than `https://api.scmjs.dev`, such as one of your own | |
| `SCMJS_DEBUG` | Set to `1`: an error says where in the program it came from, and `replay export` says each step | |
| `SCMBOT_IMAGE` | Another Docker image for the bot toolchain of `bot new`, `init`, `build` and `update` | |
| `NO_COLOR`, `FORCE_COLOR` | No colour, or colour even into a pipe | `--no-color` |
| `BROWSER` | `none` opens no browser: the commands that would open one print its address instead | |

For anything the commands do not do, such as a script that edits maps or a check of your
own, use the [`@scm-js/core` library](core.md). It holds the same functions, and the
command is built on it.

### Exit codes

| Code | Means |
| --- | --- |
| 0 | All went well |
| 1 | A map failed its check, two maps or two mods differed, a merge had conflicts it was not told how to settle, nothing matched a search, a build did not go through, a map test or a bot failed, a trigger never fired in `map coverage --strict`, a replay could not be played, or something went wrong |
| 2 | The command could not start its work: an unknown command or option, a missing argument, a value it does not take, a file or folder that is missing or the wrong kind, a file that could not be written, you need to sign in first, or the game could not start |

A mistake in the command line gets a message saying what was wrong and which help lists
the options, such as `(scmjs map info --help lists its options)`. Asking for help —
`scmjs map`, `scmjs help map diff`, `scmjs map diff --help` — prints it on standard output
and exits with 0. A command whose output is cut short by a pipe that stops reading
(`| head`) ends quietly with 0.

### Renamed options

A few options have new names. The old names still work, so a script written for an earlier
version keeps running, but the help no longer lists them.

| Command | Option | Was |
| --- | --- | --- |
| `map coverage`, `map heatmap` | `--any-map` | `--force` |
| `map analyze` | `--out` | `--picture` |
| `replay watch` | `--cells` | `--size` |
| `replay export` | `--resolution` | `--size` |
| `replay export` | `--whole-map` | `--all` |
| `mod build` | `--ignore-errors` | `--force` |
| `plugin new` | `--out` | `--dir` |

## Command reference

Every command, with a link to where this guide describes it. `scmjs <command> --help`
gives its options.

### `scmjs info`

| Command | What it does |
| --- | --- |
| [`scmjs info <files…>`](#what-a-map-holds) | What a map, replay or bot file holds, whichever it is |

### `scmjs map`

| Command | What it does |
| --- | --- |
| [`scmjs map info <maps…>`](#what-a-map-holds) | Size, tileset, players, units, triggers, strings and the check in one line; `--table` for a folder |
| [`scmjs map check <maps…>`](#checking-a-map) | Check Map: errors, then warnings; `--format github`, `junit` or `sarif` for CI; `--baseline` fails only on new findings |
| [`scmjs map dump <map>`](#the-whole-map-as-text) | The whole map as text, for `git diff` and `grep`: units, sprites, doodads, changed settings, triggers, strings, a hash for each section |
| [`scmjs map find <text> <maps…>`](#searching-maps) | Edit ▸ Find across maps: units, locations, strings, triggers by their whole text |
| [`scmjs map preview <map>`](#a-picture-of-a-map) | A picture of the map, in the terminal or as a PNG with `--out` |
| [`scmjs map sounds [list\|export] <map>`](#a-maps-sounds) | The sounds the map carries, listed or written out as WAV and Ogg files |
| [`scmjs map fetch <words…>`](#maps-from-scmscxcom) | Searches scmscx.com, and downloads a map with `--id` or `--first` |
| [`scmjs map open <map>`](#opening-a-map-in-scmjs) | Opens the map in scmJS; `--live` [keeps it linked](#keeping-a-map-linked-to-the-editor), so commands change it in the editor |
| [`scmjs map new <map>`](#a-blank-map) | A new map: flat ground, start locations placed |
| [`scmjs map generate <map>`](#a-melee-map-from-a-seed) | A symmetric melee map from a seed, walked and checked before it is written |
| [`scmjs map set <map>`](#name-description-and-revision) | The name, description, revision or text encoding, and with `--settings` the [players, forces and other settings](#players-forces-and-other-settings); `--dry-run` |
| [`scmjs map settings <map>`](#players-forces-and-other-settings) | The players, the forces, and the unit, upgrade and technology settings and switch names the map changes |
| [`scmjs map resize <map>`](#resizing) | Scenario ▸ Resize: another size, anchored, with what it drops listed; `--dry-run` |
| [`scmjs map units <map>`, `scmjs map locations <map>`](#listing-units-and-locations) | The units with their index, type, player and position, filtered by type, player or area; the locations with their number, name and bounds |
| [`scmjs map terrain <map>`, `scmjs map doodads <map>`](#listing-terrain-and-doodads) | The tileset's terrains with the tiles each covers and the map as a grid of letters; the doodads on the map and the ones the tileset has to place |
| [`scmjs map blends <maps...>`](#listing-blends) | The hand-made terrain of maps or folders of maps, each blend with its id, size and the plain ground it sits on, and a numbered picture with `--out` |
| [`scmjs map edit <map> --edits <file>`](#editing-units-locations-sprites-and-fog) | A JSON list of edits to units, locations, sprites, fog, [terrain and doodads](#painting-terrain-and-placing-doodads), applied together or not at all; `--dry-run` |
| [`scmjs map triggers export\|import\|edit`](#triggers-and-strings-as-text) | The triggers as a text or `.trg` file and back (`-` for standard input, `--allow-empty`, `--dry-run`); `edit` opens them in your editor |
| [`scmjs map strings export\|import\|edit\|prune`](#triggers-and-strings-as-text) | The strings as a text file and back; `prune` removes the unused ones |
| [`scmjs map optimize <map>`](#making-a-map-smaller) | The map made smaller: unused sounds, files and strings out, compressed again; `--strip-editor` drops the editor-only sections too |
| [`scmjs map unpack <map>`, `scmjs map pack <folder>`](#the-archive-as-a-folder) | The map's archive as a folder of files, and back; `pack --out -`, `--dry-run` |
| [`scmjs map unpack <map> --text`](#a-map-as-a-folder-of-text) | The scenario as text files to keep in git; `map pack` builds the map from them |
| [`scmjs map script export\|import\|api`](#a-maps-script-as-files) | The map's TrigScript script as files and back, compiled as it goes in (`--remove`, `-` for `main.ts` on standard input); `api` looks up what a script can call, with `--map` for the map's own names |
| [`scmjs map build <map>`](#building-a-trigscript-map) | Builds the map's TrigScript script into it, as Save does |
| [`scmjs map run <plugin> <map>`](#running-a-plugin-over-a-map) | Runs a plugin, or a script written like one, over the map, with the game's data when a copy is there; `--no-game` |
| [`scmjs map diff <a> <b>`](#comparing-two-maps) | What changed between two maps, or since a git revision with `--rev` (`--rev main...` for what a branch changed); `--picture` shows where |
| [`scmjs map log <map>`](#a-maps-history) | The commits that changed the map, each with what it changed in the map's terms |
| [`scmjs map blame <map>`](#who-last-changed-what) | The commit, author and date that last changed each trigger, location, string, unit group or setting |
| [`scmjs map merge <base> <ours> <theirs>`](#merging-two-versions-of-a-map) | Two versions of a map merged with their common ancestor, as git's merge driver |
| [`scmjs map trace <map>`](#which-triggers-fire) | Runs the triggers in the game: which fired, how often, which never did and why |
| [`scmjs map trace [map] --replay <rep>`](#triggers-in-a-replays-game) | The same for a replay's game: when each trigger fired, and `--order` lists every firing in turn |
| [`scmjs map cost <map>`](#what-the-triggers-cost) | What the triggers cost Remastered each frame, and the costliest; `--replay` as for `map trace` |
| [`scmjs map test <map> [tests…]`](#testing-a-maps-triggers) | Plays the map's test scenarios in the game, with a replay of each that fails and, with `--clips`, a GIF of its end; `--show` says what each game did, `--only` picks scenarios by name, `-` reads scenarios from standard input and `--save` keeps them; `-u` rewrites what a replay's scenario expects |
| [`scmjs map test record <map> <rep>`](#a-test-from-a-replay) | A test scenario from a replay, its expectations taken from the end of the game |
| [`scmjs map coverage <map> [replays…]`](#which-triggers-fired-across-many-games) | Plays many replays on the map: which triggers fired in how many games, and which never did |
| [`scmjs map analyze <map>`](#a-maps-layout) | A melee map's layout in a second: starts, mains, naturals, the walks between starts, their narrowest points, the ground's shares and verdicts; `--out` draws them |
| [`scmjs map rush <map>`](#rush-distances) | The time to walk between the start locations, by the game's own pathing |
| [`scmjs map balance <map> --bots <bots…>`](#is-the-map-fair-to-every-start) | Games played on the map with your bots, a row a start location: win rate, length, first contact, rush distance, resources, and a verdict |
| [`scmjs map heatmap <map> <replays…>`](#where-things-happened-across-many-games) | Where units died, buildings went up or armies walked in many replays, as heat over the map |
| [`scmjs map share <map>`](#a-link-to-a-map) | A link to the map on scmjs.dev; `--edit` to edit it together, `--no-link` to keep it without one |
| [`scmjs map play <map>`](#a-game-with-other-people) | A lobby on the play page with the map, and its invite link |

### `scmjs share`

| Command | What it does |
| --- | --- |
| [`scmjs share <files…>`](#sharing-several-files-at-once) | A link for each map and replay, as `map share` and `replay share` make them; `--copy` puts them on the clipboard, `--no-link` keeps the files without one |

### `scmjs init`

| Command | What it does |
| --- | --- |
| [`scmjs init [folder]`](#setting-up-a-folder-of-maps) | Sets a folder of maps up for git and GitHub: maps as text in `git diff`, merged part by part, checked on every push by the scmjs action |
| [`uses: scm-js/scm-js/action`](#checking-maps-on-github) | The GitHub Action: Check Map on every push, and on a pull request one comment saying what changed in each map, with pictures |

### `scmjs replay`

| Command | What it does |
| --- | --- |
| [`scmjs replay info <replays…>`](#what-a-replay-holds) | Who played, on which map, for how long and at what APM, the mod it was played with; `--builds` what each player ordered, `--mod` names from the mod |
| [`scmjs replay map <replay>`](#the-map-a-replay-was-played-on) | The map the replay was played on, as a map file |
| [`scmjs replay watch <replay>`](#watching-a-replay-in-the-terminal) | Plays the replay in the terminal; `--cells` the picture's size, `--every` a pipe's lines |
| [`scmjs replay export <replay>`](#a-video-or-gif-of-a-replay) | A video or GIF of the replay with the game's own pictures; `--resolution` its size, `--whole-map` the camera |
| [`scmjs replay open <replay>`](#opening-a-replay-in-scmjs) | Opens the replay in scmJS's replay viewer |
| [`scmjs replay share <replay>`](#a-link-to-a-replay) | A link that opens the replay in the editor; `--at` [at a moment](#a-moment-in-a-replay), `--play` to play on from it |
| [`scmjs replay sync [folders…]`](#your-replays-on-your-account) | Your new replays stored on your scmjs.dev account; `--watch` stores each game as it is saved, `--since` and `--all` older ones |

### `scmjs mod`

| Command | What it does |
| --- | --- |
| [`scmjs mod info <mods…>`](mods.md#what-a-mod-is) | What a mod is: files by kind, tables and their layouts, plugins and FireGraft files, the game it is for, its hash |
| [`scmjs mod unpack <mod> <folder>`](mods.md#a-folder-to-edit) | The mod as a folder of text and PNG sheets; what would not come back the same is kept as bytes; `--palette` the tileset the sheets are drawn in, `--force` replaces a mod folder that is there |
| [`scmjs mod pack <folder>`](mods.md#back-into-an-mpq) | The folder back into an MPQ (`-o -` to standard output), or `--folder` loose files in the game's paths |
| [`scmjs mod new <folder>`](mods.md#starting-a-mod) | An empty mod folder: `mod.json` and a README; `--tables` starts it with the game's own tables as text |
| [`scmjs mod check <mods…>`](mods.md#looking-for-mistakes) | Mistakes across the tables: references, pictures, scripts, sounds, buttons, requirements |
| [`scmjs mod diff <a> [b]`](mods.md#a-changelog) | A changelog between two mods (exit 1 when they differ), or what one changes in the game |
| [`scmjs mod build <folder>`](mods.md#check-then-pack) | Check, then pack; stops on an error unless `--ignore-errors` |
| [`scmjs mod play <mod>`](mods.md#playing-it) | Every file of the mod handed to the play page with its hash; `--map` starts a map with it, `--bot` puts a bot on the other side |
| [`scmjs mod test <mod> <map> [tests…]`](mods.md#testing-with-it) | `map test` with the mod laid over the game; `map test`, `trace` and `cost` take `--mod` |
| [`scmjs mod header <mod>`](mods.md#a-bot-for-your-mod) | The mod's units, weapons, upgrades and techs by name for a bot made for it: a C++ header and JSON; `--bot` writes the mod into the bot's `scmbot.json`; `--js` a JavaScript module in place of the header |

### `scmjs plugin` and `scmjs bot`

| Command | What it does |
| --- | --- |
| [`scmjs plugin new [name]`](#writing-a-plugin) | A plugin to start from, in `plugin-<id>` or `--out`; `--id` when the name makes none |
| [`scmjs plugin dev`](#writing-a-plugin) | The editor with your plugin, reloaded each time you save |
| [`scmjs plugin check`](#writing-a-plugin) | What the editor would make of the plugin |
| [`scmjs bot new`, `init`, `build`](#building-a-bot) | A BWAPI bot built into a `.scmbot` file for the play page |
| [`scmjs bot update`](#building-a-bot) | The newest bot toolchain |
| [`scmjs bot run <bot> <map>`](#playing-a-bot) | Plays the bot against the game's computers |
| [`scmjs bot ladder <bots…> --maps <maps…>`](#a-ladder-for-bots) | Bots and computers against each other on every map: Elo, head-to-head, replays; `--force` clears an earlier ladder's folder |

### Your account and setup

| Command | What it does |
| --- | --- |
| [`scmjs login`, `scmjs logout`](#signing-in) | Signs in to scmjs.dev in the browser, or by code with `--device`, and out again |
| [`scmjs account login`, `scmjs account logout`](#signing-in) | The same as `scmjs login` and `scmjs logout` |
| [`scmjs account`, `scmjs account show`](#signing-in) | Who you are signed in as, your storage, the maps you are sharing |
| [`scmjs library [maps\|replays\|shared]`](#your-library) | Your maps, replays and maps shared for editing on scmjs.dev, with every link and its opens |
| [`scmjs library get <what>`](#your-library) | Downloads a map (a revision with `--revision`) or replay from your account, or from anyone's link |
| [`scmjs library rm\|unlink\|rename\|note`](#your-library) | Deletes a map, revision or replay, removes one link, renames a map, sets a revision's note; asks first, `--yes` in scripts |
| [`scmjs doctor`](#checking-your-setup) | What this computer has for each command, and what is missing |
| [`scmjs about`](#updating) | This version, whether there is a newer one, and the links |
| [`scmjs mcp`](ai-tools.md) | The map commands and your scmjs.dev account as an MCP server for AI apps, kept to the folder it starts in or the one `--folder` names (and to files, not links) unless `--allow-outside`; the map tools alone unless `--tools` adds the mod, replay or account sets (`--tools all`); uploads and deletions asked first |
| [`scmjs lsp`](#trigscript-in-your-text-editor) | A TrigScript language server for your text editor: errors, completions, hovers, go to definition |
| [`scmjs completion <shell>`](#shell-completion) | A completion script for bash, zsh or fish |

## In the source

For developers. The command is built from the editor's own code into a single file. Run it
from a clone with `npm run cli -- <command>`, or build it with `npm run build:cli`.

| File | Does |
| --- | --- |
| `cli/src/main.ts` | The commands, their help and options, and running a command over several files |
| `cli/src/map.ts`, `cli/src/replay.ts` | The map and replay reports, and how they are printed |
| `cli/src/exchange.ts` | Triggers and strings out as files and back in, and writing a map back as it was opened |
| `cli/src/files.ts` | What kind of file was named, a map or replay read out of it, and `-` as standard input and output |
| `cli/src/diff.ts` | What changed between two maps, by group, and the section comparison underneath; a map read from a git revision |
| `cli/src/diffpicture.ts` | `map diff --picture`: the second map drawn with the changes marked, side by side, in the terminal or as a PNG |
| `cli/src/history.ts` | A map's versions in git: the commits that changed the file, the blob ids of all of them in one call, the blobs read in batches and each parsed once |
| `cli/src/maplog.ts` | `map log`: each commit compared with its parent's version, the comparison put in a few words |
| `cli/src/blame.ts` | `map blame`: the items of each kind, matched between versions as `map diff` matches them, and git blame's walk from the newest version back |
| `cli/src/merge.ts` | The three-way merge: each part's rule, the ordered list merge for triggers, units matched without ids, the string table numbered again; git's three versions of a stopped file |
| `cli/src/edit.ts` | The header set, the map resized and the unused strings dropped, over the open document |
| `cli/src/objects.ts` | `map units` and `map locations`: the rows, the filters, and a unit type, location or area read from a name, a number or a rectangle |
| `cli/src/mapedit.ts` | `map edit`: the shape of an edit, the list applied in one transaction of the plugin host, what an index means while units come and go, and the lines printed |
| `cli/src/settings.ts` | `map settings`, and the settings `map set --settings` sets: the shape of the lists, each name read, the change made through the plugin host and worded |
| `cli/src/terrain.ts` | `map terrain` and `map doodads`, and what the terrain and doodad edits lay: a terrain or doodad read from a name, the diamonds of a stroke (shape, patches from a seed, symmetry), a doodad placed where it fits |
| `cli/src/optimize.ts` | `map optimize`: what refers to each member, the steps each measured as the file it leaves, the compression chosen |
| `cli/src/report.ts` | Check Map's findings, a map test's failures and the triggers `map coverage` never saw fire, as GitHub annotations, JUnit XML and SARIF |
| `cli/src/baseline.ts` | `map check --baseline`: a finding's identity (a trigger by its text, counts left out), the known findings matched one for one, the file read and written |
| `cli/src/dump.ts` | The map as text: every part in file order, the triggers and strings in their text forms, members hashed, sections as they would be written |
| `cli/src/find.ts` | Edit ▸ Find over a map from the terminal: the kinds, the hits and their lines |
| `cli/src/create.ts` | A new map as File ▸ New makes it: the flat fill with a seeded variation, the start locations, the slots closed, the file written as a new map is saved |
| `cli/src/generate.ts` | A map from a seed: the plan on the isometric lattice, the base complex and its copies, the ground painted a terrain at a time, the ramps tried until one walks, the walks and checks |
| `cli/src/generatecmd.ts` | `map generate`'s options, the tileset read from your copy of the game, the summary and its JSON |
| `cli/src/bases.ts` | Where a base's resources go: the Melee Wizard plugin's layout |
| `src/editor/isom.ts` | The isometric brush, which `map generate` paints with |
| `cli/src/init.ts` | A folder of maps set up for git and GitHub: the lines and files it lacks, the workflow and README made from the maps, the git settings |
| `cli/src/about.ts` | `scmjs about`: this version and whether a newer one is out, how this copy was installed and how to update it, and the links |
| `cli/src/doctor.ts` | The checks: Node, npm's newest, TypeScript, Docker, a browser, ffmpeg, StarCraft, the engine cache, the desktop app, and what each one is for |
| `cli/src/archive.ts` | The archive as a folder and back: member names as file names, the manifest, the members without a name |
| `cli/src/source.ts` | The scenario as a folder of text and back: each section's text form, the check that the folder packs back into the same scenario, the bytes kept beside |
| `cli/src/texteditor.ts` | `triggers edit` and `strings edit`: the editor chosen and started, the file kept when the text does not read |
| `cli/src/sounds.ts` | The map's sounds: the WAV table joined with the archive's members, their lengths, the files written |
| `cli/src/qr.ts` | The QR encoder for `--qr` and its drawing in the terminal |
| `cli/src/run.ts`, `src/plugins/headless.ts` | A plugin run over a map: the editor's plugin host with a store, a document and no page, its status, toasts and log reported instead of shown; the same host with no plugin, for `map edit`; the host given your copy of the game |
| `cli/src/build.ts` | The TrigScript build: finding TypeScript, compiling against the map's names, applying the block, laying the programs in and packing the file |
| `cli/src/completion.ts` | The bash, zsh and fish scripts, generated from the command tree |
| `cli/src/mcp.ts` | The MCP server: each tool a command's functions, its text and JSON as the result |
| `cli/src/lsp.ts` | The language server: which files are a script and which map names them, the protocol round TrigScript's language service (`plugins/trigscript/language.ts`) |
| `cli/src/replaymap.ts` | The replay's scenario written out as a map file |
| `cli/src/scmscx.ts`, `cli/src/fetch.ts` | scmscx.com's routes in one place, with the timeout and the errors; the search table, the file name made safe, the download opened before it is written |
| `cli/src/link.ts` | A map linked to the editor: the page between the command and the editor, how other commands find the link, and the reads and writes that go through it |
| `src/services/editorLink.ts` | The editor's end of a link: the map handed over, a changed one taken back as an undo step, the selection and the view |
| `cli/src/open.ts` | Finding the desktop app, handing a file to the editor in a browser, and a lobby asked of the play page the same way |
| `cli/src/account.ts` | The scmjs.dev sign-in through a page on the loopback address or by code, the session file, and the account |
| `cli/src/share.ts` | A map saved to the account and linked, or opened for editing together, with its facts and picture |
| `cli/src/replayshare.ts` | A replay stored on the account and linked, with the map's picture for the card |
| `cli/src/library.ts`, `cli/src/librarycmd.ts` | `scmjs library`: the account's maps, replays and shared maps with their links, one of them found by link, id or name, and what a removal takes with it; the commands and their questions |
| `cli/src/weblink.ts` | A scmjs.dev link read as a file: its forms, the server it belongs to, the public download and the file's name |
| `cli/src/replaysync.ts` | `replay sync`: StarCraft's replay folders found, the first sync's start, what the account has by hash, `LastReplay.rep` named after its game, the state file, the folders looked at again while watching |
| `cli/src/bot.ts` | Running the bot toolchain's image in the bot's folder |
| `cli/src/engine.ts` | The game engine the playing commands share: the play page's current build fetched into the cache with its runners, the copy of the game found, a runner started |
| `cli/src/replaymod.ts` | A replay's mod: the mod named with `--mod` checked against the one the replay names, the names and costs from the mod's tables, and the refusal to play a mod's replay with the game's own files |
| `cli/src/botrun.ts` | A bot's game with no page: scm-sim's bot runner run and its lines worded |
| `cli/src/runnerwords.ts` | A game runner's errors worded for a person, the game's insides left out unless `SCMJS_DEBUG` is set |
| `cli/src/ladder.ts` | The ladder: the sides read off the command line, the schedule and the replays' names, scm-sim's match runner run for each game, Elo, the standing and the head-to-head |
| `cli/src/watch.ts` | A replay in the terminal: the braille minimap, its colours and the lines around it, the replay's chat and APM, and the runner paced a picture at a time |
| `cli/src/export.ts` | A replay's clip: the options settled, the play page and the game's files served on the loopback address, the page asked to record, the MP4 made with ffmpeg |
| `cli/src/browser.ts` | Finding Chrome, Chromium or Edge, starting it without a window, and the DevTools protocol on its pipe |
| `cli/src/camera.ts` | The camera that follows a player: aims from the game's units (the army, the biggest fight), or the player's clicks, made into a smoothed track |
| `cli/src/gif.ts` | The GIF writer: a palette a picture by median cut, unchanged pixels left transparent, LZW |
| `cli/src/trace.ts` | A map's triggers run in the game: scm-sim's map runner run, its trace and cost worded against the map's own triggers; a replay's game, the map given compared with the replay's, the firings in order |
| `cli/src/clips.ts` | `map test --clips`: the stretch of each failed scenario's game, its clip's name, the clips made through `replay export`'s machinery, and the one line when they cannot be |
| `action/` | The GitHub Action: a composite action of shell scripts around the command, its page, and the workflow that tests it (`.github/workflows/action-test.yml`) |
| `cli/src/maptest.ts` | A map's tests: the tests file read and resolved against the map's names, the setup and timed steps made triggers of a copy, the map runner run in its test mode for each scenario, the end judged and the failed scenarios' replays kept; scenarios that play a replay, recorded from one and rewritten with `-u` |
| `cli/src/coverage.ts` | `map coverage`: the replays matched to the map, played a few at once by the map runner's replay mode, each game's trace folded per trigger (to the parting, from the firings in order), the tests' scenarios as games, the totals and the report |
| `cli/src/heatmap.ts`, `cli/src/heat.ts` | A heatmap from replays: the replays matched to the map, played a few at once by the replay runner's event mode and kept in the cache, the events chosen, counted per tile, spread and drawn as a heat ramp |
| `cli/src/balance.ts` | `map balance`: the games played on the match runner, each replay's events read for the starts dealt and the first contact, the main's resources, the rows and the verdict |
| `cli/src/rush.ts` | The walks between the start locations: the unit found by name, the map runner run in its rush mode, the table of the starts |
| `cli/src/analyze.ts`, `cli/src/walk.ts` | `map analyze`: the ground as minitiles with buildings and resources on it, the walks and their narrowest points, the bases grouped, the naturals, the verdicts and the picture |
| `src/formats/dat/speed.ts` | A unit's walking speed from the game's tables: flingy.dat's top speed, or its walking animation's moves |
| `cli/src/preview.ts`, `cli/src/png.ts` | A map's picture: the terrain from the tileset, reduced to the scale asked, the units, resources and start locations over it, and the PNG written by hand |
| `cli/src/paint.ts` | The picture in a terminal: colour half blocks, the 256-colour fallback, ASCII shades, kitty's and iTerm2's picture protocols |
| `cli/src/gamefiles.ts` | Files out of your copy of the game: a Remastered installation's storage, a 1.16.1 copy's archives in the game's order |
| `cli/src/weigh.ts` | The weigher `map cost` hands the game: TrigScript's model of what Remastered charges, built beside the command |
| `cli/src/runtime.ts`, `cli/src/sea.ts` | The npm package and the single program told apart: how each updates, the package manager read off the program's folder, a runner started by the program as Node would run it, the weigher written out of it |
| `scripts/build-cli-binary.mjs`, `scripts/check-cli-binary.mjs` | The single programs: the bundle again as CommonJS, injected into Node's own executable for each system and packed for the release; the commands run against one with no Node on PATH |
| `packaging/` | The Scoop, winget and Homebrew recipes, filled for a release by `scripts/release-recipes.mjs` |
| `cli/src/mod/` | `scmjs mod`: a mod opened from a folder, MPQ, exe or zip; the folder unpacked and packed, info, check, diff, new, the play page's hand-over, the engine's overlay |
| `src/formats/mod/` | The mod folder's form and its check-by-packing, the lints, the changelog, the exe and zip readers ([mods.md](mods.md)) |
| `cli/src/plugin.ts` | A new plugin's files, the plugin check, and the server `plugin dev` runs |
| `src/plugins/devLink.ts` | The editor's half of `plugin dev`: only a plugin served on this computer is taken |
| `cli/src/values.ts` | An option's value read one way by every command: a whole number, a length of game in frames or as a time, a race |
| `cli/src/lifecycle.ts` | What a command starts, ended with it however it ends: the game's runners, the browser, temporary folders, the terminal's cursor |
| `cli/src/ui.ts` | Colour, marks, aligned rows, and StarCraft's text colours in a terminal |
| `cli/src/banner.ts` | The globe and the command list that `scmjs` on its own prints |
| `cli/src/i18n.ts`, `cli/src/ko.json` | The language chosen, and the command's words in Korean; the editor's translator underneath |
| `cli/src/commanderText.ts` | The help's titles, an option's default and the argument errors in the chosen language |
| `core/src/index.ts` | The library's surface; the command imports from the editor only what it exports ([core.md](core.md)) |
| `src/hooks/` (the opener hand-over) | The editor's half of the hand-over: only a page on the loopback address that opened it is listened to |
| [@scm-js/replay](https://github.com/scm-js/replay) | The replay reader, shared with the replay viewer plugin |
| `scripts/build-cli.mjs` | Builds `cli/dist/scmjs.mjs` |
| `scripts/cli-screenshots.mjs` | This guide's pictures: the commands run on the test maps and on maps `map generate` makes, their output drawn as a terminal |
