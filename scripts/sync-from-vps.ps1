<#
.SYNOPSIS
  One-way sync: VPS production (database + CMS media)  ->  local Windows copy.

.DESCRIPTION
  Direction is ALWAYS VPS -> local. Nothing is ever written to the production
  database, production .env or PM2. On the VPS this script only reads data and
  writes a new backup folder under /root/vsm-backups/<timestamp>.

  Steps
    1. Preflight (SSH key login, local MariaDB, target database name guard)
    2. VPS: mysqldump (--single-transaction) + media tar.gz + row counts + SHA256
    3. Download to D:\VSM-Live-Backup\<timestamp> and verify SHA256 + archives
    4. Back up the current local vsmedu_live_copy (verified, non-empty)
    5. Restore into a staging database, compare row counts with production
    6. After you type RESTORE: swap staging tables into vsmedu_live_copy
    7. Media: extract to staging, copy NEW files only. Changed files are reported;
       with -ReplaceChangedMedia they are backed up first, then replaced.
       Local files are never deleted.

  Never touches the `vsmedu` database. Never edits any .env file.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\sync-from-vps.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\sync-from-vps.ps1 -SkipDatabase
  powershell -ExecutionPolicy Bypass -File .\scripts\sync-from-vps.ps1 -ReplaceChangedMedia
#>
[CmdletBinding()]
param(
  [string]$VpsHost      = '66.116.249.104',
  [string]$VpsUser      = 'root',
  [string]$SshKey       = "$HOME\.ssh\vsm-vps-readonly-audit",
  [string]$VpsProject   = '/var/www/vsm',
  [string]$LocalProject = 'D:\innovins\react\vsm',
  [string]$BackupRoot   = 'D:\VSM-Live-Backup',
  [string]$MysqlBin     = 'D:\xampp\mysql\bin',
  [string]$TargetDb     = 'vsmedu_live_copy',
  [switch]$SkipDatabase,
  [switch]$SkipMedia,
  [switch]$ReplaceChangedMedia,
  [string]$ConfirmRestore = ''   # pass 'RESTORE' to skip the interactive prompt
)

$ErrorActionPreference = 'Stop'
$ssh   = 'C:\Windows\System32\OpenSSH\ssh.exe'
$scp   = 'C:\Windows\System32\OpenSSH\scp.exe'
$tar   = 'C:\Windows\System32\tar.exe'
$mysql = Join-Path $MysqlBin 'mysql.exe'
$mysqldump = Join-Path $MysqlBin 'mysqldump.exe'
$StagingDb = "${TargetDb}_staging"
$MediaDirs = @('uploads', 'apps/web/public/images', 'apps/web/public/documents')
$sshArgs = @('-i', $SshKey, '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15')
$target = "$VpsUser@$VpsHost"

function Step($m) { Write-Host "`n=== $m ===" -ForegroundColor Cyan }
function Ok($m)   { Write-Host "  OK  $m" -ForegroundColor Green }
function Fail($m) { Write-Host "  FAIL $m" -ForegroundColor Red; exit 1 }
function Sql([string]$q, [string]$db = '') {
  $ErrorActionPreference = 'Continue'   # native stderr must not throw in PS 5.1; exit code is checked
  $a =@('-h127.0.0.1', '-P3306', '-uroot', '-N', '-B', '-e', $q); if ($db) { $a += $db }
  $out = & $mysql @a; if ($LASTEXITCODE -ne 0) { Fail "SQL failed: $q" }; return $out
}
function Invoke-Remote([string]$script) {
  $ErrorActionPreference = 'Continue'
  # Send as base64 argument: PS 5.1 stdin piping adds a BOM and CRLF that break bash.
  $b64 = [Convert]::ToBase64String([Text.UTF8Encoding]::new($false).GetBytes(($script -replace "`r`n", "`n")))
  $out = & $ssh @sshArgs $target "echo $b64 | base64 -d | bash" 2>&1 |
    ForEach-Object { "$_" } | Where-Object { $_ -notmatch 'post-quantum|store now|openssh.com/pq' }
  if ($LASTEXITCODE -ne 0) { $out | ForEach-Object { Write-Host "  $_" }; Fail "remote script exit $LASTEXITCODE" }
  return $out
}
function Get-Gunzip([string]$src, [string]$dst) {
  $in = [IO.File]::OpenRead($src); $out = [IO.File]::Create($dst)
  try { $gz = New-Object IO.Compression.GZipStream($in, [IO.Compression.CompressionMode]::Decompress); $gz.CopyTo($out) }
  finally { if ($gz) { $gz.Dispose() }; $out.Dispose(); $in.Dispose() }
}

