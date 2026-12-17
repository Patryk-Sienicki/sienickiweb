<?php

declare(strict_types=1);
require_once __DIR__ . '/seq-lib.php';
seq_db();

function seq_req(): array { $id = (int)arg('id', 0); $s = seq_row($id); if (!$s) fail('not_found', 404); return $s; }
function seq_pub(array $s): array {
    return ['id' => (int)$s['id'], 'name' => $s['name'], 'status' => $s['status'], 'steps' => $s['steps'], 'settings' => $s['settings'], 'created' => $s['created'], 'updated' => $s['updated'],
        'started_at' => $s['started_at'], 'pause_reason' => $s['pause_reason']];
}
function seq_enr_pub(array $e): array {
    return ['id' => (int)$e['id'], 'email' => $e['email'], 'name' => $e['name'], 'company' => $e['company'], 'status' => $e['status'], 'step' => (int)$e['step'], 'variant' => $e['variant'],
        'next_at' => seq_iso($e['next_at'] ? (int)$e['next_at'] : null), 'last_sent_at' => seq_iso($e['last_sent_at'] ? (int)$e['last_sent_at'] : null),
        'replied_at' => seq_iso($e['replied_at'] ? (int)$e['replied_at'] : null), 'reason' => $e['reason']];
}
function seq_fu_pub(array $f): array {
    return ['id' => (int)$f['id'], 'to' => json_decode((string)$f['recipients'], true) ?: [], 'cc' => json_decode((string)$f['cc'], true) ?: [], 'subject' => $f['subject'], 'html' => $f['html'],
        'days' => (int)$f['days'], 'business' => (bool)$f['business'], 'sent_at' => seq_iso((int)$f['sent_at']), 'due_at' => seq_iso((int)$f['due_at']), 'status' => $f['status'], 'note' => $f['note'],
        'done_at' => seq_iso($f['done_at'] ? (int)$f['done_at'] : null)];
}
function seq_validate(array $s): array {
    $err = [];
    if (!$s['steps']) $err[] = 'Dodaj co najmniej jeden krok.';
    foreach ($s['steps'] as $i => $st) {
        if ($st['skip']) continue;
        $n = $i + 1;
        if ($i === 0 || $st['thread'] === 'new') { if ($st['subject'] === '') $err[] = "Krok $n: brak tematu."; }
        if (trim(strip_tags($st['html'])) === '') $err[] = "Krok $n: pusta treść.";
        if ($st['ab'] && trim(strip_tags($st['html_b'])) === '' && $st['subject_b'] === '') $err[] = "Krok $n: wariant B jest pusty.";
    }
    return $err;
}

