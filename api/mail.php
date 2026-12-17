<?php

declare(strict_types=1);
require __DIR__ . '/mail-lib.php';

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('sw_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

function out(array $d = [], int $code = 200): void { header('Content-Type: application/json; charset=utf-8'); http_response_code($code); echo json_encode(['ok' => $code < 400] + $d, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function fail(string $e, int $code = 400, array $extra = []): void { out(['ok' => false, 'error' => $e] + $extra, $code); }
function body(): array { static $b = null; if ($b === null) { $b = json_decode((string)file_get_contents('php://input'), true); if (!is_array($b)) $b = []; } return $b; }
function arg(string $k, $def = null) { $b = body(); return $b[$k] ?? ($_GET[$k] ?? ($_POST[$k] ?? $def)); }
function emails($v): array {
    $list = is_array($v) ? $v : preg_split('/[,;\n]+/', (string)$v);
    $out = [];
    foreach ($list as $x) {
        $name = ''; $mail = is_array($x) ? ($x['email'] ?? '') : trim((string)$x);
        if (is_array($x)) $name = (string)($x['name'] ?? '');
        elseif (preg_match('/^(.*)<([^>]+)>$/', $mail, $m)) { $name = trim($m[1], " \"'"); $mail = $m[2]; }
        $mail = strtolower(trim($mail));
        if ($mail !== '' && filter_var($mail, FILTER_VALIDATE_EMAIL)) $out[$mail] = ['email' => $mail, 'name' => $name];
    }
    return array_values($out);
}

$action = (string)($_GET['action'] ?? '');
if (empty($_SESSION['user'])) fail('login', 401);
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
if ($action === 'crm' && (string)($_GET['a'] ?? '') === 'session') { header('Content-Type: application/json; charset=utf-8'); echo json_encode(['logged' => true, 'csrf' => $_SESSION['csrf'], 'name' => ucfirst((string)$_SESSION['user'])]); exit; }
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !hash_equals((string)$_SESSION['csrf'], (string)($_SERVER['HTTP_X_CSRF'] ?? ''))) fail('csrf', 403);
session_write_close();

$c = mcfg();
$configured = $c['email'] !== '' && $c['password'] !== '';

if ($action === 'crm') { require __DIR__ . '/lib/crm/api.php'; crm_api_run((string)($_GET['a'] ?? ''), json_decode((string)file_get_contents('php://input'), true) ?: [], ucfirst((string)($_SESSION['user'] ?? 'Patryk'))); }
if (strpos($action, 'seq_') === 0 || strpos($action, 'fu_') === 0) { try { require __DIR__ . '/seq-api.php'; } catch (Throwable $e) { fail('server', 500, ['detail' => $e->getMessage()]); } }

try {
switch ($action) {

case 'boot': {
    $folders = []; $imapErr = null;
    if ($configured && imap_ok()) {
        try {
            $roles = folder_roles();
            $imap = imap_conn('INBOX');
            $order = ['inbox' => 'Odebrane', 'sent' => 'Wysłane', 'drafts' => 'Szkice', 'junk' => 'Spam', 'trash' => 'Kosz'];
            $used = [];
            foreach ($order as $role => $label) {
                if (empty($roles[$role])) continue;
                $st = @imap_status($imap, mbox_ref(imap_utf7_encode($roles[$role])), SA_UNSEEN | SA_MESSAGES);
                $folders[] = ['id' => $roles[$role], 'role' => $role, 'label' => $label, 'unread' => $st ? (int)$st->unseen : 0, 'total' => $st ? (int)$st->messages : 0];
                $used[] = $roles[$role];
            }
            foreach ($roles['_all'] as $n) if (!in_array($n, $used, true)) {
                $st = @imap_status($imap, mbox_ref(imap_utf7_encode($n)), SA_UNSEEN | SA_MESSAGES);
                $folders[] = ['id' => $n, 'role' => 'custom', 'label' => preg_replace('/^(INBOX[.\/])+/i', '', $n), 'unread' => $st ? (int)$st->unseen : 0, 'total' => $st ? (int)$st->messages : 0];
            }
            imap_errors();
        } catch (Throwable $e) { $imapErr = $e->getMessage(); }
    }
    out([
        'email' => $c['email'], 'configured' => $configured, 'imap' => imap_ok(), 'imap_error' => $imapErr,
        'folders' => $folders, 'prefs' => prefs(),
        'signatures' => q('SELECT * FROM signatures ORDER BY is_default DESC, id')->fetchAll(),
        'limit' => ['used' => sent_last_hour(), 'max' => (int)prefs()['hourly_limit']],
        'contacts' => (int)q('SELECT COUNT(*) FROM contacts')->fetchColumn(),
        'tags' => all_tags(),
        'csrf' => $_SESSION['csrf'],
    ]);
}

case 'list': {
    $folder = (string)arg('folder', 'INBOX'); $page = max(1, (int)arg('page', 1)); $per = 40;
    $qstr = trim((string)arg('q', '')); $filter = (string)arg('filter', '');
    $imap = imap_conn($folder);
    $flag = $filter === 'unread' ? ' UNSEEN' : ($filter === 'flagged' ? ' FLAGGED' : '');
    if ($qstr !== '') {
        $s = str_replace(['"', '\\'], '', $qstr); $set = [];
        foreach (['SUBJECT', 'FROM', 'TO', 'CC'] as $k) {
            $r = @imap_sort($imap, SORTARRIVAL, true, SE_UID, $k . ' "' . $s . '"' . $flag, 'UTF-8');
            if ($r === false) $r = @imap_sort($imap, SORTARRIVAL, true, SE_UID, $k . ' "' . $s . '"' . $flag);
            foreach ((array)$r as $u) $set[(int)$u] = true;
        }
        $uids = array_keys($set); rsort($uids, SORT_NUMERIC);
    } else {
        $uids = @imap_sort($imap, SORTARRIVAL, true, SE_UID, $flag === '' ? 'ALL' : trim($flag), 'UTF-8') ?: [];
    }
    imap_errors();
    $total = count($uids);
    $slice = array_slice($uids, ($page - 1) * $per, $per);
    $items = [];
    if ($slice) {
        $ov = imap_fetch_overview($imap, implode(',', $slice), FT_UID) ?: [];
        $byUid = []; foreach ($ov as $o) $byUid[(int)$o->uid] = $o;
        foreach ($slice as $u) {
            $o = $byUid[$u] ?? null; if (!$o) continue;
            $from = addr_list(imap_rfc822_parse_adrlist($o->from ?? '', 'localhost'))[0] ?? ['name' => dec_hdr($o->from ?? ''), 'email' => ''];
            $to = addr_list(imap_rfc822_parse_adrlist($o->to ?? '', 'localhost'));
            $items[] = ['uid' => (int)$o->uid, 'subject' => dec_hdr($o->subject ?? '') ?: '(bez tematu)', 'from' => $from, 'to' => $to,
                'date' => isset($o->udate) ? date('c', (int)$o->udate) : '', 'seen' => (bool)$o->seen, 'flagged' => (bool)$o->flagged,
                'answered' => (bool)$o->answered, 'size' => (int)($o->size ?? 0)];
        }
    }
    imap_errors();
    out(['items' => $items, 'total' => $total, 'page' => $page, 'pages' => max(1, (int)ceil($total / $per))]);
}

case 'read': {
    $m = read_message((string)arg('folder', 'INBOX'), (int)arg('uid'));
    $known = q('SELECT id,name,tags,status FROM contacts WHERE email=?', [$m['from'][0]['email'] ?? ''])->fetch();
    out(['message' => $m, 'contact' => $known ?: null]);
}

case 'att': {
    $folder = (string)arg('folder', 'INBOX'); $uid = (int)arg('uid'); $part = preg_replace('/[^0-9.]/', '', (string)arg('part'));
    $imap = imap_conn($folder);
    $st = imap_fetchstructure($imap, $uid, FT_UID);
    $parts = []; walk_parts($st, '', $parts);
    foreach ($parts as $p) if ($p['part'] === $part) {
        $data = part_body($imap, $uid, $p);
        $name = $p['name'] ?: 'zalacznik-' . $part;
        $inline = arg('view') && preg_match('~^(image/(png|jpe?g|gif|webp)|application/pdf)$~', $p['mime']);
        header('Content-Type: ' . ($inline ? $p['mime'] : 'application/octet-stream'));
        header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . "; filename*=UTF-8''" . rawurlencode($name));
        header('Content-Length: ' . strlen($data));
        header("Content-Security-Policy: default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox");
        echo $data; exit;
    }
    fail('not_found', 404);
}

case 'flag': {
    $folder = (string)arg('folder', 'INBOX'); $uids = array_map('intval', (array)arg('uids', []));
    $flag = ['seen' => '\\Seen', 'flagged' => '\\Flagged'][(string)arg('flag')] ?? null;
    if (!$flag || !$uids) fail('invalid');
    $imap = imap_conn($folder);
    arg('value') ? imap_setflag_full($imap, implode(',', $uids), $flag, ST_UID) : imap_clearflag_full($imap, implode(',', $uids), $flag, ST_UID);
    imap_errors(); out();
}

case 'move': {
    $folder = (string)arg('folder', 'INBOX'); $uids = array_map('intval', (array)arg('uids', [])); $to = (string)arg('to');
    if (!$uids) fail('invalid');
    $roles = folder_roles(); $imap = imap_conn($folder);
    if ($to === 'trash' && $folder === ($roles['trash'] ?? '')) {
        imap_delete($imap, implode(',', $uids), FT_UID); imap_expunge($imap);
    } else {
        $dest = in_array($to, ['inbox', 'sent', 'drafts', 'junk', 'trash'], true) ? ($roles[$to] ?? ensure_folder($to, ucfirst($to))) : $to;
        if (!in_array($dest, $roles['_all'], true) && $dest !== 'INBOX') fail('folder');
        if (!imap_mail_move($imap, implode(',', $uids), imap_utf7_encode($dest), CP_UID)) fail('move: ' . imap_last_error());
        imap_expunge($imap);
    }
    imap_errors(); out();
}

case 'send': case 'draft': {
    $to = emails(arg('to', [])); $cc = emails(arg('cc', [])); $bcc = emails(arg('bcc', []));
    $subject = trim((string)arg('subject', '')); $html = (string)arg('html', '');
    if ($action === 'send') {
        if (!$to && !$cc && !$bcc) fail('no_recipients');
        $n = count($to) + count($cc) + count($bcc);
        if ($n > hourly_left()) fail('limit', 429, ['left' => hourly_left()]);
    }
    $m = mailer();
    foreach ($to as $a) $m->addAddress($a['email'], $a['name']);
    foreach ($cc as $a) $m->addCC($a['email'], $a['name']);
    foreach ($bcc as $a) $m->addBCC($a['email'], $a['name']);
    $m->Subject = $subject;
    $doc = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1d2133">' . $html . '</body></html>';
    $m->isHTML(true); $m->Body = $doc; $m->AltBody = html_to_text($html);
    if ($irt = (string)arg('in_reply_to', '')) { $m->addCustomHeader('In-Reply-To', $irt); $m->addCustomHeader('References', trim((string)arg('references', '') . ' ' . $irt)); }
    foreach ((array)arg('attachments', []) as $a) {
        $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($a['id'] ?? ''));
        $f = att_dir() . '/' . $id;
        if ($id !== '' && is_file($f)) $m->addAttachment($f, (string)($a['name'] ?? 'plik'));
    }
    if ($action === 'draft') {
        $m->preSend();
        $folderD = ensure_folder('drafts', 'Drafts');
        $imap = imap_conn('INBOX');
        if ($old = (int)arg('draft_uid', 0)) { $di = imap_conn($folderD); @imap_delete($di, (string)$old, FT_UID); @imap_expunge($di); }
        imap_append($imap, mbox_ref(imap_utf7_encode($folderD)), $m->getSentMIMEMessage(), '\\Seen \\Draft');
        imap_errors(); out();
    }
    $m->send();
    for ($i = 0; $i < count($to) + count($cc) + count($bcc); $i++) log_send('mail');
    $fu = arg('followup', null);
    if (is_array($fu) && !empty($fu['on']) && ($to || $cc)) { try { require_once __DIR__ . '/seq-lib.php'; seq_followup_add($fu, $to, $cc, $subject, $m->getLastMessageID(), trim((string)arg('references', '') . ' ' . (string)arg('in_reply_to', '')), $html); } catch (Throwable $e) {} }

    try {
        $sent = ensure_folder('sent', 'Sent');
        imap_append(imap_conn('INBOX'), mbox_ref(imap_utf7_encode($sent)), $m->getSentMIMEMessage(), '\\Seen');
        if (($rf = (string)arg('reply_folder', '')) && ($ru = (int)arg('reply_uid', 0))) imap_setflag_full(imap_conn($rf), (string)$ru, '\\Answered', ST_UID);
        if ($du = (int)arg('draft_uid', 0)) { $di = imap_conn(ensure_folder('drafts', 'Drafts')); @imap_delete($di, (string)$du, FT_UID); @imap_expunge($di); }
        imap_errors();
    } catch (Throwable $e) {  }
    foreach ((array)arg('attachments', []) as $a) { $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($a['id'] ?? '')); if ($id !== '') @unlink(att_dir() . '/' . $id); }
    att_clean();
    out(['left' => hourly_left()]);
}

case 'upload': {
    $f = $_FILES['file'] ?? null;
    if (!$f || $f['error'] !== UPLOAD_ERR_OK) fail('upload');
    $kind = (string)($_POST['kind'] ?? 'att');
    if ($kind === 'img') {
        if ($f['size'] > 8 * 1024 * 1024) fail('too_big');
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
        $ext = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp', 'image/gif' => 'gif'][$mime] ?? null;
        if (!$ext || !@getimagesize($f['tmp_name'])) fail('type');
        $dir = $c['img_dir']; if (!is_dir($dir)) @mkdir($dir, 0755, true);
        $name = date('Ymd') . '-' . bin2hex(random_bytes(5)) . '.' . $ext;
        if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) fail('write', 500);
        @chmod("$dir/$name", 0644);
        [$w, $h] = getimagesize("$dir/$name");
        out(['url' => rtrim($c['base_url'], '/') . $c['img_url'] . '/' . $name, 'w' => $w, 'h' => $h]);
    }
    if ($f['size'] > 20 * 1024 * 1024) fail('too_big');
    $id = bin2hex(random_bytes(12));
    if (!move_uploaded_file($f['tmp_name'], att_dir() . '/' . $id)) fail('write', 500);
    out(['id' => $id, 'name' => mb_substr(basename((string)$f['name']), 0, 150), 'size' => (int)$f['size']]);
}

