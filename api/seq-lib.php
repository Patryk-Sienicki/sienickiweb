<?php

declare(strict_types=1);
require_once __DIR__ . '/mail-lib.php';

const SEQ_TZ = 'Europe/Warsaw';
const SEQ_FREE = '~^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|wp|o2|onet|op|interia|poczta|gmx|web|t-online|icloud|me|mail|proton|protonmail|tlen|vp|autograf|go2|buziaczek|int)\.~';

function seq_db(): void {
    static $done = false;
    if ($done) return;
    $done = true;
    db()->exec(<<<SQL
CREATE TABLE IF NOT EXISTS seqs(id INTEGER PRIMARY KEY, name TEXT, status TEXT DEFAULT 'draft', steps TEXT DEFAULT '[]', settings TEXT DEFAULT '{}', created TEXT, updated TEXT, started_at TEXT, pause_reason TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS seq_enr(id INTEGER PRIMARY KEY, seq_id INTEGER REFERENCES seqs(id) ON DELETE CASCADE, contact_id INTEGER, email TEXT COLLATE NOCASE, name TEXT DEFAULT '', company TEXT DEFAULT '', fields TEXT DEFAULT '{}',
  token TEXT UNIQUE, status TEXT DEFAULT 'pending', step INTEGER DEFAULT 0, variant TEXT DEFAULT '', next_at INTEGER, last_sent_at INTEGER, activated_at INTEGER, replied_at INTEGER, reason TEXT DEFAULT '', created INTEGER, handled INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS se_s ON seq_enr(seq_id, status);
CREATE INDEX IF NOT EXISTS se_e ON seq_enr(email);
CREATE TABLE IF NOT EXISTS seq_msg(id INTEGER PRIMARY KEY, seq_id INTEGER, enr_id INTEGER, fu_id INTEGER, step INTEGER, variant TEXT DEFAULT '', dir TEXT, cls TEXT DEFAULT '', at INTEGER, frm TEXT DEFAULT '', subject TEXT DEFAULT '', body TEXT DEFAULT '',
  msg_id TEXT DEFAULT '', opens INTEGER DEFAULT 0, clicks INTEGER DEFAULT 0, handled INTEGER DEFAULT 0, test INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS sm_e ON seq_msg(enr_id);
CREATE INDEX IF NOT EXISTS sm_m ON seq_msg(msg_id);
CREATE TABLE IF NOT EXISTS followups(id INTEGER PRIMARY KEY, recipients TEXT DEFAULT '[]', cc TEXT DEFAULT '[]', subject TEXT DEFAULT '', msg_id TEXT DEFAULT '', refs TEXT DEFAULT '', orig_html TEXT DEFAULT '',
  html TEXT DEFAULT '', days INTEGER DEFAULT 5, business INTEGER DEFAULT 1, sent_at INTEGER, due_at INTEGER, status TEXT DEFAULT 'scheduled', note TEXT DEFAULT '', done_at INTEGER, fu_msg_id TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS fu_s ON followups(status, due_at);
SQL);
}

function seq_now(): int { return time(); }
function seq_tz(): DateTimeZone { static $z = null; return $z ?: ($z = new DateTimeZone(SEQ_TZ)); }
function seq_dt(int $t): DateTimeImmutable { return (new DateTimeImmutable('@' . $t))->setTimezone(seq_tz()); }
function seq_iso(?int $t): ?string { return $t ? seq_dt($t)->format('c') : null; }

function seq_key(): string {
    $k = (string)setting('seq_key', '');
    if (strlen($k) < 32) { $k = bin2hex(random_bytes(24)); setting_set('seq_key', $k); }
    return $k;
}
function seq_sig(string $s): string { return substr(hash_hmac('sha256', $s, seq_key()), 0, 20); }

function seq_default_settings(): array {
    return ['days' => [1, 2, 3, 4, 5], 'from' => '08:00', 'to' => '17:00', 'daily_new' => 25, 'stop_company' => true,
        'track_opens' => false, 'track_clicks' => false, 'unsubscribe' => true, 'start_at' => null, 'gap_min' => 90, 'gap_max' => 240, 'from_name' => ''];
}
function seq_settings(array $s): array {
    $d = seq_default_settings(); $s = array_intersect_key($s, $d) + $d;
    $s['days'] = array_values(array_unique(array_filter(array_map('intval', (array)$s['days']), function ($x) { return $x >= 1 && $x <= 7; })));
    if (!$s['days']) $s['days'] = [1, 2, 3, 4, 5];
    foreach (['from' => '08:00', 'to' => '17:00'] as $k => $def) if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string)$s[$k])) $s[$k] = $def;
    if ($s['to'] <= $s['from']) $s['to'] = '17:00';
    $s['daily_new'] = max(1, min(300, (int)$s['daily_new']));
    $s['gap_min'] = max(30, min(1800, (int)$s['gap_min'])); $s['gap_max'] = max($s['gap_min'], min(3600, (int)$s['gap_max']));
    foreach (['stop_company', 'track_opens', 'track_clicks', 'unsubscribe'] as $k) $s[$k] = (bool)$s[$k];
    $s['start_at'] = $s['start_at'] ? (int)$s['start_at'] : null;
    $s['from_name'] = mb_substr(trim((string)$s['from_name']), 0, 80);
    return $s;
}
function seq_clean_steps($steps): array {
    $out = [];
    foreach (array_values((array)$steps) as $i => $st) {
        if (!is_array($st)) continue;
        $out[] = [
            'id' => preg_replace('/[^a-z0-9]/i', '', (string)($st['id'] ?? '')) ?: substr(bin2hex(random_bytes(4)), 0, 7),
            'delay' => $i === 0 ? 0 : max(0, min(90, (int)($st['delay'] ?? 3))),
            'business' => !isset($st['business']) || (bool)$st['business'],
            'thread' => ($st['thread'] ?? 'same') === 'new' ? 'new' : 'same',
            'subject' => mb_substr(trim((string)($st['subject'] ?? '')), 0, 200),
            'html' => (string)($st['html'] ?? ''),
            'ab' => !empty($st['ab']),
            'subject_b' => mb_substr(trim((string)($st['subject_b'] ?? '')), 0, 200),
            'html_b' => (string)($st['html_b'] ?? ''),
            'skip' => !empty($st['skip']),
        ];
    }
    return $out;
}
function seq_row(int $id): ?array {
    seq_db();
    $r = q('SELECT * FROM seqs WHERE id=?', [$id])->fetch();
    if (!$r) return null;
    $r['steps'] = seq_clean_steps(json_decode((string)$r['steps'], true) ?: []);
    $r['settings'] = seq_settings(json_decode((string)$r['settings'], true) ?: []);
    return $r;
}

function seq_in_window(array $s, int $t): bool {
    $d = seq_dt($t);
    if (!in_array((int)$d->format('N'), $s['days'], true)) return false;
    $hm = $d->format('H:i');
    return $hm >= $s['from'] && $hm < $s['to'];
}
function seq_next_window(array $s, int $t): int {
    if (seq_in_window($s, $t)) return $t;
    [$h, $m] = array_map('intval', explode(':', $s['from']));
    $d = seq_dt($t)->setTime(0, 0, 0);
    for ($i = 0; $i < 15; $i++) {
        $start = $d->setTime($h, $m, 0);
        if ($start->getTimestamp() > $t && in_array((int)$start->format('N'), $s['days'], true)) return $start->getTimestamp() + random_int(0, 900);
        $d = $d->modify('+1 day');
    }
    return $t + 86400;
}
function seq_fit(array $s, int $t): int {
    if (seq_in_window($s, $t)) return $t;
    $d = seq_dt($t);
    if (in_array((int)$d->format('N'), $s['days'], true) && $d->format('H:i') >= $s['to']) {
        [$h, $m] = array_map('intval', explode(':', $s['to']));
        [$fh, $fm] = array_map('intval', explode(':', $s['from']));
        $end = $d->setTime($h, $m, 0)->getTimestamp() - random_int(15, 75) * 60;
        if ($end > $d->setTime($fh, $fm, 0)->getTimestamp()) return $end;
    }
    return seq_next_window($s, $t);
}
function seq_add_delay(int $t, int $days, bool $business): int {
    if ($days <= 0) return $t;
    $d = seq_dt($t);
    if (!$business) return $d->modify("+$days day")->getTimestamp();
    $n = 0;
    while ($n < $days) { $d = $d->modify('+1 day'); if ((int)$d->format('N') <= 5) $n++; }
    return $d->getTimestamp();
}

function seq_domain(string $email): string { $p = strrpos($email, '@'); return $p === false ? '' : strtolower(substr($email, $p + 1)); }
function seq_contact_status(string $email): string { return (string)(q('SELECT status FROM contacts WHERE email=?', [$email])->fetchColumn() ?: 'active'); }

function seq_enroll(int $seqId, array $c, string $status): bool {
    $ex = q('SELECT id FROM seq_enr WHERE seq_id=? AND email=?', [$seqId, $c['email']])->fetchColumn();
    if ($ex) return false;
    q('INSERT INTO seq_enr(seq_id,contact_id,email,name,company,fields,token,status,step,next_at,created) VALUES(?,?,?,?,?,?,?,?,0,?,?)',
        [$seqId, $c['id'] ?? null, strtolower($c['email']), (string)($c['name'] ?? ''), (string)($c['company'] ?? ''), (string)($c['fields'] ?? '{}'), token(), $status, $status === 'queued' ? seq_now() : null, seq_now()]);
    return true;
}

function seq_launch(int $id): void {
    $s = seq_row($id); if (!$s) return;
    $t = seq_now(); $start = $s['settings']['start_at'] && $s['settings']['start_at'] > $t ? $s['settings']['start_at'] : $t;
    q("UPDATE seqs SET status='active', started_at=COALESCE(started_at,?), updated=?, pause_reason='' WHERE id=?", [now(), now(), $id]);
    q("UPDATE seq_enr SET status='queued', next_at=? WHERE seq_id=? AND status='pending'", [$start, $id]);
}

function seq_pick_variant(array $st, array $e): string {
    if ($e['variant'] !== '' && $e['variant'] !== null) return $e['variant'];
    if (empty($st['ab']) || trim(strip_tags($st['html_b'])) === '') return 'A';
    return (crc32($e['email'] . $st['id']) % 2) ? 'B' : 'A';
}
function seq_step_content(array $st, string $v): array {
    if ($v === 'B' && !empty($st['ab'])) return ['subject' => $st['subject_b'] !== '' ? $st['subject_b'] : $st['subject'], 'html' => trim(strip_tags($st['html_b'])) !== '' ? $st['html_b'] : $st['html']];
    return ['subject' => $st['subject'], 'html' => $st['html']];
}
function seq_rcp(array $e): array { return ['email' => $e['email'], 'name' => $e['name'], 'company' => $e['company'], 'fields' => $e['fields'] ?? '{}']; }

function seq_wrap_html(string $inner): string {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1d2133">' . $inner . '</body></html>';
}
function seq_sig_html(): string {
    $s = q('SELECT html FROM signatures WHERE is_default=1 LIMIT 1')->fetchColumn();
    return $s ? '<div class="sw-sig"><p>--</p>' . $s . '</div>' : '';
}
function seq_quote(array $prev): string {
    if (!$prev) return '';
    $last = end($prev);
    $when = seq_dt((int)$last['at'])->format('d.m.Y H:i');
    return '<br><div style="color:#5c6170">W dniu ' . e($when) . ' ' . e(mcfg()['email']) . ' napisał(a):</div><blockquote style="margin:6px 0 0 4px;padding-left:12px;border-left:3px solid #d5d9e6;color:#5c6170">' . $last['body'] . '</blockquote>';
}
function seq_track_links(string $html, int $mid): string {
    $base = rtrim(mcfg()['base_url'], '/');
    return preg_replace_callback('/(<a\s[^>]*href=")(https?:\/\/[^"]+)(")/i', function ($m) use ($base, $mid) {
        $u = html_entity_decode($m[2], ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if (strpos($u, '/api/mt.php') !== false) return $m[0];
        return $m[1] . e($base . '/api/mt.php?sq=1&c=' . $mid . '&u=' . rawurlencode($u) . '&s=' . seq_sig('c' . $mid . $u)) . $m[3];
    }, $html);
}
function seq_unsub_url(string $tok): string { return rtrim(mcfg()['base_url'], '/') . '/api/mt.php?sq=1&x=' . $tok; }

function seq_build(array $seq, array $e, int $stepIdx, bool $test = false): array {
    $st = $seq['steps'][$stepIdx];
    $v = seq_pick_variant($st, $e);
    $ct = seq_step_content($st, $v);
    $rcp = seq_rcp($e);
    $prev = $test ? [] : q('SELECT * FROM seq_msg WHERE enr_id=? AND dir=? AND test=0 ORDER BY at', [$e['id'], 'out'])->fetchAll();
    $same = $st['thread'] === 'same' && $prev;
    $subject = $same ? 'Re: ' . preg_replace('/^(re|odp):\s*/i', '', $prev[0]['subject']) : personalize($ct['subject'], $rcp, false);
    $body = personalize($ct['html'], $rcp);
    $sigInBody = strpos($ct['html'], '{{podpis}}') !== false;
    $body = str_replace('{{podpis}}', seq_sig_html(), $body);
    if (!$sigInBody && $stepIdx === 0) $body .= seq_sig_html();
    $full = $body . ($same ? seq_quote($prev) : '');
    $foot = '';
    if (!empty($seq['settings']['unsubscribe'])) {
        $u = $test ? rtrim(mcfg()['base_url'], '/') . '/api/mt.php?sq=1&x=test' : seq_unsub_url($e['token']);
        $foot = '<p style="margin-top:28px;font-size:12px;color:#8a90a6">Jeśli nie chcesz więcej wiadomości ode mnie, <a href="' . e($u) . '" style="color:#8a90a6">kliknij tutaj</a>.</p>';
    }
    return ['subject' => $subject, 'body' => $body, 'html' => $full . $foot, 'variant' => $v, 'same' => $same, 'prev' => $prev];
}

function seq_send_step(array $seq, array $e, bool $test = false, string $testTo = ''): array {
    $b = seq_build($seq, $e, (int)$e['step'], $test);
    $m = mailer();
    if ($seq['settings']['from_name'] !== '') $m->FromName = $seq['settings']['from_name'];
    $m->addAddress($test ? $testTo : $e['email'], $test ? '' : (string)$e['name']);
    $m->Subject = ($test ? '[TEST] ' : '') . $b['subject'];
    $mid = 0;
    if (!$test) {
        q('INSERT INTO seq_msg(seq_id,enr_id,step,variant,dir,at,subject,body) VALUES(?,?,?,?,?,?,?,?)', [$seq['id'], $e['id'], $e['step'], $b['variant'], 'out', seq_now(), $b['subject'], $b['body']]);
        $mid = (int)db()->lastInsertId();
    }
    $html = $b['html'];
    if (!$test && !empty($seq['settings']['track_clicks'])) $html = seq_track_links($html, $mid);
    if (!$test && !empty($seq['settings']['track_opens'])) $html .= '<img src="' . e(rtrim(mcfg()['base_url'], '/') . '/api/mt.php?sq=1&o=' . $mid . '&s=' . seq_sig('o' . $mid)) . '" width="1" height="1" alt="" style="display:block;border:0">';
    $m->isHTML(true); $m->Body = seq_wrap_html($html); $m->AltBody = html_to_text($b['html']);
    if ($b['same']) {
        $ids = array_values(array_filter(array_column($b['prev'], 'msg_id')));
        if ($ids) { $m->addCustomHeader('In-Reply-To', end($ids)); $m->addCustomHeader('References', implode(' ', $ids)); }
    }
    if (!$test && !empty($seq['settings']['unsubscribe'])) {
        $m->addCustomHeader('List-Unsubscribe', '<' . seq_unsub_url($e['token']) . '>, <mailto:' . mcfg()['email'] . '?subject=Wypisz%20mnie>');
        $m->addCustomHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
    }
    try {
        $m->send();
    } catch (Throwable $ex) {
        if ($mid) q('DELETE FROM seq_msg WHERE id=?', [$mid]);
        throw $ex;
    }
    log_send($test ? 'test' : 'seq');
    $msgId = $m->getLastMessageID();
    if ($mid) q('UPDATE seq_msg SET msg_id=? WHERE id=?', [$msgId, $mid]);
    seq_append_sent($m);
    return ['msg_id' => $msgId, 'variant' => $b['variant'], 'mid' => $mid];
}

function seq_append_sent($m): void {
    if (!imap_ok() || !mcfg()['password']) return;
    try {
        $sent = ensure_folder('sent', 'Sent');
        @imap_append(imap_conn('INBOX'), mbox_ref(imap_utf7_encode($sent)), $m->getSentMIMEMessage(), '\\Seen');
        imap_errors();
    } catch (Throwable $e) {}
}

function seq_next_step(array $seq, int $from): int {
    $to = $from + 1;
    while ($to < count($seq['steps']) && !empty($seq['steps'][$to]['skip'])) $to++;
    return $to < count($seq['steps']) ? $to : -1;
}

function seq_qualify(array $e): ?string {
    $st = seq_contact_status($e['email']);
    if ($st === 'unsubscribed') return 'unsub';
    if ($st === 'bounced' || $st === 'invalid') return 'bounced';
    if ($st !== 'active') return 'contact_' . $st;
    $r = q("SELECT COUNT(*) FROM seq_enr WHERE email=? AND id<>? AND status='replied'", [$e['email'], $e['id']])->fetchColumn();
    if ($r) return 'replied_before';
    return null;
}

function seq_tick(int $budgetSec = 40): string {
    seq_db();
    $t0 = microtime(true); $log = [];
    try { $log[] = seq_imap_maybe(); } catch (Throwable $e) { $log[] = 'imap: ' . $e->getMessage(); }
    if (setting('seq_brake', false)) { setting_set('seq_tick', ['at' => now(), 'info' => 'hamulec']); return 'hamulec'; }
    $sentF = seq_followups_due($t0, $budgetSec);
    if ($sentF) $log[] = "przypomnienia: $sentF";
    $sent = 0; $now = seq_now();
    $gapUntil = (int)setting('seq_gap_until', 0);
    if ($gapUntil <= $now && hourly_left() > 0) {
        $seqs = q("SELECT id FROM seqs WHERE status='active' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);
        $order = $seqs; if (count($order) > 1) { $rot = (int)setting('seq_rr', 0) % count($order); $order = array_merge(array_slice($order, $rot), array_slice($order, 0, $rot)); setting_set('seq_rr', $rot + 1); }
        foreach ($order as $sid) {
            if ($sent > 0 || microtime(true) - $t0 > $budgetSec) break;
            $seq = seq_row((int)$sid);
            if (!$seq || !$seq['steps']) continue;
            if (!seq_in_window($seq['settings'], $now)) continue;
            $dayStart = seq_dt($now)->setTime(0, 0)->getTimestamp();
            $fresh = (int)q('SELECT COUNT(*) FROM seq_enr WHERE seq_id=? AND activated_at>=?', [$sid, $dayStart])->fetchColumn();
            $due = q("SELECT * FROM seq_enr WHERE seq_id=? AND status IN ('queued','active') AND next_at IS NOT NULL AND next_at<=? ORDER BY (status='queued'), next_at LIMIT 30", [$sid, $now])->fetchAll();
            foreach ($due as $e) {
                if ($e['status'] === 'queued' && $fresh >= $seq['settings']['daily_new']) continue;
                $why = seq_qualify($e);
                if ($why) { q("UPDATE seq_enr SET status=?, reason=?, next_at=NULL WHERE id=?", [in_array($why, ['unsub', 'bounced'], true) ? $why : 'stopped', $why, $e['id']]); continue; }
                if (!isset($seq['steps'][(int)$e['step']]) || !empty($seq['steps'][(int)$e['step']]['skip'])) {
                    $nx = seq_next_step($seq, (int)$e['step']);
                    if ($nx < 0) { q("UPDATE seq_enr SET status='finished', next_at=NULL WHERE id=?", [$e['id']]); continue; }
                    q('UPDATE seq_enr SET step=? WHERE id=?', [$nx, $e['id']]); $e['step'] = $nx;
                }
                try {
                    $r = seq_send_step($seq, $e);
                    $nx = seq_next_step($seq, (int)$e['step']);
                    $upd = ['last_sent_at' => $now, 'variant' => $e['variant'] ?: $r['variant']];
                    if ($e['status'] === 'queued') { $upd['activated_at'] = $now; $fresh++; }
                    if ($nx < 0) { $upd['status'] = 'finished'; $upd['next_at'] = null; }
                    else { $st = $seq['steps'][$nx]; $upd['status'] = 'active'; $upd['step'] = $nx; $upd['next_at'] = seq_fit($seq['settings'], seq_add_delay($now, (int)$st['delay'], (bool)$st['business'])); }
                    $set = implode(',', array_map(function ($k) { return "$k=?"; }, array_keys($upd)));
                    q("UPDATE seq_enr SET $set WHERE id=?", array_merge(array_values($upd), [$e['id']]));
                    if ($e['contact_id']) q('UPDATE contacts SET last_sent=? WHERE id=?', [now(), $e['contact_id']]);
                    $sent++;
                } catch (Throwable $ex) {
                    $msg = mb_substr(preg_replace('/\s+/', ' ', $ex->getMessage()), 0, 300);
                    if (preg_match('/quota|limit|too many|rate|421|450|451|452/i', $msg)) { setting_set('seq_gap_until', $now + 1800); $log[] = 'limit serwera: ' . $msg; break 2; }
                    if (preg_match('/55\d|user unknown|does not exist|no such user|mailbox unavailable|recipient.*(rejected|invalid)/i', $msg)) {
                        q("UPDATE seq_enr SET status='bounced', reason=?, next_at=NULL WHERE id=?", [$msg, $e['id']]);
                        q("UPDATE contacts SET status='bounced', updated=? WHERE email=?", [now(), $e['email']]);
                    } else {
                        $fails = (int)setting('seq_fails', 0) + 1; setting_set('seq_fails', $fails);
                        q('UPDATE seq_enr SET next_at=?, reason=? WHERE id=?', [$now + 1200, $msg, $e['id']]);
                        if ($fails >= 5) { q("UPDATE seqs SET status='paused', pause_reason=? WHERE status='active'", ['Błędy wysyłki: ' . $msg]); setting_set('seq_fails', 0); }
                    }
                    $log[] = 'błąd: ' . $msg;
                }
                break;
            }
        }
        if ($sent > 0) { setting_set('seq_fails', 0); $sg = seq_gap(); setting_set('seq_gap_until', $now + random_int($sg[0], $sg[1])); }
    }
    foreach (q("SELECT id FROM seqs WHERE status='active'")->fetchAll(PDO::FETCH_COLUMN) as $sid) {
        $open = (int)q("SELECT COUNT(*) FROM seq_enr WHERE seq_id=? AND status IN ('pending','queued','active')", [$sid])->fetchColumn();
        $all = (int)q('SELECT COUNT(*) FROM seq_enr WHERE seq_id=?', [$sid])->fetchColumn();
        if ($all > 0 && $open === 0) q("UPDATE seqs SET status='done', updated=? WHERE id=?", [now(), $sid]);
    }
    $log[] = "sekwencje: $sent";
    $info = implode(' | ', array_filter($log));
    setting_set('seq_tick', ['at' => now(), 'info' => $info]);
    return $info;
}
function seq_gap(): array {
    $mn = 3600; $mx = 0;
    foreach (q("SELECT settings FROM seqs WHERE status='active'")->fetchAll(PDO::FETCH_COLUMN) as $s) { $s = seq_settings(json_decode((string)$s, true) ?: []); $mn = min($mn, $s['gap_min']); $mx = max($mx, $s['gap_max']); }
    if ($mx === 0) return [90, 240];
    return [$mn, max($mn, $mx)];
}

function seq_fu_default(): array {
    return (setting('fu_default', []) ?: []) + ['days' => 5, 'business' => true,
        'html' => '<p>Dzień dobry,</p><p>uprzejmie przypominam o mojej wiadomości poniżej. Czy udało się już do niej zajrzeć?</p><p>Pozdrawiam</p>'];
}
function seq_followup_add(array $fu, array $to, array $cc, string $subject, string $msgId, string $refs, string $origHtml): int {
    seq_db();
    $days = max(1, min(60, (int)($fu['days'] ?? 5)));
    $bus = !isset($fu['business']) || (bool)$fu['business'];
    $html = trim((string)($fu['html'] ?? '')); if (trim(strip_tags($html)) === '') $html = seq_fu_default()['html'];
    $t = seq_now();
    $due = seq_add_delay($t, $days, $bus);
    $due = seq_fit(seq_settings([]), $due);
    q('INSERT INTO followups(recipients,cc,subject,msg_id,refs,orig_html,html,days,business,sent_at,due_at,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        [json_encode(array_values($to), JSON_UNESCAPED_UNICODE), json_encode(array_values($cc), JSON_UNESCAPED_UNICODE), $subject, $msgId, $refs, $origHtml, $html, $days, $bus ? 1 : 0, $t, $due, 'scheduled']);
    if (!empty($fu['remember'])) setting_set('fu_default', ['days' => $days, 'business' => $bus, 'html' => $html]);
    return (int)db()->lastInsertId();
}
function seq_followup_send(array $f): string {
    $to = json_decode((string)$f['recipients'], true) ?: [];
    $cc = json_decode((string)$f['cc'], true) ?: [];
    $m = mailer();
    foreach ($to as $a) $m->addAddress($a['email'], (string)($a['name'] ?? ''));
    foreach ($cc as $a) $m->addCC($a['email'], (string)($a['name'] ?? ''));
    $m->Subject = 'Re: ' . preg_replace('/^(re|odp):\s*/i', '', (string)$f['subject']);
    $when = seq_dt((int)$f['sent_at'])->format('d.m.Y H:i');
    $quote = '<br><div style="color:#5c6170">W dniu ' . e($when) . ' ' . e(mcfg()['email']) . ' napisał(a):</div><blockquote style="margin:6px 0 0 4px;padding-left:12px;border-left:3px solid #d5d9e6;color:#5c6170">' . $f['orig_html'] . '</blockquote>';
    $sig = strpos((string)$f['html'], 'sw-sig') === false ? seq_sig_html() : '';
    $inner = $f['html'] . $sig . $quote;
    $m->isHTML(true); $m->Body = seq_wrap_html($inner); $m->AltBody = html_to_text($f['html'] . $sig);
    if ($f['msg_id']) { $m->addCustomHeader('In-Reply-To', $f['msg_id']); $m->addCustomHeader('References', trim($f['refs'] . ' ' . $f['msg_id'])); }
    $m->send();
    foreach (range(1, max(1, count($to) + count($cc))) as $_) log_send('followup');
    seq_append_sent($m);
    return $m->getLastMessageID();
}
function seq_followups_due(float $t0, int $budgetSec): int {
    $n = 0; $now = seq_now();
    $s = seq_settings([]);
    if (!seq_in_window($s, $now)) return 0;
    foreach (q("SELECT * FROM followups WHERE status='scheduled' AND due_at<=? ORDER BY due_at LIMIT 5", [$now])->fetchAll() as $f) {
        if (microtime(true) - $t0 > $budgetSec || hourly_left() < 1) break;
        try {
            $mid = seq_followup_send($f);
            q("UPDATE followups SET status='sent', done_at=?, fu_msg_id=?, note='' WHERE id=?", [$now, $mid, $f['id']]);
            $n++;
        } catch (Throwable $ex) {
            $msg = mb_substr(preg_replace('/\s+/', ' ', $ex->getMessage()), 0, 300);
            $tries = substr_count((string)$f['note'], '#') + 1;
            if ($tries >= 4) q("UPDATE followups SET status='failed', note=? WHERE id=?", [str_repeat('#', $tries) . ' ' . $msg, $f['id']]);
            else q('UPDATE followups SET due_at=?, note=? WHERE id=?', [$now + 1800, str_repeat('#', $tries) . ' ' . $msg, $f['id']]);
        }
    }
    return $n;
}

function seq_imap_maybe(): string {
    if (!imap_ok() || !mcfg()['password']) return '';
    $last = (int)setting('seq_imap_at', 0);
    if (time() - $last < 110) return '';
    setting_set('seq_imap_at', time());
    $open = (int)q("SELECT COUNT(*) FROM followups WHERE status='scheduled'")->fetchColumn() + (int)q("SELECT COUNT(*) FROM seq_enr WHERE status IN ('active','queued','finished') AND last_sent_at IS NOT NULL")->fetchColumn();
    if ($open === 0 && (int)setting('seq_imap_uid', 0) > 0) return '';
    return seq_imap_sync();
}
function seq_imap_sync(int $max = 40): string {
    $imap = imap_conn('INBOX');
    $st = @imap_status($imap, mbox_ref('INBOX'), SA_UIDNEXT | SA_UIDVALIDITY);
    if (!$st) return 'imap: brak statusu';
    $val = (int)$st->uidvalidity; $next = (int)$st->uidnext;
    $last = setting('seq_imap_uid', null);
    if ($last === null || (int)setting('seq_imap_val', 0) !== $val) { setting_set('seq_imap_uid', max(0, $next - 1)); setting_set('seq_imap_val', $val); return 'imap: start'; }
    $last = (int)$last;
    if ($next - 1 <= $last) return 'imap: 0';
    $uids = imap_search($imap, 'ALL', SE_UID) ?: [];
    $uids = array_values(array_filter($uids, function ($u) use ($last) { return $u > $last; }));
    sort($uids); $uids = array_slice($uids, 0, $max); $n = 0;
    foreach ($uids as $uid) {
        try {
            $hdr = (string)imap_fetchheader($imap, $uid, FT_UID);
            $body = (string)imap_body($imap, $uid, FT_UID | FT_PEEK);
            seq_ingest($hdr, $body, (int)$uid);
        } catch (Throwable $e) {}
        setting_set('seq_imap_uid', $uid); $n++;
    }
    imap_errors();
    return "imap: $n";
}

function seq_hdr(string $raw): array {
    $raw = preg_replace("/\r?\n[ \t]+/", ' ', $raw);
    $h = [];
    foreach (preg_split("/\r?\n/", $raw) as $l) if (preg_match('/^([A-Za-z0-9-]+):\s*(.*)$/', $l, $m)) { $k = strtolower($m[1]); if (!isset($h[$k])) $h[$k] = $m[2]; }
    return $h;
}
function seq_text_from_body(string $hdr, string $body): string {
    $h = seq_hdr($hdr);
    $ct = strtolower($h['content-type'] ?? 'text/plain');
    if (preg_match('/boundary="?([^";]+)"?/i', $ct . ' ' . ($h['content-type'] ?? ''), $bm)) {
        $parts = explode('--' . $bm[1], $body); $plain = ''; $html = '';
        foreach ($parts as $p) {
            $pp = preg_split("/\r?\n\r?\n/", $p, 2); if (count($pp) < 2) continue;
            $ph = seq_hdr($pp[0]); $pct = strtolower($ph['content-type'] ?? '');
            if (strpos($pct, 'multipart/') === 0) { $t = seq_text_from_body($pp[0], $pp[1]); if ($t !== '' && $plain === '') $plain = $t; continue; }
            $dec = seq_decode_part($pp[1], $ph);
            if (strpos($pct, 'text/plain') === 0 && $plain === '') $plain = $dec;
            elseif (strpos($pct, 'text/html') === 0 && $html === '') $html = html_to_text($dec);
            elseif (strpos($pct, 'message/delivery-status') === 0) $plain .= "\n" . $dec;
        }
        return trim($plain !== '' ? $plain : $html);
    }
    $dec = seq_decode_part($body, $h);
    return trim(strpos($ct, 'text/html') === 0 ? html_to_text($dec) : $dec);
}
function seq_decode_part(string $b, array $h): string {
    $enc = strtolower(trim($h['content-transfer-encoding'] ?? ''));
    if ($enc === 'base64') $b = (string)base64_decode(preg_replace('/\s+/', '', $b));
    elseif ($enc === 'quoted-printable') $b = quoted_printable_decode($b);
    if (preg_match('/charset="?([A-Za-z0-9_-]+)/i', $h['content-type'] ?? '', $m) && strtolower($m[1]) !== 'utf-8') { $c = @mb_convert_encoding($b, 'UTF-8', $m[1]); if ($c !== false) $b = $c; }
    return $b;
}
function seq_strip_quote(string $t): string {
    $lines = preg_split("/\r?\n/", $t); $out = [];
    foreach ($lines as $l) {
        if (preg_match('/^\s*>/', $l)) break;
        if (preg_match('/^(W dniu .* napisał|On .* wrote:|Am .* schrieb|-----\s*(Original|Oryginalna)|From:\s|Od:\s|Wysłane z|Sent from)/iu', trim($l))) break;
        $out[] = $l;
    }
    return trim(mb_substr(implode("\n", $out), 0, 4000));
}
function seq_dec(string $v): string { if (function_exists('imap_mime_header_decode')) return dec_hdr($v); return (string)@mb_decode_mimeheader($v); }
function seq_addr(string $v): string { return strtolower(preg_match('/<([^>]+)>/', $v, $m) ? $m[1] : trim($v)); }

function seq_ingest(string $hdr, string $body, int $uid = 0): string {
    seq_db();
    $h = seq_hdr($hdr);
    $from = seq_addr(seq_dec($h['from'] ?? ''));
    $subj = seq_dec($h['subject'] ?? '');
    $me = strtolower(mcfg()['email']);
    if ($from === '' || $from === $me) return 'own';
    $text = seq_text_from_body($hdr, $body);
    preg_match_all('/<[^>]+>/', ($h['in-reply-to'] ?? '') . ' ' . ($h['references'] ?? ''), $rm);
    $ids = array_values(array_unique($rm[0]));
    $ctype = strtolower($h['content-type'] ?? '');
    $isBounce = strpos($ctype, 'report-type=delivery-status') !== false || preg_match('/^(mailer-daemon|postmaster)@/i', $from)
        || preg_match('/(undeliver|delivery status notification|returned mail|failure notice|niedostarcz|nie (można|mozna) dostarczy|unzustellbar|delivery has failed|mail delivery failed)/i', $subj);
    if ($isBounce) {
        $bad = null;
        if (preg_match('/(?:Final|Original)-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+)/i', $text . "\n" . $body, $m)) $bad = strtolower($m[1]);
        if (!$bad && $ids) { $o = seq_find_out($ids); if ($o) $bad = $o['email'] ?? null; }
        if (!$bad) { preg_match_all('/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/', $text, $em); foreach ($em[0] as $x) { $x = strtolower($x); if ($x !== $me && !preg_match('/^(mailer-daemon|postmaster)@/', $x) && q('SELECT 1 FROM seq_enr WHERE email=? AND last_sent_at IS NOT NULL', [$x])->fetchColumn()) { $bad = $x; break; } } }
        if (!$bad) return 'bounce?';
        $temp = preg_match('/\b4\.\d\.\d\b|mailbox full|quota|over quota|tempor/i', $text) && !preg_match('/\b5\.\d\.\d\b/', $text);
        if ($temp) return 'bounce-temp';
        foreach (q("SELECT * FROM seq_enr WHERE email=? AND status IN ('queued','active','finished')", [$bad])->fetchAll() as $e) {
            q("UPDATE seq_enr SET status='bounced', next_at=NULL, reason=? WHERE id=?", [mb_substr(preg_replace('/\s+/', ' ', $text), 0, 200), $e['id']]);
            q('INSERT INTO seq_msg(seq_id,enr_id,dir,cls,at,frm,subject,body) VALUES(?,?,?,?,?,?,?,?)', [$e['seq_id'], $e['id'], 'in', 'bounce', seq_now(), $from, $subj, mb_substr($text, 0, 2000)]);
        }
        q("UPDATE contacts SET status='bounced', updated=? WHERE email=?", [now(), $bad]);
        foreach (q("SELECT id, recipients FROM followups WHERE status='scheduled'")->fetchAll() as $f) if (stripos((string)$f['recipients'], '"' . $bad . '"') !== false) q("UPDATE followups SET status='cancelled', note=?, done_at=? WHERE id=?", ['Adres odbił wiadomość', seq_now(), $f['id']]);
        return 'bounce';
    }
    $auto = preg_match('/auto-(replied|generated)/i', $h['auto-submitted'] ?? '') || isset($h['x-autoreply']) || isset($h['x-autorespond'])
        || preg_match('/auto_reply|auto-reply|bulk|junk/i', $h['precedence'] ?? '')
        || preg_match('/^(automatic reply|auto(matische)? ?(reply|antwort)|autoodpowied|odpowied(ź|z) automatyczna|out of (the )?office|abwesenheit|nieobecno|urlop)/iu', $subj);
    $clean = $auto ? mb_substr($text, 0, 1500) : seq_strip_quote($text);
    $res = [];
    $fuHit = [];
    if ($ids) foreach (q("SELECT * FROM followups WHERE status IN ('scheduled','sent')")->fetchAll() as $f) if (in_array($f['msg_id'], $ids, true) || ($f['fu_msg_id'] && in_array($f['fu_msg_id'], $ids, true))) $fuHit[$f['id']] = $f;
    foreach (q("SELECT * FROM followups WHERE status='scheduled'")->fetchAll() as $f) {
        if (isset($fuHit[$f['id']])) continue;
        $rc = array_map(function ($a) { return strtolower($a['email']); }, array_merge(json_decode((string)$f['recipients'], true) ?: [], json_decode((string)$f['cc'], true) ?: []));
        if (in_array($from, $rc, true)) $fuHit[$f['id']] = $f;
    }
    foreach ($fuHit as $f) {
        if ($auto) continue;
        if ($f['status'] === 'scheduled') q("UPDATE followups SET status='replied', done_at=?, note=? WHERE id=?", [seq_now(), 'Odpisał(a): ' . $from, $f['id']]);
        else q("UPDATE followups SET status='replied', note=? WHERE id=?", ['Odpisał(a) po przypomnieniu: ' . $from, $f['id']]);
        q('INSERT INTO seq_msg(fu_id,dir,cls,at,frm,subject,body) VALUES(?,?,?,?,?,?,?)', [$f['id'], 'in', 'reply', seq_now(), $from, $subj, $clean]);
        $res[] = 'fu';
    }
    $e = null;
    if ($ids) { $o = seq_find_out($ids); if ($o) $e = q('SELECT * FROM seq_enr WHERE id=?', [$o['enr_id']])->fetch() ?: null; }
    if (!$e) $e = q("SELECT * FROM seq_enr WHERE email=? AND last_sent_at IS NOT NULL ORDER BY last_sent_at DESC LIMIT 1", [$from])->fetch() ?: null;
    if (!$e) return $res ? implode(',', $res) : 'other';
    if ($auto) {
        q('INSERT INTO seq_msg(seq_id,enr_id,dir,cls,at,frm,subject,body,handled) VALUES(?,?,?,?,?,?,?,?,1)', [$e['seq_id'], $e['id'], 'in', 'auto', seq_now(), $from, $subj, $clean]);
        $back = seq_now() + 5 * 86400;
        if ($e['next_at'] && (int)$e['next_at'] < $back) q('UPDATE seq_enr SET next_at=? WHERE id=?', [$back, $e['id']]);
        return 'auto';
    }
    q('INSERT INTO seq_msg(seq_id,enr_id,dir,cls,at,frm,subject,body) VALUES(?,?,?,?,?,?,?,?)', [$e['seq_id'], $e['id'], 'in', 'reply', seq_now(), $from, $subj, $clean]);
    if (!in_array($e['status'], ['bounced', 'unsub'], true)) q("UPDATE seq_enr SET status='replied', next_at=NULL, replied_at=?, handled=0 WHERE id=?", [seq_now(), $e['id']]);
    if (preg_match('/(wypisz|usu(ń|n) (mnie|nas|m[óo]j adres)|nie (jeste[śs]my|jestem) zainteres|prosz(ę|e) (wi[ęe]cej )?nie pisa|nie wysy(ł|l)a(ć|c)|unsubscribe|remove me|stop sending)/iu', $clean)) {
        q("UPDATE contacts SET status='unsubscribed', updated=?, notes=TRIM(notes || char(10) || ?) WHERE email=?", [now(), 'Poprosił(a) o brak kontaktu ' . date('Y-m-d'), $from]);
    }
    $seq = seq_row((int)$e['seq_id']);
    if ($seq && $seq['settings']['stop_company']) {
        $dom = seq_domain($from);
        if ($dom !== '' && !preg_match(SEQ_FREE, $dom)) q("UPDATE seq_enr SET status='stopped', reason='firma_odpisala', next_at=NULL WHERE seq_id=? AND id<>? AND status IN ('pending','queued','active') AND email LIKE ?", [$e['seq_id'], $e['id'], '%@' . $dom]);
    }
    return 'reply';
}
function seq_find_out(array $ids): ?array {
    if (!$ids) return null;
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $r = q("SELECT m.*, e.email FROM seq_msg m JOIN seq_enr e ON e.id=m.enr_id WHERE m.dir='out' AND m.msg_id IN ($ph) ORDER BY m.at DESC LIMIT 1", $ids)->fetch();
    return $r ?: null;
}

function seq_stats(int $id): array {
    $c = [];
    foreach (q('SELECT status, COUNT(*) n FROM seq_enr WHERE seq_id=? GROUP BY status', [$id])->fetchAll() as $r) $c[$r['status']] = (int)$r['n'];
    $sent = (int)q("SELECT COUNT(*) FROM seq_msg WHERE seq_id=? AND dir='out' AND test=0", [$id])->fetchColumn();
    $opened = (int)q("SELECT COUNT(DISTINCT enr_id) FROM seq_msg WHERE seq_id=? AND dir='out' AND opens>0", [$id])->fetchColumn();
    $contacted = (int)q('SELECT COUNT(*) FROM seq_enr WHERE seq_id=? AND activated_at IS NOT NULL', [$id])->fetchColumn();
    $replied = (int)q("SELECT COUNT(*) FROM seq_enr WHERE seq_id=? AND replied_at IS NOT NULL", [$id])->fetchColumn();
    $next = q("SELECT MIN(next_at) FROM seq_enr WHERE seq_id=? AND status IN ('queued','active') AND next_at IS NOT NULL", [$id])->fetchColumn();
    return ['by' => $c, 'total' => array_sum($c), 'sent' => $sent, 'contacted' => $contacted, 'opened' => $opened, 'replied' => $replied, 'next_at' => $next ? seq_iso((int)$next) : null];
}
function seq_step_stats(array $seq): array {
    $out = [];
    foreach ($seq['steps'] as $i => $st) {
        $row = ['sent' => 0, 'opened' => 0, 'clicked' => 0, 'replied' => 0, 'waiting' => 0, 'A' => ['sent' => 0, 'replied' => 0], 'B' => ['sent' => 0, 'replied' => 0]];
        foreach (q("SELECT variant, COUNT(*) n, SUM(opens>0) o, SUM(clicks>0) c FROM seq_msg WHERE seq_id=? AND dir='out' AND test=0 AND step=? GROUP BY variant", [$seq['id'], $i])->fetchAll() as $r) {
            $row['sent'] += (int)$r['n']; $row['opened'] += (int)$r['o']; $row['clicked'] += (int)$r['c'];
            $v = $r['variant'] === 'B' ? 'B' : 'A'; $row[$v]['sent'] += (int)$r['n'];
        }
        foreach (q("SELECT o.variant, COUNT(DISTINCT o.enr_id) n FROM seq_msg o WHERE o.seq_id=? AND o.dir='out' AND o.test=0 AND o.step=? AND EXISTS(SELECT 1 FROM seq_msg i WHERE i.enr_id=o.enr_id AND i.dir='in' AND i.cls='reply' AND i.at>=o.at AND NOT EXISTS(SELECT 1 FROM seq_msg o2 WHERE o2.enr_id=o.enr_id AND o2.dir='out' AND o2.at>o.at AND o2.at<=i.at)) GROUP BY o.variant", [$seq['id'], $i])->fetchAll() as $r) {
            $row['replied'] += (int)$r['n']; $v = $r['variant'] === 'B' ? 'B' : 'A'; $row[$v]['replied'] += (int)$r['n'];
        }
        $row['waiting'] = (int)q("SELECT COUNT(*) FROM seq_enr WHERE seq_id=? AND status IN ('queued','active') AND step=?", [$seq['id'], $i])->fetchColumn();
        $out[] = $row;
    }
    return $out;
}