switch ($action) {

case 'seq_list': {
    $list = [];
    foreach (q('SELECT * FROM seqs ORDER BY (status=\'active\') DESC, id DESC')->fetchAll() as $r) {
        $s = seq_row((int)$r['id']);
        $list[] = seq_pub($s) + ['stats' => seq_stats((int)$r['id'])];
    }
    $unread = (int)q("SELECT COUNT(*) FROM seq_msg WHERE dir='in' AND cls='reply' AND handled=0")->fetchColumn();
    out(['seqs' => $list, 'unread' => $unread, 'tick' => setting('seq_tick', null), 'brake' => (bool)setting('seq_brake', false), 'limit' => ['used' => sent_last_hour(), 'max' => (int)prefs()['hourly_limit']]]);
}

case 'seq_get': {
    $s = seq_req();
    $f = (string)arg('f', '');
    $sql = 'SELECT * FROM seq_enr WHERE seq_id=?'; $p = [$s['id']];
    if ($f !== '') { $sql .= ' AND status=?'; $p[] = $f; }
    $sql .= ' ORDER BY CASE status WHEN \'replied\' THEN 0 WHEN \'active\' THEN 1 WHEN \'queued\' THEN 2 ELSE 3 END, id LIMIT 600';
    out(['seq' => seq_pub($s), 'stats' => seq_stats((int)$s['id']), 'steps' => seq_step_stats($s), 'enr' => array_map('seq_enr_pub', q($sql, $p)->fetchAll()), 'errors' => seq_validate($s)]);
}

case 'seq_save': {
    $id = (int)arg('id', 0);
    $name = mb_substr(trim((string)arg('name', '')), 0, 120) ?: 'Nowa sekwencja';
    $steps = seq_clean_steps(arg('steps', []));
    $settings = seq_settings((array)arg('settings', []));
    if ($id) {
        $s = seq_row($id); if (!$s) fail('not_found', 404);
        if (in_array($s['status'], ['active', 'paused'], true) && count($steps) < count($s['steps'])) {
            $max = (int)q("SELECT COALESCE(MAX(step),-1) FROM seq_enr WHERE seq_id=? AND status IN ('active','queued')", [$id])->fetchColumn();
            if ($max >= count($steps)) fail('steps_in_use', 400, ['detail' => 'Ktoś czeka już na krok ' . ($max + 1) . '. Zamiast usuwać, zaznacz „pomiń”.']);
        }
        q('UPDATE seqs SET name=?, steps=?, settings=?, updated=? WHERE id=?', [$name, json_encode($steps, JSON_UNESCAPED_UNICODE), json_encode($settings), now(), $id]);
    } else {
        q('INSERT INTO seqs(name,steps,settings,created,updated) VALUES(?,?,?,?,?)', [$name, json_encode($steps, JSON_UNESCAPED_UNICODE), json_encode($settings), now(), now()]);
        $id = (int)db()->lastInsertId();
    }
    $s = seq_row($id);
    out(['seq' => seq_pub($s), 'errors' => seq_validate($s)]);
}

case 'seq_delete': {
    $s = seq_req();
    q('DELETE FROM seq_msg WHERE seq_id=?', [$s['id']]);
    q('DELETE FROM seq_enr WHERE seq_id=?', [$s['id']]);
    q('DELETE FROM seqs WHERE id=?', [$s['id']]);
    out();
}

case 'seq_dup': {
    $s = seq_req();
    q('INSERT INTO seqs(name,steps,settings,created,updated) VALUES(?,?,?,?,?)', [mb_substr($s['name'] . ' (kopia)', 0, 120), json_encode($s['steps'], JSON_UNESCAPED_UNICODE), json_encode(array_merge($s['settings'], ['start_at' => null])), now(), now()]);
    out(['id' => (int)db()->lastInsertId()]);
}

case 'seq_audience': {
    $aud = (array)arg('audience', []);
    $list = audience_contacts($aud);
    $sid = (int)arg('id', 0); $already = 0;
    if ($sid) { $ex = array_flip(array_map('strtolower', q('SELECT email FROM seq_enr WHERE seq_id=?', [$sid])->fetchAll(PDO::FETCH_COLUMN))); $before = count($list); $list = array_values(array_filter($list, function ($c) use ($ex) { return !isset($ex[strtolower($c['email'])]); })); $already = $before - count($list); }
    $replied = 0;
    foreach ($list as $c) if (q("SELECT 1 FROM seq_enr WHERE email=? AND status='replied'", [$c['email']])->fetchColumn()) $replied++;
    out(['count' => count($list), 'already' => $already, 'replied_before' => $replied, 'sample' => array_map(function ($c) { return ['email' => $c['email'], 'name' => $c['name'], 'company' => $c['company']]; }, array_slice($list, 0, 8))]);
}

case 'seq_add': {
    $s = seq_req();
    if (in_array($s['status'], ['stopped', 'done'], true)) q("UPDATE seqs SET status='paused', updated=? WHERE id=?", [now(), $s['id']]);
    $st = $s['status'] === 'active' ? 'queued' : 'pending';
    $added = 0; $skipped = 0;
    db()->beginTransaction();
    foreach (audience_contacts((array)arg('audience', [])) as $c) { if (seq_enroll((int)$s['id'], $c, $st)) $added++; else $skipped++; }
    db()->commit();
    out(['added' => $added, 'skipped' => $skipped]);
}

case 'seq_enr_action': {
    $s = seq_req();
    $ids = array_map('intval', (array)arg('ids', []));
    $a = (string)arg('do', '');
    if (!$ids) fail('empty');
    $ph = implode(',', array_fill(0, count($ids), '?'));
    $p = array_merge([$s['id']], $ids);
    if ($a === 'remove') q("DELETE FROM seq_enr WHERE seq_id=? AND id IN ($ph) AND last_sent_at IS NULL", $p);
    elseif ($a === 'stop') q("UPDATE seq_enr SET status='stopped', reason='recznie', next_at=NULL WHERE seq_id=? AND id IN ($ph) AND status IN ('pending','queued','active')", $p);
    elseif ($a === 'resume') {
        $st = $s['status'] === 'active' ? 'queued' : 'pending';
        foreach (q("SELECT * FROM seq_enr WHERE seq_id=? AND id IN ($ph) AND status IN ('stopped','replied','finished')", $p)->fetchAll() as $e) {
            if ($e['last_sent_at']) {
                $nx = $e['status'] === 'finished' ? seq_next_step($s, (int)$e['step']) : (int)$e['step'];
                if ($nx < 0 || $nx >= count($s['steps'])) continue;
                q("UPDATE seq_enr SET status='active', step=?, next_at=?, reason='' WHERE id=?", [$nx, seq_now(), $e['id']]);
            }
            else q("UPDATE seq_enr SET status=?, next_at=?, reason='' WHERE id=?", [$st, seq_now(), $e['id']]);
        }
    }
    elseif ($a === 'now') q("UPDATE seq_enr SET next_at=? WHERE seq_id=? AND id IN ($ph) AND status IN ('queued','active')", array_merge([seq_now()], $p));
    else fail('bad');
    out();
}

case 'seq_start': {
    $s = seq_req();
    $err = seq_validate($s);
    if ($err) fail('invalid', 400, ['detail' => implode(' ', $err)]);
    $n = (int)q("SELECT COUNT(*) FROM seq_enr WHERE seq_id=? AND status IN ('pending','queued','active')", [$s['id']])->fetchColumn();
    if (!$n) fail('no_recipients');
    if (!mcfg()['password']) fail('not_configured');
    seq_launch((int)$s['id']);
    out(['stats' => seq_stats((int)$s['id'])]);
}
case 'seq_pause': { $s = seq_req(); q("UPDATE seqs SET status='paused', updated=?, pause_reason='' WHERE id=? AND status='active'", [now(), $s['id']]); out(); }
case 'seq_resume': {
    $s = seq_req();
    if (seq_validate($s)) fail('invalid', 400, ['detail' => implode(' ', seq_validate($s))]);
    q("UPDATE seqs SET status='active', updated=?, pause_reason='' WHERE id=?", [now(), $s['id']]);
    q("UPDATE seq_enr SET status='queued', next_at=? WHERE seq_id=? AND status='pending'", [seq_now(), $s['id']]);
    q("UPDATE seq_enr SET next_at=? WHERE seq_id=? AND status IN ('queued','active') AND next_at IS NULL", [seq_now(), $s['id']]);
    out();
}
case 'seq_stop': {
    $s = seq_req();
    q("UPDATE seqs SET status='stopped', updated=? WHERE id=?", [now(), $s['id']]);
    q("UPDATE seq_enr SET status='stopped', reason='sekwencja_zatrzymana', next_at=NULL WHERE seq_id=? AND status IN ('pending','queued','active')", [$s['id']]);
    out();
}

case 'seq_preview': {
    $s = seq_req();
    $step = max(0, min(count($s['steps']) - 1, (int)arg('step', 0)));
    $v = (string)arg('variant', 'A') === 'B' ? 'B' : 'A';
    $eid = (int)arg('enr', 0);
    $e = $eid ? q('SELECT * FROM seq_enr WHERE id=? AND seq_id=?', [$eid, $s['id']])->fetch() : null;
    if (!$e) {
        $c = q("SELECT * FROM contacts WHERE status='active' ORDER BY id LIMIT 1")->fetch() ?: ['email' => 'jan.kowalski@firma.pl', 'name' => 'Jan Kowalski', 'company' => 'Firma Sp. z o.o.', 'fields' => '{}'];
        $e = ['id' => 0, 'email' => $c['email'], 'name' => $c['name'], 'company' => $c['company'], 'fields' => $c['fields'] ?? '{}', 'token' => 'test'];
    }
    $e['variant'] = $v; $e['step'] = $step;
    if (!$s['steps']) fail('empty');
    $b = seq_build($s, $e, $step, true);
    if ($step > 0 && $s['steps'][$step]['thread'] === 'same') {
        $first = seq_step_content($s['steps'][0], 'A');
        $b['subject'] = 'Re: ' . personalize($first['subject'], seq_rcp($e), false);
        $prevBody = personalize($first['html'], seq_rcp($e));
        $b['html'] = $b['body'] . seq_quote([['at' => seq_now() - 86400 * 3, 'body' => $prevBody]]) . substr($b['html'], strlen($b['body']));
    }
    out(['subject' => $b['subject'], 'html' => seq_wrap_html($b['html']), 'to' => $e['email']]);
}

case 'seq_test': {
    $s = seq_req();
    $to = emails(arg('to', ''));
    if (!$to) fail('email');
    $step = max(0, min(count($s['steps']) - 1, (int)arg('step', 0)));
    if (!$s['steps']) fail('empty');
    if (hourly_left() < 1) fail('limit', 429);
    $c = q("SELECT * FROM contacts WHERE status='active' ORDER BY id LIMIT 1")->fetch() ?: ['email' => $to[0]['email'], 'name' => 'Jan Kowalski', 'company' => 'Firma Sp. z o.o.', 'fields' => '{}'];
    $e = ['id' => 0, 'email' => $c['email'], 'name' => $c['name'], 'company' => $c['company'], 'fields' => $c['fields'] ?? '{}', 'token' => 'test', 'variant' => (string)arg('variant', 'A') === 'B' ? 'B' : 'A', 'step' => $step];
    try { seq_send_step($s, $e, true, $to[0]['email']); } catch (Throwable $ex) { fail('smtp', 502, ['detail' => $ex->getMessage()]); }
    setting_set('sw_test_to', $to[0]['email']);
    out();
}

case 'seq_replies': {
    $cls = (string)arg('cls', 'reply');
    if (!in_array($cls, ['reply', 'auto', 'bounce', 'all'], true)) $cls = 'reply';
    $sql = "SELECT m.*, s.name seq_name, e.email enr_email, e.name enr_name, e.company enr_company, e.status enr_status, f.subject fu_subject FROM seq_msg m LEFT JOIN seqs s ON s.id=m.seq_id LEFT JOIN seq_enr e ON e.id=m.enr_id LEFT JOIN followups f ON f.id=m.fu_id WHERE m.dir='in'";
    $p = [];
    if ($cls !== 'all') { $sql .= ' AND m.cls=?'; $p[] = $cls; }
    if (arg('open', '') === '1') $sql .= ' AND m.handled=0';
    $sql .= ' ORDER BY m.at DESC LIMIT 300';
    $rows = array_map(function ($r) {
        return ['id' => (int)$r['id'], 'cls' => $r['cls'], 'at' => seq_iso((int)$r['at']), 'from' => $r['frm'], 'subject' => $r['subject'], 'body' => $r['body'], 'handled' => (bool)$r['handled'],
            'seq_id' => $r['seq_id'] ? (int)$r['seq_id'] : null, 'seq_name' => $r['seq_name'], 'enr_id' => $r['enr_id'] ? (int)$r['enr_id'] : null, 'name' => $r['enr_name'] ?: '', 'company' => $r['enr_company'] ?: '',
            'fu_id' => $r['fu_id'] ? (int)$r['fu_id'] : null, 'fu_subject' => $r['fu_subject']];
    }, q($sql, $p)->fetchAll());
    $cnt = [];
    foreach (q("SELECT cls, COUNT(*) n, SUM(handled=0) u FROM seq_msg WHERE dir='in' GROUP BY cls")->fetchAll() as $r) $cnt[$r['cls']] = ['n' => (int)$r['n'], 'u' => (int)$r['u']];
    out(['items' => $rows, 'counts' => $cnt]);
}

case 'seq_thread': {
    $eid = (int)arg('enr', 0); $fid = (int)arg('fu', 0);
    if ($eid) {
        $e = q('SELECT * FROM seq_enr WHERE id=?', [$eid])->fetch(); if (!$e) fail('not_found', 404);
        $msgs = q('SELECT * FROM seq_msg WHERE enr_id=? AND test=0 ORDER BY at', [$eid])->fetchAll();
        $last = q("SELECT msg_id FROM seq_msg WHERE enr_id=? AND dir='out' AND msg_id<>'' ORDER BY at DESC LIMIT 1", [$eid])->fetchColumn();
        $refs = implode(' ', array_filter(q("SELECT msg_id FROM seq_msg WHERE enr_id=? AND dir='out' AND msg_id<>'' ORDER BY at", [$eid])->fetchAll(PDO::FETCH_COLUMN)));
        $seq = seq_row((int)$e['seq_id']);
        out(['enr' => seq_enr_pub($e), 'seq' => $seq ? ['id' => (int)$seq['id'], 'name' => $seq['name']] : null, 'in_reply_to' => $last ?: '', 'references' => $refs,
            'msgs' => array_map(function ($m) { return ['dir' => $m['dir'], 'cls' => $m['cls'], 'at' => seq_iso((int)$m['at']), 'subject' => $m['subject'], 'body' => $m['body'], 'step' => $m['step'] !== null ? (int)$m['step'] : null, 'from' => $m['frm'], 'opens' => (int)$m['opens']]; }, $msgs)]);
    }
    if ($fid) {
        $f = q('SELECT * FROM followups WHERE id=?', [$fid])->fetch(); if (!$f) fail('not_found', 404);
        $msgs = [['dir' => 'out', 'cls' => '', 'at' => seq_iso((int)$f['sent_at']), 'subject' => $f['subject'], 'body' => $f['orig_html'], 'step' => 0, 'from' => '']];
        if ($f['status'] === 'sent' || ($f['status'] === 'replied' && $f['fu_msg_id'])) $msgs[] = ['dir' => 'out', 'cls' => 'fu', 'at' => seq_iso((int)$f['done_at']), 'subject' => 'Re: ' . $f['subject'], 'body' => $f['html'], 'step' => 1, 'from' => ''];
        foreach (q('SELECT * FROM seq_msg WHERE fu_id=? ORDER BY at', [$fid])->fetchAll() as $m) $msgs[] = ['dir' => 'in', 'cls' => $m['cls'], 'at' => seq_iso((int)$m['at']), 'subject' => $m['subject'], 'body' => $m['body'], 'step' => null, 'from' => $m['frm']];
        out(['fu' => seq_fu_pub($f), 'in_reply_to' => $f['fu_msg_id'] ?: $f['msg_id'], 'references' => trim($f['refs'] . ' ' . $f['msg_id'] . ' ' . $f['fu_msg_id']), 'msgs' => $msgs]);
    }
    fail('bad');
}

case 'seq_handled': {
    $ids = array_map('intval', (array)arg('ids', []));
    $v = arg('v', true) ? 1 : 0;
    if ($ids) q('UPDATE seq_msg SET handled=? WHERE id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')', array_merge([$v], $ids));
    out();
}

case 'seq_engine': {
    $lock = fopen(sys_get_temp_dir() . '/sienicki-mail-worker.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) fail('busy', 409);
    try { $info = seq_tick(25); } finally { flock($lock, LOCK_UN); fclose($lock); }
    out(['info' => $info]);
}
case 'seq_brake': { setting_set('seq_brake', (bool)arg('on', false)); out(['brake' => (bool)setting('seq_brake', false)]); }

case 'fu_list': {
    $st = (string)arg('status', '');
    $sql = 'SELECT * FROM followups'; $p = [];
    if ($st !== '') { $sql .= ' WHERE status=?'; $p[] = $st; }
    $sql .= " ORDER BY CASE status WHEN 'scheduled' THEN 0 ELSE 1 END, CASE status WHEN 'scheduled' THEN due_at ELSE -COALESCE(done_at,sent_at) END LIMIT 400";
    $cnt = [];
    foreach (q('SELECT status, COUNT(*) n FROM followups GROUP BY status')->fetchAll() as $r) $cnt[$r['status']] = (int)$r['n'];
    out(['items' => array_map('seq_fu_pub', q($sql, $p)->fetchAll()), 'counts' => $cnt, 'default' => seq_fu_default()]);
}
case 'fu_cancel': { q("UPDATE followups SET status='cancelled', done_at=?, note=? WHERE id=? AND status='scheduled'", [seq_now(), 'Anulowane ręcznie', (int)arg('id', 0)]); out(); }
case 'fu_restore': {
    $f = q('SELECT * FROM followups WHERE id=?', [(int)arg('id', 0)])->fetch(); if (!$f) fail('not_found', 404);
    $due = max(seq_now() + 300, (int)$f['due_at']);
    q("UPDATE followups SET status='scheduled', done_at=NULL, note='', due_at=? WHERE id=? AND status IN ('cancelled','failed')", [$due, $f['id']]);
    out();
}
case 'fu_save': {
    $f = q("SELECT * FROM followups WHERE id=? AND status='scheduled'", [(int)arg('id', 0)])->fetch(); if (!$f) fail('not_found', 404);
    $days = max(1, min(60, (int)arg('days', $f['days']))); $bus = (bool)arg('business', (bool)$f['business']);
    $html = (string)arg('html', $f['html']); if (trim(strip_tags($html)) === '') fail('empty');
    $due = seq_fit(seq_settings([]), seq_add_delay((int)$f['sent_at'], $days, $bus));
    if ($due < seq_now()) $due = seq_now() + 60;
    q('UPDATE followups SET days=?, business=?, html=?, due_at=? WHERE id=?', [$days, $bus ? 1 : 0, $html, $due, $f['id']]);
    out(['due_at' => seq_iso($due)]);
}
case 'fu_send_now': {
    $f = q("SELECT * FROM followups WHERE id=? AND status='scheduled'", [(int)arg('id', 0)])->fetch(); if (!$f) fail('not_found', 404);
    if (hourly_left() < 1) fail('limit', 429);
    try { $mid = seq_followup_send($f); } catch (Throwable $ex) { fail('smtp', 502, ['detail' => $ex->getMessage()]); }
    q("UPDATE followups SET status='sent', done_at=?, fu_msg_id=?, note='Wysłane ręcznie' WHERE id=?", [seq_now(), $mid, $f['id']]);
    out();
}
case 'fu_delete': { q("DELETE FROM followups WHERE id=? AND status<>'scheduled'", [(int)arg('id', 0)]); q('DELETE FROM seq_msg WHERE fu_id=?', [(int)arg('id', 0)]); out(); }
case 'fu_default_save': {
    $d = ['days' => max(1, min(60, (int)arg('days', 5))), 'business' => (bool)arg('business', true), 'html' => (string)arg('html', '')];
    if (trim(strip_tags($d['html'])) === '') fail('empty');
    setting_set('fu_default', $d); out(['default' => seq_fu_default()]);
}

case 'seq_counts': {
    out(['replies' => (int)q("SELECT COUNT(*) FROM seq_msg WHERE dir='in' AND cls='reply' AND handled=0")->fetchColumn(),
        'fu' => (int)q("SELECT COUNT(*) FROM followups WHERE status='scheduled'")->fetchColumn(),
        'active' => (int)q("SELECT COUNT(*) FROM seqs WHERE status='active'")->fetchColumn(), 'fu_default' => seq_fu_default()]);
}

default: fail('unknown_action', 404);
}
