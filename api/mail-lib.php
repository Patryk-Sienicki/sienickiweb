<?php

declare(strict_types=1);

require_once __DIR__ . '/lib/PHPMailer/Exception.php';
require_once __DIR__ . '/lib/PHPMailer/PHPMailer.php';
require_once __DIR__ . '/lib/PHPMailer/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;

function mcfg(): array {
    static $c = null;
    if ($c !== null) return $c;
    $f = __DIR__ . '/mail-config.php';
    $c = (is_file($f) ? require $f : []) + [
        'email' => '', 'password' => '',
        'imap_host' => 'ssl0.ovh.net', 'imap_port' => 993,
        'smtp_host' => 'smtp.mail.ovh.net', 'smtp_port' => 465,
        'base_url' => 'https://sienickiweb.pl',
        'db' => __DIR__ . '/storage/mail.sqlite',
        'att_dir' => __DIR__ . '/storage/mail-att',
        'img_dir' => dirname(__DIR__) . '/img/mail',
        'img_url' => '/img/mail',
        'secret' => '',
    ];
    return $c;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $f = mcfg()['db'];
    if (!is_dir(dirname($f))) @mkdir(dirname($f), 0755, true);
    $pdo = new PDO('sqlite:' . $f, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=8000; PRAGMA foreign_keys=ON;');
    $pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS contacts(id INTEGER PRIMARY KEY, email TEXT UNIQUE COLLATE NOCASE, name TEXT DEFAULT '', company TEXT DEFAULT '',
  tags TEXT DEFAULT '', status TEXT DEFAULT 'active', consent TEXT DEFAULT '', notes TEXT DEFAULT '', created TEXT, updated TEXT, last_sent TEXT, opens INTEGER DEFAULT 0, clicks INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS templates(id INTEGER PRIMARY KEY, name TEXT, subject TEXT DEFAULT '', preheader TEXT DEFAULT '', design TEXT, updated TEXT);
CREATE TABLE IF NOT EXISTS campaigns(id INTEGER PRIMARY KEY, name TEXT, subject TEXT DEFAULT '', preheader TEXT DEFAULT '', from_name TEXT DEFAULT '',
  design TEXT, audience TEXT DEFAULT '{}', status TEXT DEFAULT 'draft', scheduled_at TEXT, created TEXT, updated TEXT, started_at TEXT, finished_at TEXT,
  track_opens INTEGER DEFAULT 1, track_clicks INTEGER DEFAULT 1, links TEXT DEFAULT '[]', total INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS recipients(id INTEGER PRIMARY KEY, campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE, contact_id INTEGER, email TEXT, name TEXT, company TEXT,
  token TEXT UNIQUE, status TEXT DEFAULT 'queued', error TEXT, sent_at TEXT, opened_at TEXT, opens INTEGER DEFAULT 0, clicked_at TEXT, clicks INTEGER DEFAULT 0, unsub_at TEXT);
CREATE INDEX IF NOT EXISTS r_c ON recipients(campaign_id, status);
CREATE TABLE IF NOT EXISTS clicks(id INTEGER PRIMARY KEY, recipient_id INTEGER, link INTEGER, at TEXT);
CREATE TABLE IF NOT EXISTS sendlog(id INTEGER PRIMARY KEY, at INTEGER, kind TEXT);
CREATE TABLE IF NOT EXISTS signatures(id INTEGER PRIMARY KEY, name TEXT, html TEXT, is_default INTEGER DEFAULT 0, updated TEXT);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
SQL);
    foreach (['contacts', 'recipients'] as $t) {
        $cols = array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(), 'name');
        if (!in_array('fields', $cols, true)) { try { $pdo->exec("ALTER TABLE $t ADD COLUMN fields TEXT DEFAULT '{}'"); } catch (Throwable $e) {} }
    }
    return $pdo;
}
function q(string $sql, array $p = []): PDOStatement { $s = db()->prepare($sql); $s->execute($p); return $s; }
function now(): string { return date('c'); }

function setting(string $k, $def = null) {
    $r = q('SELECT v FROM settings WHERE k=?', [$k])->fetchColumn();
    return $r === false ? $def : json_decode((string)$r, true);
}
function setting_set(string $k, $v): void { q('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [$k, json_encode($v, JSON_UNESCAPED_UNICODE)]); }

function prefs(): array {
    return (setting('prefs', []) ?: []) + [
        'from_name' => 'Patryk Sienicki | SienickiWeb',
        'hourly_limit' => 150,
        'brand' => '#3b5bff',
        'bg' => '#eef1f8',
        'logo' => '/img/logo-mail.png',
        'footer' => "SienickiWeb – Patryk Sienicki\nkontakt@sienickiweb.pl · +48 881 477 952 · sienickiweb.pl",
        'reason' => 'Otrzymujesz tę wiadomość, ponieważ wyraziłeś zgodę na kontakt od SienickiWeb.',
    ];
}

function sent_last_hour(): int { return (int)q('SELECT COUNT(*) FROM sendlog WHERE at>?', [time() - 3600])->fetchColumn(); }
function log_send(string $kind): void { q('INSERT INTO sendlog(at,kind) VALUES(?,?)', [time(), $kind]); q('DELETE FROM sendlog WHERE at<?', [time() - 86400 * 3]); }
function hourly_left(): int { return max(0, (int)prefs()['hourly_limit'] - sent_last_hour()); }

function mailer(): PHPMailer {
    $c = mcfg();
    $m = new PHPMailer(true);
    $m->isSMTP();
    $m->Host = $c['smtp_host']; $m->Port = (int)$c['smtp_port'];
    $m->SMTPAuth = true; $m->Username = $c['email']; $m->Password = $c['password'];
    $sec = $c['smtp_secure'] ?? ((int)$c['smtp_port'] === 465 ? 'ssl' : 'tls');
    if ($sec === 'ssl') $m->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    elseif ($sec === 'tls') $m->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    else { $m->SMTPSecure = ''; $m->SMTPAutoTLS = false; $m->SMTPAuth = !empty($c['password']) && $sec !== 'none-noauth'; }
    $m->CharSet = 'UTF-8'; $m->Encoding = 'quoted-printable';
    $m->Timeout = 20;
    $m->setFrom($c['email'], prefs()['from_name']);
    $m->XMailer = ' ';
    return $m;
}
function html_to_text(string $html): string {
    $h = preg_replace('~<(script|style|head)[^>]*>.*?</\1>~si', '', $html);
    $h = preg_replace('~<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>~si', '$2 ($1)', $h);
    $h = preg_replace('~<(br|/p|/div|/h[1-6]|/li|/tr)[^>]*>~i', "\n", $h);
    $t = html_entity_decode(strip_tags($h), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $t = preg_replace("/[ \t]+/", ' ', $t);
    return trim(preg_replace("/\n\s*\n\s*\n+/", "\n\n", $t));
}

function imap_ok(): bool { return function_exists('imap_open'); }
function mbox_ref(string $folder = ''): string { $c = mcfg(); return '{' . $c['imap_host'] . ':' . $c['imap_port'] . '/imap/ssl}' . $folder; }
function imap_conn(string $folder = 'INBOX') {
    static $pool = [];
    if (isset($pool[$folder])) return $pool[$folder];
    if (!imap_ok()) throw new RuntimeException('Brak rozszerzenia PHP IMAP');
    $c = mcfg();
    $imap = @imap_open(mbox_ref(imap_utf7_encode($folder)), $c['email'], $c['password'], 0, 1, ['DISABLE_AUTHENTICATOR' => 'GSSAPI']);
    if (!$imap) { $e = imap_last_error(); imap_errors(); throw new RuntimeException('IMAP: ' . ($e ?: 'brak połączenia')); }
    imap_errors(); imap_alerts();
    return $pool[$folder] = $imap;
}
function dec_hdr(?string $s): string {
    if ($s === null || $s === '') return '';
    $out = '';
    foreach (imap_mime_header_decode($s) as $p) {
        $cs = strtoupper($p->charset);
        $out .= ($cs === 'DEFAULT' || $cs === 'UTF-8') ? $p->text : @mb_convert_encoding($p->text, 'UTF-8', $cs === 'X-UNKNOWN' ? 'ISO-8859-2' : $p->charset);
    }
    return trim($out);
}
function addr_list($list): array {
    $out = [];
    foreach ((array)$list as $a) {
        if (!isset($a->mailbox) || !isset($a->host)) continue;
        $out[] = ['name' => isset($a->personal) ? dec_hdr($a->personal) : '', 'email' => strtolower($a->mailbox . '@' . $a->host)];
    }
    return $out;
}

function folder_roles(): array {
    static $roles = null;
    if ($roles !== null) return $roles;
    $imap = imap_conn('INBOX');
    $list = imap_getmailboxes($imap, mbox_ref(), '*') ?: [];
    $names = [];
    foreach ($list as $b) { $n = imap_utf7_decode(substr($b->name, strpos($b->name, '}') + 1)); if ($n !== false) $names[] = $n; }
    $find = function (array $cands) use ($names) {
        foreach ($cands as $c) foreach ($names as $n) { $base = preg_replace('/^(INBOX[.\/])+/i', '', $n); if (strcasecmp($base, $c) === 0) return $n; }
        return null;
    };
    $roles = ['inbox' => 'INBOX', 'sent' => $find(['Sent', 'Sent Items', 'Sent Messages', 'Wysłane']), 'drafts' => $find(['Drafts', 'Szkice', 'Kopie robocze']),
              'junk' => $find(['Junk', 'Spam', 'Junk E-mail']), 'trash' => $find(['Trash', 'Deleted Items', 'Kosz', 'Deleted Messages'])];
    $roles['_all'] = $names;
    return $roles;
}
function ensure_folder(string $role, string $default): string {
    $r = folder_roles();
    if (!empty($r[$role])) return $r[$role];
    @imap_createmailbox(imap_conn('INBOX'), mbox_ref(imap_utf7_encode($default)));
    imap_errors();
    return $default;
}

function walk_parts($st, string $prefix, array &$acc): void {
    $num = $prefix === '' ? '1' : $prefix;
    if (!empty($st->parts) && $st->type === TYPEMULTIPART) {
        foreach ($st->parts as $i => $p) walk_parts($p, $prefix === '' ? (string)($i + 1) : $prefix . '.' . ($i + 1), $acc);
        return;
    }
    if ($st->type === TYPEMESSAGE && !empty($st->parts)) {

    }
    $params = [];
    foreach (array_merge((array)($st->parameters ?? []), (array)($st->dparameters ?? [])) as $p) $params[strtolower($p->attribute)] = $p->value;
    $fname = $params['filename'] ?? $params['name'] ?? ($params['filename*'] ?? $params['name*'] ?? '');
    if ($fname !== '' && preg_match("/^([^']*)'[^']*'(.*)$/", $fname, $m)) $fname = @mb_convert_encoding(rawurldecode($m[2]), 'UTF-8', $m[1] ?: 'UTF-8');
    $fname = dec_hdr($fname);
    $types = ['text', 'multipart', 'message', 'application', 'audio', 'image', 'video', 'model', 'other'];
    $mime = ($types[$st->type] ?? 'application') . '/' . strtolower($st->subtype ?? 'octet-stream');
    $disp = strtolower($st->disposition ?? '');
    $acc[] = ['part' => $num, 'mime' => $mime, 'enc' => $st->encoding, 'charset' => $params['charset'] ?? '', 'name' => $fname,
              'size' => $st->bytes ?? 0, 'cid' => isset($st->id) ? trim($st->id, '<>') : '', 'disp' => $disp];
}
function part_body($imap, int $uid, array $p): string {
    $raw = imap_fetchbody($imap, $uid, $p['part'], FT_UID | FT_PEEK);
    if ($p['enc'] === ENCBASE64) $raw = base64_decode($raw);
    elseif ($p['enc'] === ENCQUOTEDPRINTABLE) $raw = quoted_printable_decode($raw);
    if (strpos($p['mime'], 'text/') === 0) {
        $cs = strtoupper($p['charset'] ?: 'UTF-8');
        if ($cs !== 'UTF-8' && $cs !== 'US-ASCII') { $conv = @mb_convert_encoding($raw, 'UTF-8', $cs); if ($conv !== false) $raw = $conv; }
        elseif (!mb_check_encoding($raw, 'UTF-8')) $raw = mb_convert_encoding($raw, 'UTF-8', 'ISO-8859-2');
    }
    return $raw;
}
function read_message(string $folder, int $uid, bool $markSeen = true): array {
    $imap = imap_conn($folder);
    $msgno = imap_msgno($imap, $uid);
    if (!$msgno) throw new RuntimeException('Wiadomość nie istnieje');
    $h = imap_headerinfo($imap, $msgno);
    $st = imap_fetchstructure($imap, $uid, FT_UID);
    $parts = [];
    walk_parts($st, '', $parts);
    if (empty($st->parts)) $parts[0]['part'] = '1';
    $html = ''; $text = ''; $atts = []; $inline = [];
    foreach ($parts as $p) {
        $isText = $p['mime'] === 'text/plain' || $p['mime'] === 'text/html';
        $isAtt = $p['disp'] === 'attachment' || ($p['name'] !== '' && !$isText) || (!$isText && strpos($p['mime'], 'image/') !== 0);
        if ($p['mime'] === 'text/html' && !$isAtt && $html === '') { $html = part_body($imap, $uid, $p); continue; }
        if ($p['mime'] === 'text/plain' && !$isAtt && $text === '') { $text = part_body($imap, $uid, $p); continue; }
        if (strpos($p['mime'], 'image/') === 0 && $p['cid'] !== '' && $p['disp'] !== 'attachment') { $inline[$p['cid']] = $p; continue; }
        if ($p['mime'] === 'text/plain' || $p['mime'] === 'text/html') { if ($p['name'] === '') continue; }
        $atts[] = ['part' => $p['part'], 'name' => $p['name'] ?: ('zalacznik-' . $p['part']), 'mime' => $p['mime'], 'size' => (int)$p['size']];
    }

    if ($html !== '' && $inline) {
        foreach ($inline as $cid => $p) {
            if ($p['size'] > 1500000) continue;
            $data = part_body($imap, $uid, $p);
            $html = str_ireplace('cid:' . $cid, 'data:' . $p['mime'] . ';base64,' . base64_encode($data), $html);
        }
    }
    $ov = imap_fetch_overview($imap, (string)$uid, FT_UID)[0] ?? null;
    if ($markSeen && $ov && !$ov->seen) imap_setflag_full($imap, (string)$uid, '\\Seen', ST_UID);
    $raw = imap_fetchheader($imap, $uid, FT_UID);
    preg_match('/^Message-ID:\s*(<[^>]+>)/mi', $raw, $mid);
    preg_match('/^References:\s*((?:.*(?:\r?\n[ \t]+.*)*))/mi', $raw, $refs);
    return [
        'uid' => $uid, 'folder' => $folder,
        'subject' => dec_hdr($h->subject ?? ''),
        'from' => addr_list($h->from ?? []), 'to' => addr_list($h->to ?? []), 'cc' => addr_list($h->cc ?? []),
        'reply_to' => addr_list($h->reply_to ?? []),
        'date' => isset($h->udate) ? date('c', (int)$h->udate) : '',
        'html' => $html, 'text' => $text, 'attachments' => $atts,
        'flagged' => $ov ? (bool)$ov->flagged : false,
        'message_id' => $mid[1] ?? '', 'references' => isset($refs[1]) ? preg_replace('/\s+/', ' ', trim($refs[1])) : '',
    ];
}

function att_dir(): string { $d = mcfg()['att_dir']; if (!is_dir($d)) @mkdir($d, 0755, true); return $d; }
function att_clean(): void { foreach (glob(att_dir() . '/*') ?: [] as $f) if (filemtime($f) < time() - 86400) @unlink($f); }

function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
function abs_url(string $u): string { $u = trim($u); if ($u === '') return ''; if (strpos($u, '//') === 0) return 'https:' . $u; if ($u[0] === '/') return rtrim(mcfg()['base_url'], '/') . $u; return $u; }

function rich(string $html, string $color): string {
    $html = strip_tags($html, '<b><strong><i><em><u><br><p><a><ul><ol><li><span><div><h2><h3><s><small><sup><sub>');
    $html = preg_replace_callback('/<a\s[^>]*?href\s*=\s*"([^"]*)"[^>]*>/i', function ($m) use ($color) {
        $u = html_entity_decode($m[1]);
        if (!preg_match('~^(https?://|mailto:|tel:|\{\{)~i', $u)) $u = 'https://' . ltrim($u, '/');
        return '<a href="' . e($u) . '" style="color:' . e($color) . ';text-decoration:underline" target="_blank">';
    }, $html);
    $html = preg_replace('/\s(on\w+|style|class|id)\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $html);
    $html = preg_replace('/<p>/i', '<p style="margin:0 0 14px">', $html);
    $html = preg_replace('/<(ul|ol)>/i', '<$1 style="margin:0 0 14px;padding-left:22px">', $html);
    return $html;
}
function render_design(array $d, array $opt = []): string {
    $p = prefs();
    $brand = preg_match('/^#[0-9a-f]{6}$/i', $d['brand'] ?? '') ? $d['brand'] : $p['brand'];
    $bg = preg_match('/^#[0-9a-f]{6}$/i', $d['bg'] ?? '') ? $d['bg'] : $p['bg'];
    $font = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
    $pre = e((string)($opt['preheader'] ?? ''));
    $rows = '';
    foreach ((array)($d['blocks'] ?? []) as $b) {
        $t = $b['type'] ?? '';
        $align = in_array($b['align'] ?? '', ['left', 'center', 'right'], true) ? $b['align'] : 'left';
        switch ($t) {
            case 'logo':
                $img = abs_url((string)(($b['src'] ?? '') ?: $p['logo']));
                $inner = $img !== '' ? '<img src="' . e($img) . '" alt="' . e($b['alt'] ?? 'Logo') . '" width="' . (int)($b['width'] ?? 160) . '" style="display:inline-block;border:0;max-width:100%;height:auto">'
                                     : '<span style="font:700 22px ' . $font . ';color:' . e($brand) . '">' . e($b['text'] ?? 'SienickiWeb') . '</span>';
                $rows .= '<tr><td align="' . $align . '" style="padding:28px 36px 8px">' . $inner . '</td></tr>';
                break;
            case 'hero':
                $img = abs_url((string)($b['src'] ?? ''));
                $rows .= '<tr><td style="padding:0">' . ($img ? '<img src="' . e($img) . '" width="600" alt="' . e($b['alt'] ?? '') . '" style="display:block;width:100%;max-width:600px;height:auto;border:0">' : '') . '</td></tr>';
                break;
            case 'heading':
                $size = ['l' => 30, 'm' => 24, 's' => 19][$b['size'] ?? 'l'] ?? 30;
                $rows .= '<tr><td align="' . $align . '" style="padding:18px 36px 6px;font:800 ' . $size . 'px/1.2 ' . $font . ';color:#0d1020;letter-spacing:-.4px">' . nl2br(e((string)($b['text'] ?? ''))) . '</td></tr>';
                break;
            case 'text':
                $rows .= '<tr><td align="' . $align . '" style="padding:8px 36px;font:16px/1.65 ' . $font . ';color:#2a2f45">' . rich((string)($b['html'] ?? ''), $brand) . '</td></tr>';
                break;
            case 'button':
                $c = preg_match('/^#[0-9a-f]{6}$/i', $b['color'] ?? '') ? $b['color'] : $brand;
                $u = abs_url((string)($b['url'] ?? '#'));
                $rows .= '<tr><td align="' . $align . '" style="padding:14px 36px 18px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="' . e($c) . '" style="border-radius:12px">'
                       . '<a href="' . e($u) . '" target="_blank" style="display:inline-block;padding:15px 30px;font:700 16px ' . $font . ';color:#ffffff;text-decoration:none;border-radius:12px">' . e((string)($b['text'] ?? 'Sprawdź')) . '</a></td></tr></table></td></tr>';
                break;
            case 'image':
                $img = abs_url((string)($b['src'] ?? ''));
                if ($img === '') break;
                $tag = '<img src="' . e($img) . '" width="' . min(528, (int)($b['width'] ?? 528)) . '" alt="' . e($b['alt'] ?? '') . '" style="display:inline-block;max-width:100%;height:auto;border:0;border-radius:' . (int)($b['radius'] ?? 12) . 'px">';
                if (!empty($b['url'])) $tag = '<a href="' . e(abs_url($b['url'])) . '" target="_blank">' . $tag . '</a>';
                $rows .= '<tr><td align="' . $align . '" style="padding:10px 36px">' . $tag . (!empty($b['caption']) ? '<div style="font:13px/1.5 ' . $font . ';color:#636a85;padding-top:8px">' . e($b['caption']) . '</div>' : '') . '</td></tr>';
                break;
            case 'divider':
                $rows .= '<tr><td style="padding:14px 36px"><div style="height:1px;background:#e4e7f1;line-height:1px;font-size:1px">&nbsp;</div></td></tr>';
                break;
            case 'spacer':
                $h = max(4, min(120, (int)($b['height'] ?? 24)));
                $rows .= '<tr><td style="height:' . $h . 'px;line-height:' . $h . 'px;font-size:1px">&nbsp;</td></tr>';
                break;
            case 'quote':
                $rows .= '<tr><td style="padding:10px 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-left:4px solid ' . e($brand) . ';background:#f5f6fb;border-radius:0 12px 12px 0;padding:16px 20px;font:italic 16px/1.6 ' . $font . ';color:#2a2f45">'
                       . nl2br(e((string)($b['text'] ?? ''))) . (!empty($b['author']) ? '<div style="font:700 13px ' . $font . ';font-style:normal;color:#636a85;padding-top:8px">' . e($b['author']) . '</div>' : '') . '</td></tr></table></td></tr>';
                break;
            case 'cols':
                $cells = '';
                foreach ([0, 1] as $i) {
                    $c = $b['cols'][$i] ?? [];
                    $img = abs_url((string)($c['src'] ?? ''));
                    $cells .= '<td class="col" width="50%" valign="top" style="padding:8px 10px;font:15px/1.6 ' . $font . ';color:#2a2f45">'
                            . ($img ? '<img src="' . e($img) . '" width="244" alt="" style="display:block;width:100%;height:auto;border:0;border-radius:12px;margin-bottom:10px">' : '')
                            . (!empty($c['title']) ? '<div style="font:700 17px/1.3 ' . $font . ';color:#0d1020;padding-bottom:4px">' . e($c['title']) . '</div>' : '')
                            . rich((string)($c['html'] ?? ''), $brand) . '</td>';
                }
                $rows .= '<tr><td style="padding:6px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' . $cells . '</tr></table></td></tr>';
                break;
            case 'social':
                $links = [];
                foreach (['facebook' => 'Facebook', 'instagram' => 'Instagram', 'linkedin' => 'LinkedIn', 'tiktok' => 'TikTok', 'youtube' => 'YouTube', 'www' => 'Strona'] as $k => $lbl)
                    if (!empty($b[$k])) $links[] = '<a href="' . e(abs_url($b[$k])) . '" target="_blank" style="display:inline-block;margin:0 6px 6px;padding:8px 14px;border-radius:99px;background:#eef1ff;color:' . e($brand) . ';font:700 13px ' . $font . ';text-decoration:none">' . $lbl . '</a>';
                if ($links) $rows .= '<tr><td align="center" style="padding:12px 36px">' . implode('', $links) . '</td></tr>';
                break;
            case 'signature':
                if (!empty($opt['signature'])) $rows .= '<tr><td style="padding:10px 36px;font:15px/1.6 ' . $font . ';color:#2a2f45">' . $opt['signature'] . '</td></tr>';
                break;
        }
    }
    $footer = nl2br(e((string)$p['footer']));
    $unsub = $opt['unsub_url'] ?? '#';
    $foot = '<tr><td align="center" style="padding:22px 36px 30px;font:12px/1.6 ' . $font . ';color:#8a90a8">' . e((string)$p['reason']) . '<br>' . $footer
          . '<br><a href="' . e($unsub) . '" style="color:#8a90a8;text-decoration:underline" target="_blank">Wypisz się z listy</a></td></tr>';
    if (!empty($opt['no_footer'])) $foot = '';
    return '<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>' . e((string)($opt['subject'] ?? '')) . '</title>'
        . '<style>@media(max-width:620px){.wrap{width:100%!important}.col{display:block!important;width:100%!important}td{padding-left:20px!important;padding-right:20px!important}}a{color:' . e($brand) . '}</style></head>'
        . '<body style="margin:0;padding:0;background:' . e($bg) . '"><div style="display:none;max-height:0;overflow:hidden;opacity:0">' . $pre . str_repeat('&#8199;&#65279;&#847; ', 30) . '</div>'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' . e($bg) . '" style="background:' . e($bg) . '"><tr><td align="center" style="padding:28px 12px">'
        . '<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">'
        . $rows . '</table><table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px">' . $foot . '</table>'
        . '</td></tr></table></body></html>';
}

const CORE_VARS = ['imie' => 'Imię', 'nazwisko' => 'Nazwisko', 'nazwa' => 'Imię i nazwisko', 'firma' => 'Firma', 'email' => 'E-mail'];
function field_key(string $h): string {
    $h = mb_strtolower(trim($h), 'UTF-8');
    $h = strtr($h, ['ą' => 'a', 'ć' => 'c', 'ę' => 'e', 'ł' => 'l', 'ń' => 'n', 'ó' => 'o', 'ś' => 's', 'ź' => 'z', 'ż' => 'z', 'ä' => 'a', 'ö' => 'o', 'ü' => 'u', 'ß' => 'ss']);
    if (preg_match('/[^\x00-\x7f]/', $h) && function_exists('iconv')) { $t = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $h); if ($t !== false) $h = $t; }
    $h = preg_replace('/[^a-z0-9]+/', '', $h);
    if ($h !== '' && ctype_digit($h[0])) $h = 'p' . $h;
    return substr($h, 0, 32);
}
function contact_fields($c): array {
    $f = is_array($c) ? ($c['fields'] ?? []) : $c;
    if (is_string($f)) $f = json_decode($f, true);
    return is_array($f) ? $f : [];
}
function clean_fields($f): array {
    $out = [];
    foreach (contact_fields(['fields' => $f]) as $k => $v) {
        $k = field_key((string)$k);
        if ($k === '' || in_array($k, ['email', 'firma', 'nazwa'], true) || is_array($v)) continue;
        $out[$k] = mb_substr(trim((string)$v), 0, 500);
        if (count($out) >= 60) break;
    }
    return $out;
}
function field_labels(): array { $l = setting('field_labels', []); return is_array($l) ? $l : []; }
function known_keys(): array {
    static $k = null;
    if ($k === null) $k = array_fill_keys(array_merge(array_keys(CORE_VARS), array_keys(field_labels())), true);
    return $k;
}
function merge_map(array $r): array {
    $name = trim((string)($r['name'] ?? ''));
    $parts = $name !== '' ? preg_split('/\s+/u', $name) : [];
    $f = [];
    foreach (contact_fields($r) as $k => $v) if (!is_array($v)) $f[field_key((string)$k)] = trim((string)$v);
    $map = $f;
    $map['imie'] = ($f['imie'] ?? '') !== '' ? $f['imie'] : ($parts[0] ?? '');
    $map['nazwisko'] = ($f['nazwisko'] ?? '') !== '' ? $f['nazwisko'] : implode(' ', array_slice($parts, 1));
    $map['nazwa'] = $name !== '' ? $name : trim($map['imie'] . ' ' . $map['nazwisko']);
    $map['email'] = (string)($r['email'] ?? '');
    $co = trim((string)($r['company'] ?? ''));
    $map['firma'] = $co !== '' ? $co : ($f['firma'] ?? '');
    return $map;
}
const VAR_RE = '/\{\{\s*([^{}|<>]{1,48}?)\s*(?:\|\s*([^}]*))?\}\}/u';
function personalize(string $s, array $r, bool $html = true): string {
    $map = merge_map($r); $known = known_keys();
    return preg_replace_callback(VAR_RE, function ($m) use ($map, $known, $html) {
        $k = field_key($m[1]);
        if ($k === '' || (!array_key_exists($k, $map) && !isset($known[$k]))) return $m[0];
        $v = (string)($map[$k] ?? '');
        if ($v === '') $v = trim(html_entity_decode($m[2] ?? '', ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        return $html ? e($v) : $v;
    }, $s);
}
function used_vars(string $s): array {
    preg_match_all(VAR_RE, $s, $mm, PREG_SET_ORDER);
    $out = [];
    foreach ($mm as $m) {
        $k = field_key($m[1]); if ($k === '') continue;
        $fb = isset($m[2]) && trim(html_entity_decode($m[2], ENT_QUOTES | ENT_HTML5, 'UTF-8')) !== '';
        if (!isset($out[$k])) $out[$k] = ['key' => $k, 'raw' => '{{' . trim($m[1]) . '}}', 'all_fallback' => $fb];
        else $out[$k]['all_fallback'] = $out[$k]['all_fallback'] && $fb;
    }
    return $out;
}
function token(): string { return rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '='); }
function track_url(string $kind, string $tok, ?int $link = null): string {
    return rtrim(mcfg()['base_url'], '/') . '/api/mt.php?' . $kind . '=' . $tok . ($link !== null ? '&l=' . $link : '');
}

function collect_links(string $html): array {
    preg_match_all('/<a\s[^>]*href="(https?:\/\/[^"]+)"/i', $html, $m);
    return array_values(array_unique(array_map('html_entity_decode', $m[1])));
}

function campaign_html(array $camp, array $rcp, bool $test = false): string {
    $d = json_decode((string)$camp['design'], true) ?: [];
    $sig = q('SELECT html FROM signatures WHERE is_default=1 LIMIT 1')->fetchColumn() ?: '';
    $tok = $rcp['token'] ?? 'test';
    $html = render_design($d, ['preheader' => personalize((string)$camp['preheader'], $rcp), 'subject' => personalize((string)$camp['subject'], $rcp),
        'unsub_url' => $test ? rtrim(mcfg()['base_url'], '/') . '/api/mt.php?u=test' : track_url('u', $tok), 'signature' => $sig]);
    $html = personalize($html, $rcp);
    if (!$test && !empty($camp['track_clicks'])) {
        $links = json_decode((string)$camp['links'], true) ?: [];
        $html = preg_replace_callback('/(<a\s[^>]*href=")(https?:\/\/[^"]+)(")/i', function ($m) use ($links, $tok) {
            $u = html_entity_decode($m[2]);
            if (strpos($u, '/api/mt.php?') !== false) return $m[0];
            $i = array_search($u, $links, true);
            return $i === false ? $m[0] : $m[1] . e(track_url('c', $tok, (int)$i)) . $m[3];
        }, $html);
    }
    if (!$test && !empty($camp['track_opens'])) $html = str_replace('</body>', '<img src="' . e(track_url('o', $tok)) . '" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0"></body>', $html);
    return $html;
}

function send_campaign_mail(array $camp, array $rcp, bool $test = false): void {
    $m = mailer();
    if (!empty($camp['from_name'])) $m->FromName = $camp['from_name'];
    $m->addAddress($rcp['email'], (string)($rcp['name'] ?? ''));
    $m->Subject = ($test ? '[TEST] ' : '') . personalize((string)$camp['subject'], $rcp, false);
    $m->isHTML(true);
    $m->Body = campaign_html($camp, $rcp, $test);
    $m->AltBody = html_to_text($m->Body);
    if (!$test) {
        $u = track_url('u', $rcp['token']);
        $m->addCustomHeader('List-Unsubscribe', '<' . $u . '>, <mailto:' . mcfg()['email'] . '?subject=Wypisz%20mnie>');
        $m->addCustomHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
        $m->addCustomHeader('X-Campaign', 'sw-' . $camp['id']);
    }
    $m->send();
    log_send($test ? 'test' : 'campaign');
}

function audience_contacts(array $aud): array {
    $rows = q("SELECT * FROM contacts WHERE status='active' ORDER BY id")->fetchAll();
    $mode = $aud['mode'] ?? 'all';
    $tags = array_map('mb_strtolower', (array)($aud['tags'] ?? []));
    $ids = array_map('intval', (array)($aud['ids'] ?? []));
    $excl = array_map('mb_strtolower', (array)($aud['exclude'] ?? []));
    return array_values(array_filter($rows, function ($c) use ($mode, $tags, $ids, $excl) {
        $ct = array_filter(array_map(fn($t) => mb_strtolower(trim($t)), explode(',', (string)$c['tags'])));
        if ($excl && array_intersect($ct, $excl)) return false;
        if ($mode === 'tags') return (bool)array_intersect($ct, $tags);
        if ($mode === 'ids') return in_array((int)$c['id'], $ids, true);
        return true;
    }));
}
