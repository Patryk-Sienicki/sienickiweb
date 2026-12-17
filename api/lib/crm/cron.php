<?php
declare(strict_types=1);
require_once __DIR__ . '/crm.php';
function crm_cron_run(int $budget = 15): string {
    hs_ensure_data();
    $out = crm_tx(function (array &$S) use ($budget) {
        $r = [];
        if (crm_ms() - (int)($S['meta']['lastImap'] ?? 0) > 110000) $r[] = 'imap: ' . implode('; ', crm_imap_sync($S));
        $r[] = crm_tick($S, $budget);
        $S['meta']['tickInfo'] = date('Y-m-d H:i:s') . ' ' . implode(' | ', $r);
        return $S['meta']['tickInfo'];
    });
    return (string)$out;
}
