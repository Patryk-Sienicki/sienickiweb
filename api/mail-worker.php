<?php

declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/mail-lib.php';

$lock = fopen(sys_get_temp_dir() . '/sienicki-mail-worker.lock', 'c');
if (!flock($lock, LOCK_EX | LOCK_NB)) exit(0);
setting_set('worker_seen', now());

try { require_once __DIR__ . '/lib/crm/cron.php'; setting_set('crm_tick', crm_cron_run(15)); } catch (Throwable $e) { setting_set('crm_tick', 'błąd: ' . $e->getMessage()); }
try { require_once __DIR__ . '/seq-lib.php'; seq_tick(15); } catch (Throwable $e) { setting_set('seq_tick', ['at' => now(), 'info' => 'błąd: ' . $e->getMessage()]); }

q("UPDATE campaigns SET status='sending' WHERE status='scheduled' AND scheduled_at<=?", [date('c')]);

$limit = (int)prefs()['hourly_limit'];
$perMinute = max(1, (int)ceil($limit / 60));
$budget = min($perMinute, hourly_left());
if ($budget <= 0) exit(0);

$camps = q("SELECT * FROM campaigns WHERE status='sending' ORDER BY id")->fetchAll();
foreach ($camps as $camp) {
    if ($budget <= 0) break;
    if (!$camp['started_at']) q('UPDATE campaigns SET started_at=? WHERE id=?', [now(), $camp['id']]);
    $batch = q("SELECT * FROM recipients WHERE campaign_id=? AND status='queued' ORDER BY id LIMIT CAST(? AS INTEGER)", [$camp['id'], $budget])->fetchAll();
    foreach ($batch as $r) {

        $st = q('SELECT status FROM contacts WHERE email=?', [$r['email']])->fetchColumn();
        if ($st && $st !== 'active') { q("UPDATE recipients SET status='skipped', error=? WHERE id=?", ['kontakt ' . $st, $r['id']]); continue; }
        try {
            send_campaign_mail($camp, $r);
            q("UPDATE recipients SET status='sent', sent_at=?, error=NULL WHERE id=?", [now(), $r['id']]);
            if ($r['contact_id']) q('UPDATE contacts SET last_sent=? WHERE id=?', [now(), $r['contact_id']]);
        } catch (Throwable $e) {
            $msg = mb_substr(preg_replace('/\s+/', ' ', $e->getMessage()), 0, 300);
            q("UPDATE recipients SET status='failed', error=? WHERE id=?", [$msg, $r['id']]);
            if (preg_match('/quota|limit|too many|rate|421|450|451|452/i', $msg)) {
                q("UPDATE recipients SET status='queued' WHERE id=?", [$r['id']]);
                $budget = 0; break;
            }
        }
        $budget--;
        usleep(400000);
        if ($budget <= 0) break;
    }
    $left = (int)q("SELECT COUNT(*) FROM recipients WHERE campaign_id=? AND status='queued'", [$camp['id']])->fetchColumn();
    if ($left === 0) q("UPDATE campaigns SET status='sent', finished_at=? WHERE id=? AND status='sending'", [now(), $camp['id']]);
}
att_clean();
