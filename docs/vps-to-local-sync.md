# VPS → Local data sync (VSM)

One-way copy of production data to the developer's Windows machine. **Never local → production.**

## Architecture

| Where | Role | Database | Media |
|---|---|---|---|
| VPS `66.116.249.104` `/var/www/vsm` | **Master** – admins edit CMS here | `vsmedu_production` (MariaDB 10.5) | `uploads/`, `apps/web/public/images`, `apps/web/public/documents` |
| Local `D:\innovins\react\vsm` | Development, independent | `vsmedu_live_copy` (copy of production) · `vsmedu` (original local DB, untouched) | same folders, merged (local files never deleted) |
| `D:\VSM-Live-Backup` | Backups, **outside Git** | `<timestamp>\db.sql.gz`, `local-before-restore\*.sql(.gz)` | `<timestamp>\media.tar.gz` |
| GitHub | Source code only | – | – |

- Local `.env` points at `vsmedu_live_copy` with the **local** root user. Production credentials are never copied locally;
  on the VPS `mysqldump` reads them from `/var/www/vsm/.env` without printing them.
- Local CMS edits only change `vsmedu_live_copy` and local files. The next sync replaces `vsmedu_live_copy` (after backing it up).
- SSH access uses the key `%USERPROFILE%\.ssh\vsm-vps-readonly-audit` (no passwords in scripts).

## Routine sync (run from PowerShell)

```powershell
cd D:\innovins\react\vsm
powershell -ExecutionPolicy Bypass -File .\scripts\sync-from-vps.ps1
```

What it does, stopping at the first failed check:

1. Preflight: SSH key login, local MariaDB, refuses target `vsmedu` / `vsmedu_production`.
2. VPS: `mysqldump --single-transaction --routines --triggers --events` → `db.sql.gz`; `tar` of the media folders → `media.tar.gz`;
   row counts + SHA256. Verified on the VPS (`gzip -t`, "Dump completed", tar file count). Written to `/root/vsm-backups/<timestamp>`.
3. Download to `D:\VSM-Live-Backup\<timestamp>` (3 retries per file), verify SHA256.
4. Back up current `vsmedu_live_copy` → `D:\VSM-Live-Backup\local-before-restore\vsmedu_live_copy-<timestamp>.sql` (checks "Dump completed").
5. Import into `vsmedu_live_copy_staging`; compare row counts of every table with production.
6. Prompt **`Type RESTORE`** → drop `vsmedu_live_copy`, move the verified staging tables into it.
7. Media: extract into `<timestamp>\extracted`, copy only **new** files. Changed files are listed in `changed-media.txt` and left alone
   unless you run with `-ReplaceChangedMedia` (originals saved to `local-before-restore\media-replaced-<timestamp>` first).
   Local files are never deleted.

Then restart the local API / website / admin dev servers.

Options: `-SkipDatabase`, `-SkipMedia`, `-ReplaceChangedMedia`, `-ConfirmRestore RESTORE` (non-interactive).

Not automatic. Do not schedule it without an explicit decision.

## Manual commands (same steps by hand)

**VPS (Linux)** – read-only for production data:
```bash
cd /var/www/vsm
TS=$(date +%Y%m%d-%H%M%S); OUT=/root/vsm-backups/$TS; mkdir -p "$OUT"; chmod 700 "$OUT"
# load DB creds from .env into env vars without printing them
eval "$(python3 - <<'PY'
import urllib.parse,shlex
u=[l for l in open('.env') if l.startswith('DATABASE_URL=')][0].split('=',1)[1].strip().strip('"')
p=urllib.parse.urlparse(u)
print(f"export DBU={shlex.quote(urllib.parse.unquote(p.username))} MYSQL_PWD={shlex.quote(urllib.parse.unquote(p.password))} DBH={p.hostname} DBP={p.port or 3306} DBN={p.path[1:]}")
PY
)"
set -o pipefail
mysqldump -h"$DBH" -P"$DBP" -u"$DBU" --single-transaction --quick --routines --triggers --events --hex-blob \
  --default-character-set=utf8mb4 --no-tablespaces "$DBN" | gzip -6 > "$OUT/db.sql.gz"; echo "exit=$?"
unset MYSQL_PWD
tar -czf "$OUT/media.tar.gz" uploads apps/web/public/images apps/web/public/documents
gzip -t "$OUT/db.sql.gz" && zcat "$OUT/db.sql.gz" | tail -1        # expect "-- Dump completed"
tar -tzf "$OUT/media.tar.gz" | grep -vc '/$'                         # file count
cd "$OUT" && sha256sum db.sql.gz media.tar.gz > SHA256SUMS
```

**Windows (PowerShell)**:
```powershell
$TS = '<timestamp>'; $D = "D:\VSM-Live-Backup\$TS"; New-Item -ItemType Directory -Force $D
$k = "$HOME\.ssh\vsm-vps-readonly-audit"
foreach ($f in 'db.sql.gz','media.tar.gz','SHA256SUMS') { scp -i $k "root@66.116.249.104:/root/vsm-backups/$TS/$f" $D }
Get-FileHash "$D\db.sql.gz","$D\media.tar.gz" -Algorithm SHA256   # compare with SHA256SUMS
```

## Verification

```powershell
# Prisma sees the copy (read-only)
npx prisma migrate status
# table + row counts
& D:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --user=root -e "SELECT table_name, table_rows FROM information_schema.tables WHERE table_schema='vsmedu_live_copy'"
```

## Rollback

| To undo | Do this |
|---|---|
| Local app should use the original DB | In `.env` change `vsmedu_live_copy` back to `vsmedu` (or copy `D:\VSM-Live-Backup\local-before-restore\env-backup-20261210-194406.env` over `.env`). Restart dev servers. |
| A sync replaced `vsmedu_live_copy` with bad data | `& D:\xampp\mysql\bin\mysql.exe --host=127.0.0.1 --user=root vsmedu_live_copy -e "source D:/VSM-Live-Backup/local-before-restore/vsmedu_live_copy-<timestamp>.sql"` |
| Original `vsmedu` damaged (it is never touched by the sync) | Restore `local-before-restore\vsmedu-20261210-194406.sql.gz` into `vsmedu` after confirming. |
| A replaced media file (`-ReplaceChangedMedia`) | Copy it back from `local-before-restore\media-replaced-<timestamp>\`. |
| New media files from production | Listed in `<timestamp>\new-files.txt` / compare with `extracted\`; delete only if you really want to. |

Nothing in this process changes the production database, production `.env`, or PM2.

## Housekeeping

- VPS backups accumulate in `/root/vsm-backups/` (~130 MB each with media). Delete old ones by hand.
- Local backups accumulate in `D:\VSM-Live-Backup\`. The `extracted\` folders can be deleted after a successful sync.
- The copy contains personal data (applications, enquiries, admin users). Keep it on this machine; never commit or share it.
