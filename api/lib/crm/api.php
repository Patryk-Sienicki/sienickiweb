<?php
declare(strict_types=1);
require_once __DIR__ . '/crm.php';
hs_ensure_data();

function crm_out($d): never { header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function crm_err(string $m, int $c = 400): never { http_response_code($c); crm_out(['error' => $m]); }
final class UserErr extends RuntimeException {}
function uerr(string $m): never { throw new UserErr($m); }
const READ_ONLY = ['boot', 'dashboard', 'campaigns.list', 'campaign.get', 'campaign.preflight', 'campaign.preview', 'recipients.list', 'tocheck.list', 'replies.list', 'prospects.list', 'prospect.get', 'exclusions.list', 'export.recipients'];

function crm_api_run(string $a, array $in, string $userName): never {
    if ($a === 'contacts.sync') { $n = crm_tx(function (array &$S) { return crm_import_contacts($S); }); crm_out(['ok' => true, 'added' => $n]); }
    try {
        $res = crm_tx(function (array &$S) use ($a, $in, $userName) { return crm_action($S, $a, $in, $userName); }, !in_array($a, READ_ONLY, true));
        crm_out($res);
    } catch (UserErr $e) { crm_err($e->getMessage()); }
    catch (Throwable $e) { error_log('CRM: ' . $e); crm_err('Błąd serwera: ' . $e->getMessage(), 500); }
}

/* ======================================================================== akcje */
function pv(array $S, array $p): array { return $p; }
function camp_view(array $S, array $c): array { $c['stats'] = crm_camp_stats($S, $c); $c['mailboxEmails'] = array_values(array_filter(array_map(fn($id) => (crm_get($S['mailboxes'], $id) ?? [])['email'] ?? null, $c['settings']['mailboxes']))); return $c; }
function enr_view(array $S, array $e): array {
    $p = crm_get($S['prospects'], $e['pid']) ?? ['id' => $e['pid'], 'email' => '?', 'first' => '', 'last' => '', 'company' => '(usunięty)', 'country' => '', 'tags' => []];
    $sent = 0; $opens = 0; $lastIn = null;
    foreach ($S['messages'] as $m) if ($m['eid'] === $e['id']) { if ($m['dir'] === 'out' && empty($m['test'])) { $sent++; $opens += $m['opens'] ?? 0; } else if ($m['dir'] === 'in') $lastIn = $m; }
    return $e + ['p' => $p, 'sent' => $sent, 'opens' => $opens, 'lastIn' => $lastIn, 'mailboxEmail' => (crm_get($S['mailboxes'], $e['mailbox']) ?? [])['email'] ?? null];
}
function msg_view(array $S, array $m): array { $m['p'] = crm_get($S['prospects'], $m['pid']) ?? new stdClass; $m['cname'] = (crm_get($S['campaigns'], $m['cid']) ?? [])['name'] ?? ''; return $m; }
function &camp_ref(array &$S, string $id): array { foreach ($S['campaigns'] as $k => $c) if ($c['id'] === $id) return $S['campaigns'][$k]; uerr('Nie znaleziono kampanii.'); }
function clean_steps(array $steps, int $max): array {
    if (count($steps) > $max) uerr('Za dużo kroków (limit ' . $max . ').');
    $out = [];
    foreach (array_values($steps) as $i => $s) {
        $t = ($s['type'] ?? 'email') === 'task' ? 'task' : 'email';
        $d = $s['delay'] ?? []; $delay = ['n' => $i ? max(1, min(60, (int)($d['n'] ?? 3))) : 0, 'unit' => ($d['unit'] ?? 'days') === 'hours' ? 'hours' : 'days', 'business' => !empty($d['business'])];
        $st = ['id' => preg_replace('~[^a-z0-9]~i', '', (string)($s['id'] ?? '')) ?: crm_uid('s'), 'type' => $t, 'delay' => $delay, 'skip' => !empty($s['skip']), 'cond' => null, 'variants' => []];
        if (!empty($s['cond']['kind']) && in_array($s['cond']['kind'], ['opened', 'clicked', 'field'], true)) $st['cond'] = ['kind' => $s['cond']['kind'], 'yes' => (string)($s['cond']['yes'] ?? 'next'), 'no' => (string)($s['cond']['no'] ?? 'next'), 'field' => mb_substr((string)($s['cond']['field'] ?? ''), 0, 40)];
        if ($t === 'task') { $st['title'] = mb_substr((string)($s['title'] ?? ''), 0, 200); $st['desc'] = mb_substr((string)($s['desc'] ?? ''), 0, 2000); }
        else {
            $st['thread'] = ($s['thread'] ?? 'new') === 'same' && $i ? 'same' : 'new'; $st['quote'] = $st['thread'] === 'same' && !empty($s['quote']);
            foreach (array_slice((array)($s['variants'] ?? []), 0, 5) as $k => $v) {
                $content = [];
                foreach ((array)($v['content'] ?? []) as $l => $ct) if (in_array($l, HS_LANGS, true)) $content[$l] = ['subject' => mb_substr((string)($ct['subject'] ?? ''), 0, 500), 'body' => mb_substr((string)($ct['body'] ?? ''), 0, 20000)];
                $st['variants'][] = ['key' => 'ABCDE'[$k], 'on' => !empty($v['on']), 'content' => $content ?: new stdClass];
            }
            if (!$st['variants']) $st['variants'][] = ['key' => 'A', 'on' => true, 'content' => new stdClass];
        }
        $out[] = $st;
    }
    return json_decode(json_encode($out), true);
}
function clean_settings(array $old, array $n): array {
    $s = $old;
    foreach (['recipientTz', 'stopCompany', 'trackOpens', 'trackClicks', 'unsubscribe', 'plainOnly', 'ownerNotify'] as $k) if (array_key_exists($k, $n)) $s[$k] = !empty($n[$k]);
    if (isset($n['days'])) $s['days'] = array_values(array_unique(array_filter(array_map('intval', (array)$n['days']), fn($d) => $d >= 1 && $d <= 7)));
    foreach (['from', 'to'] as $k) if (isset($n[$k]) && preg_match('~^\d\d:\d\d$~', (string)$n[$k])) $s[$k] = $n[$k];
    if (isset($n['dailyNew'])) $s['dailyNew'] = max(1, min(500, (int)$n['dailyNew']));
    if (isset($n['bounceStop'])) $s['bounceStop'] = max(1, min(20, (float)$n['bounceStop']));
    if (isset($n['mailboxes'])) $s['mailboxes'] = array_values(array_unique(array_map('strval', (array)$n['mailboxes'])));
    if (isset($n['langs'])) { $s['langs'] = array_values(array_intersect(HS_LANGS, (array)$n['langs'])) ?: ['pl']; }
    if (isset($n['defaultLang'])) $s['defaultLang'] = (string)$n['defaultLang'];
    if (!in_array($s['defaultLang'], $s['langs'], true)) $s['defaultLang'] = $s['langs'][0];
    if (array_key_exists('startAt', $n)) $s['startAt'] = $n['startAt'] ? (int)$n['startAt'] : null;
    return $s;
}

function crm_action(array &$S, string $a, array $in, string $userName) {
    $now = crm_ms();
    switch ($a) {
    case 'boot':
        $unh = 0; foreach ($S['messages'] as $m) if ($m['dir'] === 'in' && $m['cls'] === 'reply' && empty($m['handled'])) $unh++;
        $chk = 0; foreach ($S['enrollments'] as $e) if ($e['status'] === 'check') $chk++;
        $tasks = count(array_filter($S['tasks'], fn($t) => empty($t['done'])));
        return ['demo' => false, 'now' => $now, 'user' => ['name' => $userName, 'email' => $S['settings']['testEmail']], 'settings' => $S['settings'], 'meta' => $S['meta'],
            'mailboxes' => array_map(fn($m) => crm_mb_public($S, $m), $S['mailboxes']), 'counts' => ['unhandled' => $unh, 'check' => $chk, 'alerts' => count(array_filter($S['alerts'], fn($x) => empty($x['ack']))), 'tasks' => $tasks]];
    case 'dashboard':
        $wk = $now - 7 * CRM_D; $sent7 = 0; $rep7 = 0; $int = 0; $pids = []; $eids = [];
        foreach ($S['messages'] as $m) { if ($m['dir'] === 'out' && empty($m['test'])) { $pids[$m['pid']] = 1; $eids[$m['eid']] = 1; if ($m['at'] > $wk) $sent7++; } elseif ($m['cls'] === 'reply') { if ($m['at'] > $wk) $rep7++; if (($m['interest'] ?? null) === 3) $int++; } }
        $replied = count(array_filter($S['enrollments'], fn($e) => $e['status'] === 'replied'));
        $reps = array_values(array_filter($S['messages'], fn($m) => $m['dir'] === 'in' && $m['cls'] === 'reply')); usort($reps, fn($x, $y) => $y['at'] <=> $x['at']);
        $tasks = array_values(array_filter($S['tasks'], fn($t) => empty($t['done']))); usort($tasks, fn($x, $y) => $x['at'] <=> $y['at']);
        return ['series' => crm_series($S, fn() => true, 21),
            'kpi' => ['active' => count(array_filter($S['campaigns'], fn($c) => $c['status'] === 'active')), 'sent7' => $sent7, 'replies7' => $rep7, 'interested' => $int, 'contacted' => count($pids), 'replyRate' => $eids ? $replied / count($eids) * 100 : 0, 'prospects' => count($S['prospects'])],
            'campaigns' => array_values(array_map(fn($c) => camp_view($S, $c), array_filter($S['campaigns'], fn($c) => in_array($c['status'], ['active', 'paused'], true)))),
            'replies' => array_map(fn($m) => msg_view($S, $m), array_slice($reps, 0, 6)),
            'alerts' => array_values(array_reverse(array_filter($S['alerts'], fn($x) => empty($x['ack'])))),
            'tasks' => array_map(function ($t) use ($S) { $t['p'] = crm_get($S['prospects'], $t['pid']) ?? new stdClass; $t['cname'] = (crm_get($S['campaigns'], $t['cid']) ?? [])['name'] ?? ''; return $t; }, array_slice($tasks, 0, 8)),
            'mailboxes' => array_map(fn($m) => crm_mb_public($S, $m), $S['mailboxes'])];
    case 'campaigns.list':
        $l = $S['campaigns']; usort($l, fn($x, $y) => ($y['launchedAt'] ?: $y['createdAt']) <=> ($x['launchedAt'] ?: $x['createdAt']));
        return ['items' => array_map(fn($c) => camp_view($S, $c), $l), 'templates' => $S['templates']];
    case 'campaign.get':
        $c = crm_get($S['campaigns'], (string)($in['id'] ?? '')); if (!$c) uerr('Nie znaleziono kampanii.');
        $mbs = [];
        foreach ($c['settings']['mailboxes'] as $mid) { $m = crm_get($S['mailboxes'], $mid); if (!$m) continue; $r = ['id' => $mid, 'email' => $m['email'], 'status' => !empty($m['paused']) ? 'paused' : ($m['breaker'] === 'open' ? 'breaker' : $m['status']), 'sent' => 0, 'recipients' => 0, 'bounced' => 0, 'replied' => 0, 'unsub' => 0];
            foreach ($S['enrollments'] as $e) if ($e['cid'] === $c['id'] && $e['mailbox'] === $mid) { $r['recipients']++; if ($e['status'] === 'bounced') $r['bounced']++; if ($e['status'] === 'replied') $r['replied']++; if ($e['status'] === 'unsub') $r['unsub']++; }
            foreach ($S['messages'] as $x) if ($x['cid'] === $c['id'] && ($x['mailbox'] ?? '') === $mid && $x['dir'] === 'out' && empty($x['test'])) $r['sent']++;
            $mbs[] = $r; }
        $tasks = array_values(array_map(function ($t) use ($S) { $t['p'] = crm_get($S['prospects'], $t['pid']) ?? new stdClass; return $t; }, array_filter($S['tasks'], fn($t) => $t['cid'] === $c['id'])));
        return ['c' => camp_view($S, $c), 'steps' => crm_step_stats($S, $c), 'series' => crm_series($S, fn($m) => $m['cid'] === $c['id'], 14), 'mailboxes' => $mbs, 'preflight' => in_array($c['status'], ['draft', 'paused'], true) ? crm_preflight($S, $c) : null, 'tasks' => $tasks];
    case 'campaign.create':
        $name = trim((string)($in['name'] ?? '')); if ($name === '') uerr('Podaj nazwę kampanii.');
        $c = crm_new_campaign(mb_substr($name, 0, 200), ($in['kind'] ?? '') === 'service' ? 'service' : 'commercial'); $c['owner'] = $userName;
        $c['settings']['mailboxes'] = $S['mailboxes'] ? [$S['mailboxes'][0]['id']] : [];
        $base = $in['base'] ?? 'empty';
        if ($base === 'template') { $t = crm_get($S['templates'], (string)($in['templateId'] ?? '')); if (!$t) uerr('Wybierz szablon.'); $c['steps'] = clean_steps(array_map(fn($s) => ['id' => crm_uid('s')] + $s, $t['steps']), 12); foreach ($c['steps'] as $i => &$s) $s['id'] = crm_uid('s'); unset($s); $c['settings']['langs'] = $t['langs']; $c['settings']['defaultLang'] = $t['langs'][0]; }
        elseif ($base === 'copy') { $o = crm_get($S['campaigns'], (string)($in['copyId'] ?? '')); if (!$o) uerr('Wybierz kampanię.'); $c['steps'] = $o['steps']; foreach ($c['steps'] as &$s) { $s['id'] = crm_uid('s'); $s['cond'] = null; } unset($s); $c['settings'] = $o['settings']; $c['settings']['startAt'] = null; $c['kind'] = $o['kind']; }
        else $c['steps'] = clean_steps([['type' => 'email', 'variants' => [['key' => 'A', 'on' => true, 'content' => ['pl' => ['subject' => '', 'body' => "{{zwrot|Dzień dobry}},\n\n\n\n{{podpis}}"]]]]]], 12);
        $S['campaigns'][] = $c; return ['id' => $c['id']];
    case 'campaign.save':
        $c = &camp_ref($S, (string)($in['id'] ?? '')); $p = (array)($in['patch'] ?? []);
        if (in_array($c['status'], ['stopped', 'finished'], true)) uerr('Kampania jest zakończona – tylko do odczytu.');
        if (isset($p['name'])) $c['name'] = mb_substr(trim((string)$p['name']), 0, 200) ?: $c['name'];
        if (isset($p['settings'])) { $c['settings'] = clean_settings($c['settings'], (array)$p['settings']); foreach ($S['enrollments'] as &$e) if ($e['cid'] === $c['id'] && in_array($e['status'], ['pending', 'queued'], true)) { $pp = crm_get($S['prospects'], $e['pid']); $e['lang'] = $pp && in_array($pp['lang'], $c['settings']['langs'], true) ? $pp['lang'] : $c['settings']['defaultLang']; } unset($e); }
        if (isset($p['steps'])) {
            $new = clean_steps((array)$p['steps'], (int)$S['settings']['maxSteps']);
            // kroki z wysyłkami nie mogą zniknąć
            $sentIdx = []; foreach ($S['messages'] as $m) if ($m['cid'] === $c['id'] && $m['dir'] === 'out') $sentIdx[$m['step']] = 1;
            $newIds = array_column($new, 'id');
            foreach (array_keys($sentIdx) as $i) if (isset($c['steps'][$i]) && !in_array($c['steps'][$i]['id'], $newIds, true)) uerr('Krok ' . ($i + 1) . ' ma wysyłki – pomiń go zamiast usuwać.');
            // przemapuj indeks kroku odbiorców wg id
            $oldIds = array_column($c['steps'], 'id');
            foreach ($S['enrollments'] as &$e) if ($e['cid'] === $c['id']) { $sid = $oldIds[$e['step']] ?? null; $ni = $sid ? array_search($sid, $newIds, true) : false; if ($ni !== false) $e['step'] = $ni; elseif ($e['step'] >= count($new)) $e['step'] = max(0, count($new) - 1); }
            unset($e);
            foreach ($S['messages'] as &$m) if ($m['cid'] === $c['id'] && isset($m['step'])) { $sid = $oldIds[$m['step']] ?? null; $ni = $sid ? array_search($sid, $newIds, true) : false; if ($ni !== false) $m['step'] = $ni; }
            unset($m);
            $c['steps'] = $new;
        }
        if (isset($p['workflows'])) $c['workflows'] = array_values(array_map(fn($w) => ['target' => (string)$w['target'], 'days' => max(0, min(120, (int)$w['days'])), 'on' => true], array_filter((array)$p['workflows'], fn($w) => !empty($w['target']))));
        $c['updatedAt'] = $now; return ['ok' => true];
    case 'campaign.launch':
        $c = &camp_ref($S, (string)$in['id']); $pf = crm_preflight($S, $c); if ($pf['blockers']) uerr('Kampania ma blokady: ' . $pf['blockers'][0]);
        crm_launch($S, $c, $now); return ['ok' => true];
    case 'campaign.pause': $c = &camp_ref($S, (string)$in['id']); if ($c['status'] === 'active') { $c['status'] = 'paused'; $c['pausedAt'] = $now; $c['pauseReason'] = 'manual'; } return ['ok' => true];
    case 'campaign.resume': $c = &camp_ref($S, (string)$in['id']); if (!empty($S['settings']['brake'])) uerr('Hamulec jest włączony.'); if ($c['status'] !== 'paused') uerr('Kampania nie jest wstrzymana.'); crm_launch($S, $c, $now); return ['ok' => true];
    case 'campaign.stop':
        $c = &camp_ref($S, (string)$in['id']); $c['status'] = 'stopped'; $c['stoppedAt'] = $now;
        foreach ($S['enrollments'] as &$e) if ($e['cid'] === $c['id'] && in_array($e['status'], ['queued', 'active', 'pending', 'waiting_task', 'paused'], true)) { $e['status'] = 'stopped'; $e['reason'] = 'campaign_stopped'; $e['nextAt'] = null; } unset($e);
        return ['ok' => true];
    case 'campaign.delete':
        $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c) uerr('Nie znaleziono.'); if ($c['status'] !== 'draft') uerr('Usunąć można tylko szkic. Uruchomioną kampanię przerwij.');
        $S['campaigns'] = array_values(array_filter($S['campaigns'], fn($x) => $x['id'] !== $c['id'])); $S['enrollments'] = array_values(array_filter($S['enrollments'], fn($e) => $e['cid'] !== $c['id'])); return ['ok' => true];
    case 'campaign.saveTemplate':
        $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c) uerr('Nie znaleziono.');
        $steps = $c['steps']; foreach ($steps as &$s) { $s['cond'] = null; $s['variants'] = array_slice($s['variants'] ?? [], 0, 1); if ($s['variants']) $s['variants'][0]['key'] = 'A'; } unset($s);
        $S['templates'][] = ['id' => crm_uid('t'), 'name' => mb_substr(trim((string)($in['name'] ?? $c['name'])), 0, 200), 'shared' => !empty($in['shared']), 'createdAt' => $now, 'langs' => $c['settings']['langs'], 'steps' => $steps]; return ['ok' => true];
    case 'template.delete': $S['templates'] = array_values(array_filter($S['templates'], fn($t) => $t['id'] !== ($in['id'] ?? ''))); return ['ok' => true];
    case 'campaign.preflight': $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c) uerr('Nie znaleziono.'); return crm_preflight($S, $c);
    case 'campaign.preview':
        $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c || !$c['steps']) return null;
        $st = null; foreach ($c['steps'] as $s) if ($s['id'] === ($in['stepId'] ?? '')) $st = $s; $st = $st ?: $c['steps'][0];
        $e = !empty($in['eid']) ? crm_get($S['enrollments'], (string)$in['eid']) : null;
        $p = $e ? (crm_get($S['prospects'], $e['pid']) ?? []) : ['id' => 'x', 'first' => '', 'last' => '', 'company' => '', 'email' => 'odbiorca@example.com', 'www' => '', 'country' => '', 'title' => '', 'fields' => []];
        $L = $e ? $e['lang'] : ((string)($in['lang'] ?? '') ?: $c['settings']['defaultLang']);
        $mb = crm_get($S['mailboxes'], $e['mailbox'] ?? ($c['settings']['mailboxes'][0] ?? '')) ?? ($S['mailboxes'][0] ?? ['name' => 'SienickiWeb', 'email' => '—', 'signature' => '']);
        $ee = $e ?: ['id' => 'preview', 'fields' => [], 'lang' => $L, 'variant' => []];
        $ctx = crm_ctx($S, $ee, $p, $mb);
        if ($st['type'] === 'task') return ['task' => true, 'title' => crm_render((string)$st['title'], $ctx, 'x'), 'desc' => $st['desc'] ?? ''];
        $v = null; foreach ($st['variants'] as $vv) if ($vv['key'] === ($in['variant'] ?? 'A')) $v = $vv; $v = $v ?: $st['variants'][0];
        $ct = $v['content'][$L] ?? $v['content'][$c['settings']['defaultLang']] ?? ['subject' => '', 'body' => ''];
        $subject = crm_render((string)$ct['subject'], $ctx, $ee['id']);
        $idx = array_search($st['id'], array_column($c['steps'], 'id'), true);
        if (($st['thread'] ?? 'new') === 'same' && $idx > 0) { foreach ($c['steps'] as $s) if ($s['type'] === 'email') { $f = $s['variants'][0]['content'][$L] ?? $s['variants'][0]['content'][$c['settings']['defaultLang']] ?? ['subject' => '']; $subject = 'Re: ' . crm_render((string)$f['subject'], $ctx, $ee['id']); break; } }
        $foot = ($c['kind'] === 'commercial' || !empty($c['settings']['unsubscribe'])) ? crm_render((string)($S['settings']['footer'][$L] ?? $S['settings']['footer']['en'] ?? ''), $ctx, 'f') : '';
        return ['from' => $mb['name'] . ' <' . $mb['email'] . '>', 'to' => $p['email'], 'subject' => $subject, 'rawBody' => $ct['body'], 'body' => crm_render((string)$ct['body'], $ctx, $ee['id']), 'missing' => crm_missing($ct['subject'] . ' ' . $ct['body'], $ctx), 'lang' => $L, 'foot' => $foot, 'thread' => $st['thread'] ?? 'new', 'quote' => !empty($st['quote']), 'signature' => $mb['signature'] ?? '', 'usedLangFallback' => !isset($v['content'][$L])];
    case 'campaign.test':
        $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c) uerr('Nie znaleziono.');
        $to = $S['settings']['testEmail']; if (!filter_var($to, FILTER_VALIDATE_EMAIL)) uerr('Ustaw adres do testów w Ustawieniach.');
        $sent = 0; foreach ($S['messages'] as $m) if (!empty($m['test']) && ($m['testKind'] ?? '') === 'test' && $now - $m['at'] < CRM_D) $sent++; if ($sent >= 15) uerr('Limit 15 testów dziennie.');
        $st = null; foreach ($c['steps'] as $s) if ($s['id'] === ($in['stepId'] ?? '')) $st = $s; if (!$st || $st['type'] !== 'email') uerr('Test jest dostępny dla kroków e-mail.');
        $mb = crm_get($S['mailboxes'], $c['settings']['mailboxes'][0] ?? '') ?? ($S['mailboxes'][0] ?? null); if (!$mb) uerr('Brak skrzynki.');
        $en = null; foreach ($S['enrollments'] as $e) if ($e['cid'] === $c['id']) { $en = $e; break; }
        $p = $en ? crm_get($S['prospects'], $en['pid']) : null; $L = $en['lang'] ?? $c['settings']['defaultLang'];
        $ee = $en ?: ['id' => 'test', 'fields' => [], 'lang' => $L, 'variant' => []]; $p = $p ?: ['first' => 'Anna', 'last' => 'Testowa', 'company' => 'Firma Testowa', 'email' => $to, 'www' => 'example.com', 'country' => 'PL', 'title' => '', 'fields' => []];
        $v = null; foreach ($st['variants'] as $vv) if ($vv['key'] === ($in['variant'] ?? 'A')) $v = $vv; $v = $v ?: $st['variants'][0];
        $ct = crm_content($v, $L, $c['settings']['defaultLang']) ?? ['subject' => '', 'body' => ''];
        $ctx = crm_ctx($S, $ee, $p, $mb); $text = crm_render((string)$ct['body'], $ctx, 't'); $foot = crm_render((string)($S['settings']['footer'][$L] ?? ''), $ctx, 'f'); if ($foot) $text .= "\n\n--\n" . $foot;
        $r = crm_smtp($mb, $to, '[TEST] ' . (crm_render((string)$ct['subject'], $ctx, 't') ?: 'krok follow-up'), $text, empty($c['settings']['plainOnly']) ? crm_html($text, ['base' => '', 'mid' => 't']) : null, [], crm_mid($mb, crm_uid('t')));
        if (!$r['ok']) uerr('Nie udało się wysłać testu: ' . $r['err']);
        $S['messages'][] = ['id' => crm_uid('g'), 'cid' => $c['id'], 'eid' => '', 'pid' => '', 'dir' => 'out', 'test' => true, 'testKind' => 'test', 'at' => $now, 'mailbox' => $mb['id'], 'from' => $mb['email'], 'to' => $to, 'subject' => '[TEST]', 'body' => '', 'opens' => 0];
        return ['ok' => true, 'note' => 'Test wysłany na ' . $to . ' (dane: ' . ($p['company'] ?? '') . ', język ' . strtoupper($L) . ').'];
    case 'recipients.list':
        $q = mb_strtolower(trim((string)($in['q'] ?? ''))); $st = (string)($in['status'] ?? 'all'); $cid = (string)$in['id']; $items = [];
        foreach ($S['enrollments'] as $e) { if ($e['cid'] !== $cid) continue; if ($st !== 'all' && $st !== '' && !($st === 'active' ? in_array($e['status'], ['active', 'queued', 'waiting_task'], true) : $e['status'] === $st)) continue; $v = enr_view($S, $e); if ($q !== '' && !str_contains(mb_strtolower(implode(' ', [$v['p']['email'], $v['p']['first'] ?? '', $v['p']['last'] ?? '', $v['p']['company'] ?? ''])), $q)) continue; $items[] = $v; }
        return ['items' => $items];
    case 'recipients.add':
        $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c) uerr('Nie znaleziono.'); if (in_array($c['status'], ['stopped', 'finished'], true)) uerr('Kampania jest zakończona.');
        $added = 0; $skipped = 0; $excl = 0; $mbs = $c['settings']['mailboxes'] ?: [$S['mailboxes'][0]['id'] ?? ''];
        $byId = []; foreach ($S['prospects'] as $p) $byId[$p['id']] = $p;
        foreach (array_slice((array)($in['pids'] ?? []), 0, 5000) as $pid) { $p = $byId[$pid] ?? null; if (!$p) continue; if (crm_excluded($S, $p['email'])) { $excl++; continue; } $e = crm_enroll($S, $c, $p); if (!$e) { $skipped++; continue; } $added++;
            if (in_array($c['status'], ['active', 'paused'], true)) { $k = count($S['enrollments']) - 1; $S['enrollments'][$k]['status'] = 'queued'; $S['enrollments'][$k]['nextAt'] = $now; $S['enrollments'][$k]['mailbox'] = $mbs[$added % count($mbs)]; } }
        return ['added' => $added, 'skipped' => $skipped, 'excl' => $excl];
    case 'recipients.remove': $ids = (array)($in['eids'] ?? []); $S['enrollments'] = array_values(array_filter($S['enrollments'], fn($e) => !($e['cid'] === $in['id'] && in_array($e['id'], $ids, true) && in_array($e['status'], ['pending', 'queued'], true)))); return ['ok' => true];
    case 'recipients.action':
        $ids = (array)($in['eids'] ?? []); $act = (string)($in['action'] ?? '');
        foreach ($S['enrollments'] as &$e) { if ($e['cid'] !== ($in['id'] ?? '') || !in_array($e['id'], $ids, true)) continue;
            if ($act === 'pause' && in_array($e['status'], ['queued', 'active'], true)) { $e['status'] = 'paused'; $e['pausedNext'] = $e['nextAt']; $e['nextAt'] = null; }
            if ($act === 'resume' && in_array($e['status'], ['paused', 'check'], true)) { $c = crm_get($S['campaigns'], $e['cid']); $e['status'] = $e['lastSentAt'] ? 'active' : ($c && $c['status'] === 'draft' ? 'pending' : 'queued'); $e['nextAt'] = $e['status'] === 'pending' ? null : max($now, (int)($e['pausedNext'] ?? 0)); $e['reason'] = null; if ($e['status'] === 'queued' && !$e['mailbox']) $e['mailbox'] = $c['settings']['mailboxes'][0] ?? null; }
            if ($act === 'stop') { $e['status'] = 'stopped'; $e['nextAt'] = null; $e['reason'] = 'manual'; }
            if ($act === 'fields') { $f = (array)($e['fields'] ?: []); foreach ((array)($in['fields'] ?? []) as $k => $v) $f[mb_substr((string)$k, 0, 40)] = mb_substr((string)$v, 0, 500); $e['fields'] = $f; }
        } unset($e);
        return ['ok' => true];
    case 'tocheck.list': return ['items' => array_values(array_map(function ($e) use ($S) { $v = enr_view($S, $e); $v['cname'] = (crm_get($S['campaigns'], $e['cid']) ?? [])['name'] ?? ''; return $v; }, array_filter($S['enrollments'], fn($e) => $e['status'] === 'check')))];
    case 'replies.list':
        $f = $in['filter'] ?? 'all'; $cls = (string)($in['cls'] ?? ''); $cid = (string)($in['cid'] ?? ''); $int = (string)($in['interest'] ?? '');
        $r = array_values(array_filter($S['messages'], function ($m) use ($f, $cls, $cid, $int) {
            if ($m['dir'] !== 'in') return false;
            if ($cls !== '' && $cls !== 'all' && $m['cls'] !== $cls) return false; if ($cls === '' && !in_array($m['cls'], ['reply', 'auto'], true)) return false;
            if ($f === 'todo' && !($m['cls'] === 'reply' && empty($m['handled']))) return false; if ($f === 'interested' && ($m['interest'] ?? null) !== 3) return false;
            if ($cid !== '' && $m['cid'] !== $cid) return false; if ($int !== '' && ($m['interest'] ?? null) !== (int)$int) return false; return true; }));
        usort($r, fn($x, $y) => $y['at'] <=> $x['at']);
        return ['items' => array_map(fn($m) => msg_view($S, $m), array_slice($r, 0, 300))];
    case 'reply.thread':
        $m = null; foreach ($S['messages'] as $k => $x) if ($x['id'] === ($in['id'] ?? '')) { $m = $x; $S['messages'][$k]['read'] = true; } if (!$m) uerr('Nie znaleziono wiadomości.');
        $th = array_values(array_filter($S['messages'], fn($x) => $x['eid'] === $m['eid'] && $m['eid'] !== '')); usort($th, fn($x, $y) => $x['at'] <=> $y['at']);
        return ['items' => $th, 'p' => crm_get($S['prospects'], $m['pid']) ?? new stdClass, 'c' => crm_get($S['campaigns'], $m['cid']) ?? new stdClass];
    case 'reply.set':
        foreach ($S['messages'] as &$m) if ($m['id'] === ($in['id'] ?? '')) { if (array_key_exists('interest', $in)) $m['interest'] = $in['interest'] === null ? null : max(1, min(3, (int)$in['interest'])); if (array_key_exists('handled', $in)) { $m['handled'] = !empty($in['handled']); if ($m['handled']) foreach ($S['tasks'] as &$t) if ($t['eid'] === $m['eid'] && ($t['kind'] ?? '') === 'reply' && !$t['done']) $t['done'] = crm_ms(); unset($t); } }
        unset($m); return ['ok' => true];
    case 'reply.send':
        $m = crm_get($S['messages'], (string)($in['id'] ?? '')); if (!$m) uerr('Nie znaleziono wiadomości.');
        $body = trim((string)($in['body'] ?? '')); if (mb_strlen($body) < 2) uerr('Napisz odpowiedź.');
        $mb = null; foreach ($S['mailboxes'] as $x) if (strtolower($x['email']) === strtolower($m['to'])) $mb = $x; $mb = $mb ?: ($S['mailboxes'][0] ?? null); if (!$mb) uerr('Brak skrzynki.');
        $quote = "\n\n" . sprintf(CRM_QUOTE['pl'], crm_dt($m['at'])->format('d.m.Y H:i'), $m['from']) . "\n" . implode("\n", array_map(fn($l) => '> ' . $l, explode("\n", $m['body'])));
        $text = $body . "\n\n" . ($mb['signature'] ?? '') . $quote;
        $subj = preg_match('~^(re|aw|odp|antw):~i', $m['subject']) ? $m['subject'] : 'Re: ' . $m['subject'];
        $hdr = []; if (!empty($m['msgIdIn'])) { $hdr['In-Reply-To'] = $m['msgIdIn']; $hdr['References'] = $m['msgIdIn']; }
        $mid = crm_uid('g'); $r = crm_smtp($mb, $m['from'], $subj, $text, null, $hdr, crm_mid($mb, $mid)); if (!$r['ok']) uerr('Nie wysłano: ' . $r['err']);
        $S['messages'][] = ['id' => $mid, 'cid' => $m['cid'], 'eid' => $m['eid'], 'pid' => $m['pid'], 'dir' => 'out', 'manual' => true, 'test' => true, 'at' => $now, 'mailbox' => $mb['id'], 'from' => $mb['email'], 'to' => $m['from'], 'subject' => $subj, 'body' => $text, 'opens' => 0];
        foreach ($S['messages'] as &$x) if ($x['id'] === $m['id']) $x['handled'] = true; unset($x);
        foreach ($S['tasks'] as &$t) if ($t['eid'] === $m['eid'] && ($t['kind'] ?? '') === 'reply' && !$t['done']) $t['done'] = $now; unset($t);
        return ['ok' => true];
    case 'task.done':
        foreach ($S['tasks'] as &$t) if ($t['id'] === ($in['id'] ?? '')) { $t['done'] = $now; $eid = $t['eid']; $kind = $t['kind'] ?? ''; } unset($t);
        if (!empty($eid) && empty($kind)) foreach ($S['enrollments'] as &$e) if ($e['id'] === $eid && $e['status'] === 'waiting_task') { $c = crm_get($S['campaigns'], $e['cid']); if ($c) crm_advance($S, $c, $e, $now); } unset($e);
        return ['ok' => true];
    case 'prospects.list':
        $q = mb_strtolower(trim((string)($in['q'] ?? ''))); $tag = (string)($in['tag'] ?? ''); $lang = (string)($in['lang'] ?? ''); $stt = (string)($in['status'] ?? '');
        $items = []; $tags = [];
        foreach ($S['prospects'] as $p) { foreach ($p['tags'] as $t) $tags[$t] = 1;
            if ($q !== '' && !str_contains(mb_strtolower(implode(' ', [$p['email'], $p['first'], $p['last'], $p['company'], $p['title'], $p['country']])), $q)) continue;
            if ($tag !== '' && !in_array($tag, $p['tags'], true)) continue; if ($lang !== '' && $p['lang'] !== $lang) continue;
            $p['st'] = crm_prospect_status($S, $p); if ($stt !== '' && $p['st']['k'] !== $stt) continue; $items[] = $p; }
        usort($items, fn($x, $y) => strcasecmp($x['company'], $y['company']));
        $size = 50; $pg = max(0, (int)($in['page'] ?? 0)); $tl = array_keys($tags); sort($tl);
        return ['items' => array_slice($items, $pg * $size, $size), 'total' => count($items), 'page' => $pg, 'size' => $size, 'tags' => $tl];
    case 'prospect.get':
        $p = crm_get($S['prospects'], (string)($in['id'] ?? '')); if (!$p) uerr('Nie znaleziono kontaktu.');
        $ms = array_values(array_filter($S['messages'], fn($m) => $m['pid'] === $p['id'])); usort($ms, fn($x, $y) => $y['at'] <=> $x['at']);
        return ['p' => $p, 'enrollments' => array_values(array_map(function ($e) use ($S) { $v = enr_view($S, $e); $v['cname'] = (crm_get($S['campaigns'], $e['cid']) ?? [])['name'] ?? ''; return $v; }, array_filter($S['enrollments'], fn($e) => $e['pid'] === $p['id']))), 'messages' => array_slice($ms, 0, 50)];
    case 'prospect.save':
        $p = (array)($in['p'] ?? []); $em = strtolower(trim((string)($p['email'] ?? '')));
        if (!filter_var($em, FILTER_VALIDATE_EMAIL)) uerr('Podaj poprawny adres e-mail.');
        foreach ($S['prospects'] as $x) if (strtolower($x['email']) === $em && $x['id'] !== ($p['id'] ?? null)) uerr('Taki adres już jest w bazie (' . $x['company'] . ').');
        $clean = ['email' => $em, 'first' => mb_substr(trim((string)($p['first'] ?? '')), 0, 80), 'last' => mb_substr(trim((string)($p['last'] ?? '')), 0, 80), 'title' => mb_substr(trim((string)($p['title'] ?? '')), 0, 120), 'company' => mb_substr(trim((string)($p['company'] ?? '')), 0, 200) ?: crm_domain($em), 'www' => mb_substr(trim((string)($p['www'] ?? '')), 0, 200), 'country' => strtoupper(mb_substr(trim((string)($p['country'] ?? '')), 0, 2)), 'lang' => in_array($p['lang'] ?? '', HS_LANGS, true) ? $p['lang'] : 'en', 'tags' => array_values(array_unique(array_filter(array_map(fn($t) => mb_substr(trim((string)$t), 0, 60), (array)($p['tags'] ?? []))))), 'consent' => mb_substr((string)($p['consent'] ?? 'uzasadniony interes'), 0, 60), 'source' => mb_substr((string)($p['source'] ?? 'Ręcznie'), 0, 200), 'notes' => mb_substr((string)($p['notes'] ?? ''), 0, 3000), 'fields' => (object)array_map(fn($v) => mb_substr((string)$v, 0, 500), array_slice((array)($p['fields'] ?? []), 0, 20))];
        $clean = json_decode(json_encode($clean), true);
        if (!empty($p['id'])) { foreach ($S['prospects'] as &$x) if ($x['id'] === $p['id']) $x = array_merge($x, $clean); unset($x); }
        else $S['prospects'][] = ['id' => crm_uid('p'), 'createdAt' => $now] + $clean;
        return ['ok' => true];
    case 'prospects.delete':
        $ids = (array)($in['ids'] ?? []); $used = [];
        foreach ($S['enrollments'] as $e) if (in_array($e['pid'], $ids, true) && $e['status'] !== 'pending') $used[$e['pid']] = 1;
        $S['prospects'] = array_values(array_filter($S['prospects'], fn($p) => !in_array($p['id'], $ids, true) || isset($used[$p['id']])));
        $S['enrollments'] = array_values(array_filter($S['enrollments'], fn($e) => !(in_array($e['pid'], $ids, true) && $e['status'] === 'pending')));
        return ['kept' => count($used)];
    case 'prospects.tag':
        $ids = (array)($in['ids'] ?? []); $tag = mb_substr(trim((string)($in['tag'] ?? '')), 0, 60); if ($tag === '') uerr('Podaj tag.');
        foreach ($S['prospects'] as &$p) if (in_array($p['id'], $ids, true)) $p['tags'] = !empty($in['remove']) ? array_values(array_diff($p['tags'], [$tag])) : array_values(array_unique(array_merge($p['tags'], [$tag]))); unset($p);
        return ['ok' => true];
    case 'prospects.import':
        $rows = array_slice((array)($in['rows'] ?? []), 0, 20000); $tags = array_values(array_filter(array_map(fn($t) => mb_substr(trim((string)$t), 0, 60), (array)($in['tags'] ?? []))));
        $map = ['PL' => 'pl', 'DE' => 'de', 'AT' => 'de', 'CH' => 'de', 'LI' => 'de', 'NL' => 'nl', 'BE' => 'nl', 'RU' => 'ru', 'UA' => 'ru', 'KZ' => 'ru', 'BY' => 'ru'];
        $idx = []; foreach ($S['prospects'] as $k => $p) $idx[strtolower($p['email'])] = $k;
        $added = 0; $updated = 0; $invalid = 0; $dup = 0; $excl = 0; $ids = [];
        foreach ($rows as $r) {
            $em = strtolower(trim((string)($r['email'] ?? ''))); if (!filter_var($em, FILTER_VALIDATE_EMAIL)) { $invalid++; continue; }
            if (crm_excluded($S, $em)) $excl++;
            $cc = strtoupper(mb_substr(trim((string)($r['country'] ?? '')), 0, 2)); $lang = in_array(strtolower((string)($r['lang'] ?? '')), HS_LANGS, true) ? strtolower($r['lang']) : ($map[$cc] ?? 'en');
            $fields = []; foreach ((array)($r['fields'] ?? []) as $k => $v) if (preg_match('~^(pole[1-5]|zwrot)$~', (string)$k)) $fields[$k] = mb_substr((string)$v, 0, 500);
            if (isset($idx[$em])) { $k = $idx[$em]; if (!empty($in['update'])) { foreach (['first', 'last', 'title', 'company', 'www'] as $f) if (!empty($r[$f])) $S['prospects'][$k][$f] = mb_substr(trim((string)$r[$f]), 0, 200); if ($cc) $S['prospects'][$k]['country'] = $cc; $S['prospects'][$k]['tags'] = array_values(array_unique(array_merge($S['prospects'][$k]['tags'], $tags))); $S['prospects'][$k]['fields'] = array_merge((array)$S['prospects'][$k]['fields'], $fields) ?: new stdClass; $updated++; } else $dup++; $ids[] = $S['prospects'][$k]['id']; continue; }
            $p = ['id' => crm_uid('p'), 'email' => $em, 'first' => mb_substr(trim((string)($r['first'] ?? '')), 0, 80), 'last' => mb_substr(trim((string)($r['last'] ?? '')), 0, 80), 'title' => mb_substr(trim((string)($r['title'] ?? '')), 0, 120), 'company' => mb_substr(trim((string)($r['company'] ?? '')), 0, 200) ?: crm_domain($em), 'www' => mb_substr(trim((string)($r['www'] ?? '')), 0, 200) ?: crm_domain($em), 'country' => $cc, 'lang' => $lang, 'tags' => $tags, 'source' => mb_substr((string)($in['source'] ?? 'Import CSV'), 0, 200), 'consent' => mb_substr((string)($in['consent'] ?? 'uzasadniony interes'), 0, 60), 'createdAt' => $now, 'notes' => '', 'fields' => $fields ?: new stdClass];
            $S['prospects'][] = json_decode(json_encode($p), true); $idx[$em] = count($S['prospects']) - 1; $ids[] = $p['id']; $added++;
        }
        return ['added' => $added, 'updated' => $updated, 'invalid' => $invalid, 'dup' => $dup, 'excl' => $excl, 'ids' => $ids];
    case 'exclusions.list':
        $q = mb_strtolower(trim((string)($in['q'] ?? ''))); $rs = (string)($in['reason'] ?? '');
        $x = array_values(array_filter($S['exclusions'], fn($e) => ($q === '' || str_contains($e['value'], $q)) && ($rs === '' || $e['reason'] === $rs))); usort($x, fn($a2, $b) => $b['at'] <=> $a2['at']);
        return ['items' => $x];
    case 'exclusions.add':
        $n = 0;
        foreach ((array)($in['values'] ?? []) as $v) { $v = strtolower(trim(ltrim((string)$v, '@'))); if ($v === '' || !preg_match('~^[^\s@]+(@[^\s@]+)?\.[a-z]{2,}$~', $v)) continue; $before = count($S['exclusions']); crm_add_exclusion($S, str_contains($v, '@') ? 'email' : 'domain', $v, 'manual', (string)($in['note'] ?? ''), false); if (count($S['exclusions']) > $before) $n++; }
        foreach ($S['enrollments'] as &$e) if (in_array($e['status'], ['pending', 'queued', 'active'], true)) { $p = crm_get($S['prospects'], $e['pid']); if ($p && crm_excluded($S, $p['email'])) { $e['status'] = 'check'; $e['reason'] = 'excluded'; $e['nextAt'] = null; } } unset($e);
        return ['added' => $n];
    case 'exclusions.remove':
        $x = crm_get($S['exclusions'], (string)($in['id'] ?? '')); if ($x && !in_array($x['reason'], ['manual', 'bounce'], true)) uerr('Wypisu i żądań RODO nie można zdjąć.');
        $S['exclusions'] = array_values(array_filter($S['exclusions'], fn($e) => $e['id'] !== ($in['id'] ?? ''))); return ['ok' => true];
    case 'mailbox.save':
        $m = (array)($in['m'] ?? []); $em = strtolower(trim((string)($m['email'] ?? ''))); if (!filter_var($em, FILTER_VALIDATE_EMAIL)) uerr('Podaj poprawny adres.');
        $clean = ['email' => $em, 'name' => mb_substr(trim((string)($m['name'] ?? 'SienickiWeb')), 0, 80), 'host' => preg_replace('~[^a-z0-9.-]~i', '', (string)($m['host'] ?? '')), 'port' => max(1, min(65535, (int)($m['port'] ?? 465))), 'secure' => ($m['secure'] ?? '') === 'tls' ? 'tls' : 'ssl', 'user' => trim((string)($m['user'] ?? '')) ?: $em, 'imap' => preg_replace('~[^a-z0-9.-]~i', '', (string)($m['imap'] ?? '')), 'imapPort' => max(1, min(65535, (int)($m['imapPort'] ?? 993))), 'daily' => max(1, min(500, (int)($m['daily'] ?? 50))), 'hourly' => max(1, min(100, (int)($m['hourly'] ?? 10))), 'signature' => mb_substr((string)($m['signature'] ?? ''), 0, 2000)];
        $wu = (array)($m['warmup'] ?? []);
        if (!empty($m['id'])) { foreach ($S['mailboxes'] as &$x) if ($x['id'] === $m['id']) { $x = array_merge($x, $clean); $x['warmup'] = ['on' => !empty($wu['on']), 'week' => max(1, min(5, (int)($wu['week'] ?? 1))), 'started' => $now - (max(1, min(5, (int)($wu['week'] ?? 1))) - 1) * 7 * CRM_D]; if (!empty($m['pass'])) $x['passEnc'] = crm_enc((string)$m['pass']); if ($x['breaker'] === 'open' || $x['status'] === 'error') { $x['breaker'] = 'closed'; $x['status'] = 'ok'; $x['fails'] = 0; $x['statusNote'] = ''; } $x['imapUid'] = $x['imapUid'] ?? null; } unset($x); }
        else { if (empty($m['pass'])) uerr('Podaj hasło skrzynki.'); foreach ($S['mailboxes'] as $x) if ($x['email'] === $em) uerr('Ta skrzynka już jest dodana.');
            $S['mailboxes'][] = ['id' => crm_uid('m')] + $clean + ['passEnc' => crm_enc((string)$m['pass']), 'warmup' => ['on' => !empty($wu['on']), 'week' => 1, 'started' => $now], 'status' => 'ok', 'statusNote' => '', 'breaker' => 'closed', 'paused' => false, 'lastSync' => null, 'imapUid' => null, 'imapValidity' => null, 'nextAt' => 0, 'fails' => 0]; }
        return ['ok' => true];
    case 'mailbox.test':
        $m = crm_get($S['mailboxes'], (string)($in['id'] ?? '')); if (!$m) uerr('Nie znaleziono skrzynki.');
        $r = crm_smtp($m, '', '', '', null, [], ''); $smtp = $r['ok'] ? 'Połączenie i logowanie OK (' . $m['host'] . ':' . $m['port'] . ').' : $r['err'];
        $imap = 'Brak IMAP – odpowiedzi nie będą wykrywane.';
        if (!empty($m['imap'])) { try { $im = new CrmImap($m['imap'], (int)$m['imapPort'], $m['user'], crm_dec($m['passEnc'] ?? '')); $im->cmd('SELECT INBOX'); $im->close(); $imap = 'Połączenie i logowanie OK (' . $m['imap'] . ':' . $m['imapPort'] . ').'; } catch (Throwable $ex) { $imap = $ex->getMessage(); } }
        foreach ($S['mailboxes'] as &$x) if ($x['id'] === $m['id']) { if ($r['ok']) { $x['status'] = 'ok'; $x['statusNote'] = ''; $x['fails'] = 0; } else { $x['status'] = 'error'; $x['statusNote'] = $r['err']; } } unset($x);
        return ['ok' => $r['ok'], 'smtp' => $smtp, 'imap' => $imap];
    case 'mailbox.toggle': foreach ($S['mailboxes'] as &$x) if ($x['id'] === ($in['id'] ?? '')) $x['paused'] = !empty($in['paused']); unset($x); return ['ok' => true];
    case 'mailbox.resetBreaker': foreach ($S['mailboxes'] as &$x) if ($x['id'] === ($in['id'] ?? '')) { $x['breaker'] = 'closed'; $x['fails'] = 0; $x['status'] = 'ok'; $x['statusNote'] = ''; } unset($x); return ['ok' => true];
    case 'mailbox.delete':
        $id = (string)($in['id'] ?? ''); foreach ($S['enrollments'] as $e) if ($e['mailbox'] === $id && in_array($e['status'], ['queued', 'active', 'waiting_task'], true)) uerr('Skrzynka ma aktywnych odbiorców – najpierw ją wstrzymaj i zakończ kampanie.');
        $S['mailboxes'] = array_values(array_filter($S['mailboxes'], fn($m) => $m['id'] !== $id)); return ['ok' => true];
    case 'settings.save':
        $s = (array)($in['s'] ?? []);
        if (array_key_exists('brake', $s)) { $S['settings']['brake'] = !empty($s['brake']); if ($S['settings']['brake']) crm_alert($S, 'warn', 'Włączono hamulec – cała wysyłka zatrzymana.', null); }
        foreach (['orgFrom', 'orgTo'] as $k) if (isset($s[$k]) && preg_match('~^\d\d:\d\d$~', (string)$s[$k])) $S['settings'][$k] = $s[$k];
        if (isset($s['bounceStop'])) $S['settings']['bounceStop'] = max(1, min(20, (float)$s['bounceStop']));
        if (isset($s['cooldownDays'])) $S['settings']['cooldownDays'] = max(0, min(365, (int)$s['cooldownDays']));
        foreach (['company', 'nip', 'siteFormTag'] as $k) if (isset($s[$k])) $S['settings'][$k] = mb_substr(trim((string)$s[$k]), 0, 200);
        if (isset($s['siteForm'])) $S['settings']['siteForm'] = !empty($s['siteForm']);
        if (isset($s['publicBase']) && preg_match('~^https://[a-z0-9.-]+(/[\w./-]*)?$~i', rtrim((string)$s['publicBase'], '/'))) $S['settings']['publicBase'] = rtrim((string)$s['publicBase'], '/');
        if (isset($s['testEmail']) && filter_var($s['testEmail'], FILTER_VALIDATE_EMAIL)) $S['settings']['testEmail'] = strtolower((string)$s['testEmail']);
        if (isset($s['footer'])) foreach (HS_LANGS as $l) if (isset($s['footer'][$l])) $S['settings']['footer'][$l] = mb_substr((string)$s['footer'][$l], 0, 1000);
        return ['ok' => true];
    case 'alert.ack': foreach ($S['alerts'] as &$x) if ($x['id'] === ($in['id'] ?? '')) $x['ack'] = true; unset($x); return ['ok' => true];
    case 'engine.run':
        $r1 = crm_imap_sync($S); $r2 = crm_tick($S, 20); crm_import_inquiries($S);
        return ['ok' => true, 'imap' => $r1, 'tick' => $r2];
    case 'export.recipients':
        $c = crm_get($S['campaigns'], (string)$in['id']); if (!$c) uerr('Nie znaleziono.');
        $rows = [['email', 'imię', 'nazwisko', 'firma', 'kraj', 'język', 'status', 'krok', 'wysłane', 'otwarcia', 'skrzynka']];
        foreach ($S['enrollments'] as $e) if ($e['cid'] === $c['id']) { $v = enr_view($S, $e); $rows[] = [$v['p']['email'], $v['p']['first'] ?? '', $v['p']['last'] ?? '', $v['p']['company'] ?? '', $v['p']['country'] ?? '', $v['lang'], $v['status'], $v['step'] + 1, $v['sent'], $v['opens'], $v['mailboxEmail'] ?? '']; }
        return ['name' => $c['name'], 'rows' => $rows];
    }
    uerr('Nieznana akcja: ' . $a);
}