# ---------- 1. Preflight ----------
Step 'Preflight'
if ($TargetDb -in @('vsmedu', 'vsmedu_production', 'mysql', 'information_schema')) { Fail "refusing target database '$TargetDb'" }
foreach ($p in @($ssh, $scp, $tar, $mysql, $mysqldump, $SshKey, $LocalProject)) { if (-not (Test-Path $p)) { Fail "missing: $p" } }
$who = Invoke-Remote 'whoami'; Ok "SSH login as $who"
$ver = Sql 'SELECT VERSION()'; Ok "local MariaDB $ver"
$TS = Get-Date -Format 'yyyyMMdd-HHmmss'
$Local = Join-Path $BackupRoot $TS
New-Item -ItemType Directory -Force $Local | Out-Null
Ok "local backup folder $Local"

# ---------- 2. VPS backup (read-only for production data) ----------
Step 'Create backup on VPS'
$dirsQuoted = ($MediaDirs | ForEach-Object { "'$_'" }) -join ' '
$remote = @'
set -o pipefail
cd __PROJECT__ || exit 2
OUT=/root/vsm-backups/__TS__; mkdir -p "$OUT"; chmod 700 /root/vsm-backups "$OUT"
eval "$(python3 - <<'PY'
import urllib.parse,shlex
u=[l for l in open('.env') if l.startswith('DATABASE_URL=')][0].split('=',1)[1].strip().strip('"')
p=urllib.parse.urlparse(u)
print(f"export DBU={shlex.quote(urllib.parse.unquote(p.username))} MYSQL_PWD={shlex.quote(urllib.parse.unquote(p.password))} DBH={p.hostname} DBP={p.port or 3306} DBN={p.path[1:]}")
PY
)"
if [ "__SKIPDB__" != "1" ]; then
  nice -n 10 mysqldump -h"$DBH" -P"$DBP" -u"$DBU" --single-transaction --quick --routines --triggers --events --hex-blob --default-character-set=utf8mb4 --no-tablespaces "$DBN" 2>"$OUT/dump.err" | gzip -6 > "$OUT/db.sql.gz" || { cat "$OUT/dump.err"; exit 3; }
  [ -s "$OUT/dump.err" ] && { cat "$OUT/dump.err"; exit 3; }
  gzip -t "$OUT/db.sql.gz" || exit 4
  zcat "$OUT/db.sql.gz" | tail -1 | grep -q 'Dump completed' || exit 4
  for t in $(mysql -h"$DBH" -P"$DBP" -u"$DBU" -N -e "SELECT table_name FROM information_schema.tables WHERE table_schema='$DBN' AND table_type='BASE TABLE' ORDER BY table_name"); do
    printf '%s\t%s\n' "$t" "$(mysql -h"$DBH" -P"$DBP" -u"$DBU" -N -e "SELECT COUNT(*) FROM \`$DBN\`.\`$t\`")"
  done > "$OUT/rowcounts.tsv"
fi
unset MYSQL_PWD
if [ "__SKIPMEDIA__" != "1" ]; then
  DIRS=""; for d in __DIRS__; do [ -d "$d" ] && DIRS="$DIRS $d"; done
  nice -n 10 tar -czf "$OUT/media.tar.gz" --exclude='*.tmp' --exclude='.DS_Store' $DIRS || exit 5
  find $DIRS -type f | sort > "$OUT/media-filelist.txt"
  [ "$(tar -tzvf "$OUT/media.tar.gz" | grep -c '^-')" = "$(wc -l < "$OUT/media-filelist.txt")" ] || exit 6
fi
cd "$OUT" && sha256sum $(ls db.sql.gz media.tar.gz 2>/dev/null) > SHA256SUMS
echo "OUT=$OUT"; ls -l "$OUT"
'@
$remote = $remote.Replace('__PROJECT__', $VpsProject).Replace('__TS__', $TS).Replace('__DIRS__', $dirsQuoted).
  Replace('__SKIPDB__', [string][int][bool]$SkipDatabase).Replace('__SKIPMEDIA__', [string][int][bool]$SkipMedia)
$r = Invoke-Remote $remote; $r | ForEach-Object { Write-Host "  $_" }
$RemoteOut = ($r | Where-Object { $_ -like 'OUT=*' } | Select-Object -First 1) -replace '^OUT=', ''
if (-not $RemoteOut) { Fail 'VPS backup folder not reported' }
Ok "VPS backup $RemoteOut (verified on VPS)"

# ---------- 3. Download + verify ----------
Step 'Download and verify'
$files = @('SHA256SUMS')
if (-not $SkipDatabase) { $files += @('db.sql.gz', 'rowcounts.tsv') }
if (-not $SkipMedia)    { $files += @('media.tar.gz', 'media-filelist.txt') }
$ErrorActionPreference = 'Continue'
foreach ($f in $files) {
  for ($try = 1; $try -le 3; $try++) {
    & $scp @sshArgs -q "${target}:$RemoteOut/$f" (Join-Path $Local $f) 2>$null
    if ($LASTEXITCODE -eq 0) { break }; Write-Host "  retry $f ($try)"
  }
  if ($LASTEXITCODE -ne 0) { Fail "download $f" }
}
$ErrorActionPreference = 'Stop'
foreach ($line in Get-Content (Join-Path $Local 'SHA256SUMS')) {
  $hash, $name = $line -split '\s+', 2; $name = $name.TrimStart('*')
  $h = (Get-FileHash (Join-Path $Local $name) -Algorithm SHA256).Hash.ToLower()
  if ($h -ne $hash) { Fail "checksum $name (re-run the script; the VPS copy is untouched)" }
  Ok "sha256 $name"
}

# ---------- 4-6. Database ----------
if (-not $SkipDatabase) {
  $ErrorActionPreference = 'Continue'   # mysqldump/mysql/cmd exit codes are checked explicitly
  $sqlFile = Join-Path $Local 'db.sql'
  Get-Gunzip (Join-Path $Local 'db.sql.gz') $sqlFile
  if ((Select-String -Path $sqlFile -Pattern '^(USE |CREATE DATABASE|DROP DATABASE)' -Quiet)) { Fail 'dump contains USE/CREATE/DROP DATABASE - refusing' }
  Ok "dump decompressed ($([math]::Round((Get-Item $sqlFile).Length/1KB)) KB)"

  Step "Back up current local $TargetDb"
  $exists = Sql "SHOW DATABASES LIKE '$TargetDb'"
  if ($exists) {
    $pre = Join-Path $BackupRoot 'local-before-restore'; New-Item -ItemType Directory -Force $pre | Out-Null
    $preFile = Join-Path $pre "$TargetDb-$TS.sql"
    & $mysqldump '--host=127.0.0.1' '--port=3306' '--user=root' --single-transaction --routines --triggers --events --hex-blob --default-character-set=utf8mb4 "--result-file=$preFile" $TargetDb
    if ($LASTEXITCODE -ne 0) { Fail "backup of $TargetDb" }
    $tail = Get-Content $preFile -Tail 1
    if ((Get-Item $preFile).Length -lt 1KB -or $tail -notmatch 'Dump completed') { Fail "backup of $TargetDb looks incomplete" }
    Ok "backup $preFile ($([math]::Round((Get-Item $preFile).Length/1KB)) KB)"
  } else { Ok "$TargetDb does not exist yet - nothing to back up" }

  Step "Restore into staging database $StagingDb"
  if (Sql "SHOW DATABASES LIKE '$StagingDb'") {
    if ((Sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$StagingDb'") -ne '0') { Fail "$StagingDb exists and is not empty - inspect it, then drop it manually" }
  } else { Sql "CREATE DATABASE ``$StagingDb`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" | Out-Null }
  $LASTEXITCODE = 1
  & $mysql '--host=127.0.0.1' '--port=3306' '--user=root' '--default-character-set=utf8mb4' $StagingDb '-e' "source $($sqlFile -replace '\\','/')"
  if ($LASTEXITCODE -ne 0) { Fail "import into $StagingDb (vsmedu_live_copy untouched)" }
  $bad = 0
  foreach ($line in Get-Content (Join-Path $Local 'rowcounts.tsv')) {
    $t, $n = $line -split "`t"; $l = Sql "SELECT COUNT(*) FROM ``$StagingDb``.``$t``"
    if ($l -ne $n) { $bad++; Write-Host "  MISMATCH $t prod=$n local=$l" -ForegroundColor Red }
  }
  if ($bad) { Fail "$bad table(s) differ - $TargetDb untouched, staging left for inspection" }
  Ok "row counts match production for all $((Get-Content (Join-Path $Local 'rowcounts.tsv')).Count) tables"

  Step "Replace $TargetDb with the verified staging copy"
  Write-Host "  This drops the current $TargetDb (backed up above) and moves the staging tables into it."
  $answer = if ($ConfirmRestore) { $ConfirmRestore } else { Read-Host "  Type RESTORE to continue" }
  if ($answer -cne 'RESTORE') { Fail "cancelled - $TargetDb untouched, staging kept in $StagingDb" }
  Sql "DROP DATABASE IF EXISTS ``$TargetDb``; CREATE DATABASE ``$TargetDb`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" | Out-Null
  $tables = Sql "SELECT table_name FROM information_schema.tables WHERE table_schema='$StagingDb'"
  $renames = ($tables | ForEach-Object { "``$StagingDb``.``$_`` TO ``$TargetDb``.``$_``" }) -join ', '
  Sql "SET FOREIGN_KEY_CHECKS=0; RENAME TABLE $renames; SET FOREIGN_KEY_CHECKS=1" | Out-Null
  Sql "DROP DATABASE ``$StagingDb``" | Out-Null
  Ok "$TargetDb now has $(Sql "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$TargetDb'") tables"
  Remove-Item $sqlFile
  $ErrorActionPreference = 'Stop'
}