case 'images': {
    $dir = $c['img_dir']; $list = [];
    foreach (glob("$dir/*.{png,jpg,jpeg,webp,gif}", GLOB_BRACE) ?: [] as $f) $list[] = ['url' => rtrim($c['base_url'], '/') . $c['img_url'] . '/' . basename($f), 't' => filemtime($f)];
    usort($list, fn($a, $b) => $b['t'] <=> $a['t']);
    out(['images' => array_slice($list, 0, 120)]);
}

case 'contacts': out(['contacts' => q('SELECT * FROM contacts ORDER BY COALESCE(updated,created) DESC')->fetchAll(), 'tags' => all_tags(), 'fields' => field_catalog()]);
case 'fields': out(['fields' => field_catalog()]);

case 'contact_save': {
    $d = (array)arg('contact', []);
    $email = strtolower(trim((string)($d['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('email');
    $f = ['name' => mb_substr(trim((string)($d['name'] ?? '')), 0, 120), 'company' => mb_substr(trim((string)($d['company'] ?? '')), 0, 120),
          'tags' => norm_tags($d['tags'] ?? ''), 'status' => in_array($d['status'] ?? '', ['active', 'unsubscribed', 'bounced'], true) ? $d['status'] : 'active',
          'consent' => mb_substr(trim((string)($d['consent'] ?? '')), 0, 300), 'notes' => mb_substr((string)($d['notes'] ?? ''), 0, 4000)];
    $fields = array_key_exists('fields', $d) ? json_encode(clean_fields($d['fields']) ?: new stdClass, JSON_UNESCAPED_UNICODE) : null;
    $id = (int)($d['id'] ?? 0);
    $dup = q('SELECT id FROM contacts WHERE email=?', [$email])->fetchColumn();
    if ($dup && (int)$dup !== $id) fail('exists');
    if ($id) {
        q('UPDATE contacts SET email=?,name=?,company=?,tags=?,status=?,consent=?,notes=?,updated=? WHERE id=?', [$email, $f['name'], $f['company'], $f['tags'], $f['status'], $f['consent'], $f['notes'], now(), $id]);
        if ($fields !== null) q('UPDATE contacts SET fields=? WHERE id=?', [$fields, $id]);
    } else { q('INSERT INTO contacts(email,name,company,tags,status,consent,notes,created,updated,fields) VALUES(?,?,?,?,?,?,?,?,?,?)', [$email, $f['name'], $f['company'], $f['tags'], $f['status'], $f['consent'] ?: 'dodany ręcznie ' . date('Y-m-d'), $f['notes'], now(), now(), $fields ?? '{}']); $id = (int)db()->lastInsertId(); }
    out(['contact' => q('SELECT * FROM contacts WHERE id=?', [$id])->fetch()]);
}

case 'contacts_delete': {
    $ids = array_map('intval', (array)arg('ids', []));
    if ($ids) q('DELETE FROM contacts WHERE id IN (' . implode(',', $ids) . ')');
    out();
}

case 'contacts_tag': {
    $ids = array_map('intval', (array)arg('ids', [])); $tag = norm_tags((string)arg('tag', '')); $op = (string)arg('op', 'add');
    if (!$ids || $tag === '') fail('invalid');
    foreach (q('SELECT id,tags FROM contacts WHERE id IN (' . implode(',', $ids) . ')')->fetchAll() as $r) {
        $t = array_filter(explode(',', $r['tags']));
        $t = $op === 'add' ? array_unique(array_merge($t, explode(',', $tag))) : array_diff($t, explode(',', $tag));
        q('UPDATE contacts SET tags=?,updated=? WHERE id=?', [implode(',', $t), now(), $r['id']]);
    }
    out();
}

case 'contacts_status': {
    $ids = array_map('intval', (array)arg('ids', [])); $st = (string)arg('status');
    if (!$ids || !in_array($st, ['active', 'unsubscribed', 'bounced'], true)) fail('invalid');
    q('UPDATE contacts SET status=?,updated=? WHERE id IN (' . implode(',', $ids) . ')', [$st, now()]);
    out();
}

case 'contacts_import': {
    $rows = (array)arg('rows', []); $tags = norm_tags((string)arg('tags', '')); $consent = trim((string)arg('consent', '')); $update = (bool)arg('update', false);
    if (count($rows) > 20000) fail('too_many');
    $labels = field_labels();
    foreach ((array)arg('labels', []) as $k => $l) { $k = field_key((string)$k); if ($k !== '' && !in_array($k, ['email', 'firma', 'nazwa'], true)) $labels[$k] = mb_substr(trim((string)$l), 0, 60) ?: $k; }
    setting_set('field_labels', $labels);
    $add = 0; $upd = 0; $skip = 0; $bad = 0;
    db()->beginTransaction();
    foreach ($rows as $r) {
        $email = strtolower(trim((string)($r['email'] ?? '')));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { $bad++; continue; }
        $ex = q('SELECT id,tags,status,fields FROM contacts WHERE email=?', [$email])->fetch();
        $nf = clean_fields($r['fields'] ?? []);
        $rt = norm_tags(trim(($r['tags'] ?? '') . ',' . $tags, ','));
        if ($ex) {
            if (!$update) { $skip++; continue; }
            $t = implode(',', array_unique(array_filter(array_merge(explode(',', $ex['tags']), explode(',', $rt)))));
            $mf = array_merge(contact_fields($ex), array_filter($nf, fn($v) => $v !== ''));
            q('UPDATE contacts SET name=COALESCE(NULLIF(?,\'\'),name), company=COALESCE(NULLIF(?,\'\'),company), tags=?, fields=?, updated=? WHERE id=?', [trim((string)($r['name'] ?? '')), trim((string)($r['company'] ?? '')), $t, json_encode($mf ?: new stdClass, JSON_UNESCAPED_UNICODE), now(), $ex['id']]);
            $upd++;
        } else {
            q('INSERT INTO contacts(email,name,company,tags,status,consent,created,updated,fields) VALUES(?,?,?,?,?,?,?,?,?)',
              [$email, mb_substr(trim((string)($r['name'] ?? '')), 0, 120), mb_substr(trim((string)($r['company'] ?? '')), 0, 120), $rt, 'active', $consent ?: 'import ' . date('Y-m-d'), now(), now(), json_encode($nf ?: new stdClass, JSON_UNESCAPED_UNICODE)]);
            $add++;
        }
    }
    db()->commit();
    out(['added' => $add, 'updated' => $upd, 'skipped' => $skip, 'invalid' => $bad]);
}

case 'sig_save': {
    $d = (array)arg('signature', []);
    $html = (string)($d['html'] ?? ''); $name = mb_substr(trim((string)($d['name'] ?? 'Podpis')), 0, 60) ?: 'Podpis';
    $id = (int)($d['id'] ?? 0); $def = !empty($d['is_default']);
    if ($def) q('UPDATE signatures SET is_default=0');
    if ($id) q('UPDATE signatures SET name=?,html=?,is_default=?,updated=? WHERE id=?', [$name, $html, (int)$def, now(), $id]);
    else { q('INSERT INTO signatures(name,html,is_default,updated) VALUES(?,?,?,?)', [$name, $html, (int)$def, now()]); $id = (int)db()->lastInsertId(); }
    if (!q('SELECT COUNT(*) FROM signatures WHERE is_default=1')->fetchColumn()) q('UPDATE signatures SET is_default=1 WHERE id=?', [$id]);
    out(['signatures' => q('SELECT * FROM signatures ORDER BY is_default DESC, id')->fetchAll()]);
}
case 'sig_delete': {
    q('DELETE FROM signatures WHERE id=?', [(int)arg('id')]);
    if (!q('SELECT COUNT(*) FROM signatures WHERE is_default=1')->fetchColumn()) q('UPDATE signatures SET is_default=1 WHERE id=(SELECT MIN(id) FROM signatures)');
    out(['signatures' => q('SELECT * FROM signatures ORDER BY is_default DESC, id')->fetchAll()]);
}

case 'templates': out(['templates' => q('SELECT * FROM templates ORDER BY updated DESC')->fetchAll()]);
case 'tpl_save': {
    $d = (array)arg('template', []); $id = (int)($d['id'] ?? 0);
    $vals = [mb_substr(trim((string)($d['name'] ?? 'Szablon')), 0, 80), (string)($d['subject'] ?? ''), (string)($d['preheader'] ?? ''), json_encode($d['design'] ?? [], JSON_UNESCAPED_UNICODE), now()];
    if ($id) q('UPDATE templates SET name=?,subject=?,preheader=?,design=?,updated=? WHERE id=?', array_merge($vals, [$id]));
    else { q('INSERT INTO templates(name,subject,preheader,design,updated) VALUES(?,?,?,?,?)', $vals); $id = (int)db()->lastInsertId(); }
    out(['id' => $id]);
}
case 'tpl_delete': q('DELETE FROM templates WHERE id=?', [(int)arg('id')]); out();

case 'campaigns': {
    $rows = q('SELECT c.id,c.name,c.subject,c.status,c.scheduled_at,c.created,c.updated,c.started_at,c.finished_at,c.total,
        (SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.status=\'sent\') sent,
        (SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.status=\'failed\') failed,
        (SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.opens>0) opened,
        (SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.clicks>0) clicked,
        (SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.unsub_at IS NOT NULL) unsubs
        FROM campaigns c ORDER BY c.id DESC')->fetchAll();
    out(['campaigns' => $rows, 'limit' => ['used' => sent_last_hour(), 'max' => (int)prefs()['hourly_limit']]]);
}
case 'camp_get': {
    $id = (int)arg('id');
    $camp = q('SELECT * FROM campaigns WHERE id=?', [$id])->fetch(); if (!$camp) fail('not_found', 404);
    $camp['design'] = json_decode((string)$camp['design'], true); $camp['audience'] = json_decode((string)$camp['audience'], true);
    $camp['links'] = json_decode((string)$camp['links'], true) ?: [];
    $rcp = q('SELECT id,email,name,status,error,sent_at,opened_at,opens,clicked_at,clicks,unsub_at FROM recipients WHERE campaign_id=? ORDER BY id', [$id])->fetchAll();
    $lc = q('SELECT k.link, COUNT(*) n, COUNT(DISTINCT k.recipient_id) u FROM clicks k JOIN recipients r ON r.id=k.recipient_id WHERE r.campaign_id=? GROUP BY k.link', [$id])->fetchAll();
    $timeline = q("SELECT substr(opened_at,1,13) h, COUNT(*) n FROM recipients WHERE campaign_id=? AND opened_at IS NOT NULL GROUP BY h ORDER BY h", [$id])->fetchAll();
    out(['campaign' => $camp, 'recipients' => $rcp, 'links' => $lc, 'timeline' => $timeline, 'limit' => ['used' => sent_last_hour(), 'max' => (int)prefs()['hourly_limit']]]);
}
case 'camp_save': {
    $d = (array)arg('campaign', []); $id = (int)($d['id'] ?? 0);
    if ($id) { $st = q('SELECT status FROM campaigns WHERE id=?', [$id])->fetchColumn(); if ($st && !in_array($st, ['draft', 'scheduled'], true)) fail('locked'); }
    $vals = [mb_substr(trim((string)($d['name'] ?? '')), 0, 120) ?: 'Kampania ' . date('d.m.Y'), mb_substr((string)($d['subject'] ?? ''), 0, 200), mb_substr((string)($d['preheader'] ?? ''), 0, 200),
             mb_substr((string)($d['from_name'] ?? ''), 0, 80), json_encode($d['design'] ?? [], JSON_UNESCAPED_UNICODE), json_encode($d['audience'] ?? ['mode' => 'all'], JSON_UNESCAPED_UNICODE),
             !empty($d['track_opens']) ? 1 : 0, !empty($d['track_clicks']) ? 1 : 0, now()];
    if ($id) q('UPDATE campaigns SET name=?,subject=?,preheader=?,from_name=?,design=?,audience=?,track_opens=?,track_clicks=?,updated=?,status=\'draft\',scheduled_at=NULL WHERE id=?', array_merge($vals, [$id]));
    else { q('INSERT INTO campaigns(name,subject,preheader,from_name,design,audience,track_opens,track_clicks,updated,created,status) VALUES(?,?,?,?,?,?,?,?,?,?,\'draft\')', array_merge($vals, [now()])); $id = (int)db()->lastInsertId(); }
    out(['id' => $id]);
}
case 'camp_delete': {
    $id = (int)arg('id');
    q('DELETE FROM clicks WHERE recipient_id IN (SELECT id FROM recipients WHERE campaign_id=?)', [$id]);
    q('DELETE FROM recipients WHERE campaign_id=?', [$id]); q('DELETE FROM campaigns WHERE id=?', [$id]); out();
}
case 'camp_duplicate': {
    $c0 = q('SELECT * FROM campaigns WHERE id=?', [(int)arg('id')])->fetch(); if (!$c0) fail('not_found', 404);
    q('INSERT INTO campaigns(name,subject,preheader,from_name,design,audience,track_opens,track_clicks,created,updated,status) VALUES(?,?,?,?,?,?,?,?,?,?,\'draft\')',
      [$c0['name'] . ' (kopia)', $c0['subject'], $c0['preheader'], $c0['from_name'], $c0['design'], $c0['audience'], $c0['track_opens'], $c0['track_clicks'], now(), now()]);
    out(['id' => (int)db()->lastInsertId()]);
}
case 'preview': {
    $d = (array)arg('campaign', []);
    $sample = pick_contact((int)arg('contact_id', 0), (array)($d['audience'] ?? ['mode' => 'all']));
    $camp = ['id' => 0, 'subject' => (string)($d['subject'] ?? ''), 'preheader' => (string)($d['preheader'] ?? ''), 'design' => json_encode($d['design'] ?? []), 'track_opens' => 0, 'track_clicks' => 0, 'links' => '[]'];
    out(['html' => campaign_html($camp, $sample + ['token' => 'podglad'], true), 'sample' => ['id' => (int)($sample['id'] ?? 0), 'email' => $sample['email'], 'name' => $sample['name'] ?? ''],
         'subject' => personalize((string)($d['subject'] ?? ''), $sample, false), 'preheader' => personalize((string)($d['preheader'] ?? ''), $sample, false)]);
}
case 'audience': {
    $list = audience_contacts((array)arg('audience', ['mode' => 'all']));
    out(['count' => count($list), 'sample' => array_map(fn($c) => ['email' => $c['email'], 'name' => $c['name']], array_slice($list, 0, 8)),
         'active' => (int)q("SELECT COUNT(*) FROM contacts WHERE status='active'")->fetchColumn(),
         'people' => arg('people', false) ? array_map(fn($c) => ['id' => (int)$c['id'], 'email' => $c['email'], 'name' => $c['name']], array_slice($list, 0, 1000)) : null]);
}
case 'var_check': {
    $d = (array)arg('campaign', []);
    $list = audience_contacts((array)($d['audience'] ?? ['mode' => 'all']));
    $sig = q('SELECT html FROM signatures WHERE is_default=1 LIMIT 1')->fetchColumn() ?: '';
    $body = render_design((array)($d['design'] ?? []), ['signature' => $sig]);
    $where = ['subject' => used_vars((string)($d['subject'] ?? '')), 'preheader' => used_vars((string)($d['preheader'] ?? '')), 'body' => used_vars($body)];
    $vars = []; $labels = field_labels() + CORE_VARS; $known = known_keys();
    foreach ($where as $place => $vs) foreach ($vs as $k => $v) {
        if (!isset($vars[$k])) $vars[$k] = $v + ['label' => $labels[$k] ?? $k, 'places' => [], 'unknown' => !isset($known[$k])];
        else $vars[$k]['all_fallback'] = $vars[$k]['all_fallback'] && $v['all_fallback'];
        $vars[$k]['places'][] = $place;
    }
    foreach ($vars as $k => &$v) {
        $v['empty'] = 0; $v['examples'] = [];
        if ($v['unknown']) { $v['empty'] = count($list); continue; }
        foreach ($list as $ct) {
            if ((string)(merge_map($ct)[$k] ?? '') !== '') continue;
            $v['empty']++;
            if (count($v['examples']) < 5) $v['examples'][] = $ct['email'];
        }
    }
    unset($v);
    out(['total' => count($list), 'vars' => array_values($vars)]);
}
case 'camp_test': {
    $d = (array)arg('campaign', []); $to = emails(arg('to', ''));
    if (!$to) fail('email');
    if (count($to) > hourly_left()) fail('limit', 429);
    $camp = ['id' => (int)($d['id'] ?? 0), 'subject' => (string)($d['subject'] ?? ''), 'preheader' => (string)($d['preheader'] ?? ''), 'from_name' => (string)($d['from_name'] ?? ''),
             'design' => json_encode($d['design'] ?? []), 'track_opens' => 0, 'track_clicks' => 0, 'links' => '[]'];
    $sample = pick_contact((int)arg('contact_id', 0), (array)($d['audience'] ?? ['mode' => 'all']));
    foreach (array_slice($to, 0, 5) as $a) send_campaign_mail($camp, ['email' => $a['email']] + $sample, true);
    out(['left' => hourly_left()]);
}
case 'camp_start': {
    $id = (int)arg('id'); $when = trim((string)arg('when', ''));
    $camp = q('SELECT * FROM campaigns WHERE id=?', [$id])->fetch(); if (!$camp) fail('not_found', 404);
    if (!in_array($camp['status'], ['draft', 'scheduled'], true)) fail('locked');
    if (trim((string)$camp['subject']) === '') fail('subject');
    $list = audience_contacts(json_decode((string)$camp['audience'], true) ?: ['mode' => 'all']);
    if (!$list) fail('no_recipients');
    $ts = $when !== '' ? strtotime($when) : false;
    db()->beginTransaction();
    q('DELETE FROM recipients WHERE campaign_id=?', [$id]);
    $ins = db()->prepare('INSERT INTO recipients(campaign_id,contact_id,email,name,company,token,status,fields) VALUES(?,?,?,?,?,?,\'queued\',?)');
    foreach ($list as $ct) $ins->execute([$id, $ct['id'], $ct['email'], $ct['name'], $ct['company'], token(), (string)($ct['fields'] ?? '{}')]);
    $html = render_design(json_decode((string)$camp['design'], true) ?: [], ['signature' => q('SELECT html FROM signatures WHERE is_default=1')->fetchColumn() ?: '']);
    $links = collect_links($html);
    q('UPDATE campaigns SET status=?, scheduled_at=?, total=?, links=?, started_at=NULL, finished_at=NULL WHERE id=?',
      [$ts && $ts > time() + 30 ? 'scheduled' : 'sending', $ts ? date('c', $ts) : null, count($list), json_encode($links), $id]);
    db()->commit();
    out(['total' => count($list), 'status' => $ts && $ts > time() + 30 ? 'scheduled' : 'sending']);
}
case 'camp_pause':  q("UPDATE campaigns SET status='paused' WHERE id=? AND status IN ('sending','scheduled')", [(int)arg('id')]); out();
case 'camp_resume': q("UPDATE campaigns SET status='sending' WHERE id=? AND status='paused'", [(int)arg('id')]); out();
case 'camp_cancel': {
    $id = (int)arg('id');
    q("UPDATE recipients SET status='cancelled' WHERE campaign_id=? AND status='queued'", [$id]);
    q("UPDATE campaigns SET status=CASE WHEN (SELECT COUNT(*) FROM recipients WHERE campaign_id=? AND status='sent')>0 THEN 'sent' ELSE 'draft' END, finished_at=? WHERE id=?", [$id, now(), $id]);
    out();
}
case 'camp_retry': {
    q("UPDATE recipients SET status='queued', error=NULL WHERE campaign_id=? AND status='failed'", [(int)arg('id')]);
    q("UPDATE campaigns SET status='sending', finished_at=NULL WHERE id=?", [(int)arg('id')]);
    out();
}

case 'prefs_save': {
    $d = (array)arg('prefs', []); $p = prefs();
    $p['from_name'] = mb_substr(trim((string)($d['from_name'] ?? $p['from_name'])), 0, 80);
    $p['hourly_limit'] = max(10, min(190, (int)($d['hourly_limit'] ?? $p['hourly_limit'])));
    foreach (['brand', 'bg'] as $k) if (preg_match('/^#[0-9a-f]{6}$/i', (string)($d[$k] ?? ''))) $p[$k] = $d[$k];
    $p['logo'] = mb_substr(trim((string)($d['logo'] ?? $p['logo'])), 0, 400);
    $p['footer'] = mb_substr(trim((string)($d['footer'] ?? $p['footer'])), 0, 600);
    $p['reason'] = mb_substr(trim((string)($d['reason'] ?? $p['reason'])), 0, 300);
    setting_set('prefs', $p);
    out(['prefs' => $p]);
}
case 'dashboard': {
    $act = q('SELECT COUNT(*) FROM contacts WHERE status=\'active\'')->fetchColumn();
    $uns = q('SELECT COUNT(*) FROM contacts WHERE status=\'unsubscribed\'')->fetchColumn();
    $last = q('SELECT id,name,status,total,(SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.status=\'sent\') sent,
              (SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.opens>0) opened,(SELECT COUNT(*) FROM recipients r WHERE r.campaign_id=c.id AND r.clicks>0) clicked
              FROM campaigns c ORDER BY id DESC LIMIT 5')->fetchAll();
    $tot = q("SELECT COUNT(*) s, SUM(opens>0) o, SUM(clicks>0) c FROM recipients WHERE status='sent'")->fetch();
    $days = q("SELECT date(sent_at) d, COUNT(*) n FROM recipients WHERE status='sent' AND sent_at>=? GROUP BY d", [date('Y-m-d', strtotime('-13 days'))])->fetchAll();
    out(['active' => (int)$act, 'unsub' => (int)$uns, 'last' => $last, 'totals' => $tot, 'days' => $days,
         'worker' => setting('worker_seen', null), 'limit' => ['used' => sent_last_hour(), 'max' => (int)prefs()['hourly_limit']]]);
}

default: fail('action', 404);
}
} catch (PHPMailer\PHPMailer\Exception $e) {
    fail('smtp', 502, ['detail' => preg_replace('/\s+/', ' ', $e->getMessage())]);
} catch (Throwable $e) {
    imap_ok() && imap_errors();
    fail('server', 500, ['detail' => $e->getMessage()]);
}

function norm_tags($t): string {
    $list = is_array($t) ? $t : explode(',', (string)$t);
    $out = [];
    foreach ($list as $x) { $x = mb_strtolower(trim(preg_replace('/\s+/', ' ', (string)$x))); if ($x !== '') $out[$x] = mb_substr($x, 0, 40); }
    return implode(',', array_values($out));
}
function all_tags(): array {
    $n = [];
    foreach (q('SELECT tags FROM contacts WHERE tags<>\'\'')->fetchAll(PDO::FETCH_COLUMN) as $t) foreach (explode(',', $t) as $x) if ($x !== '') $n[$x] = ($n[$x] ?? 0) + 1;
    arsort($n);
    $out = []; foreach ($n as $k => $v) $out[] = ['tag' => $k, 'n' => $v];
    return $out;
}
function pick_contact(int $id, array $aud): array {
    if ($id && ($c = q('SELECT * FROM contacts WHERE id=?', [$id])->fetch())) return $c;
    return audience_contacts($aud)[0] ?? ['id' => 0, 'email' => 'jan.kowalski@example.com', 'name' => 'Jan Kowalski', 'company' => 'Firma', 'fields' => '{}'];
}
function field_catalog(): array {
    $labels = field_labels(); $cnt = [];
    foreach (q("SELECT fields FROM contacts WHERE fields IS NOT NULL AND fields NOT IN ('', '{}', '[]')")->fetchAll(PDO::FETCH_COLUMN) as $j)
        foreach (contact_fields(['fields' => $j]) as $k => $v) { if (is_array($v)) continue; $k = field_key((string)$k); if ($k === '') continue; $cnt[$k] = ($cnt[$k] ?? 0) + (trim((string)$v) !== '' ? 1 : 0); }
    $out = [];
    foreach (CORE_VARS as $k => $l) $out[] = ['key' => $k, 'label' => $l, 'core' => true, 'filled' => null];
    foreach ($labels + array_fill_keys(array_keys($cnt), '') as $k => $l) {
        if (isset(CORE_VARS[$k])) continue;
        $out[] = ['key' => $k, 'label' => $l !== '' ? $l : $k, 'core' => false, 'filled' => $cnt[$k] ?? 0];
    }
    return $out;
}