# ---------- 7. Media ----------
if (-not $SkipMedia) {
  Step 'Media: extract to staging and compare'
  $X = Join-Path $Local 'extracted'; New-Item -ItemType Directory -Force $X | Out-Null
  & $tar -xzf (Join-Path $Local 'media.tar.gz') -C $X; if ($LASTEXITCODE -ne 0) { Fail 'extract media' }
  $new = 0; $same = 0; $changed = @()
  $conflictDir = Join-Path $BackupRoot "local-before-restore\media-replaced-$TS"
  foreach ($f in Get-ChildItem $X -Recurse -File) {
    $rel = $f.FullName.Substring($X.Length + 1); $dst = Join-Path $LocalProject $rel
    if (-not (Test-Path $dst)) {
      New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
      Copy-Item $f.FullName $dst; $new++
    } elseif ((Get-FileHash $f.FullName).Hash -eq (Get-FileHash $dst).Hash) { $same++ }
    else {
      $changed += $rel
      if ($ReplaceChangedMedia) {
        $bk = Join-Path $conflictDir $rel; New-Item -ItemType Directory -Force (Split-Path $bk) | Out-Null
        Copy-Item $dst $bk; Copy-Item $f.FullName $dst -Force
      }
    }
  }
  $changed | Set-Content (Join-Path $Local 'changed-media.txt')
  Ok "new copied: $new   identical: $same   changed: $($changed.Count)"
  if ($changed.Count -and -not $ReplaceChangedMedia) { Write-Host "  Changed files NOT replaced - list in $Local\changed-media.txt (re-run with -ReplaceChangedMedia to back up + replace)" -ForegroundColor Yellow }
  if ($changed.Count -and $ReplaceChangedMedia) { Ok "replaced $($changed.Count); originals saved in $conflictDir" }
}

Step 'Done'
Write-Host "  Backup: $Local"
Write-Host "  VPS copy kept at $RemoteOut (delete old ones manually when no longer needed)"
Write-Host "  Restart the local API / web / admin dev servers to pick up the new data."
