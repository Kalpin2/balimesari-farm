<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class AdminAuditLogger
{
    /**
     * Lightweight structured audit trail for admin mutations (no secrets/passwords).
     *
     * @param  array<string, mixed>  $context
     */
    public static function log(
        Request $request,
        string $event,
        string $entity,
        int|string|null $entityId,
        array $context = []
    ): void {
        $admin = $request->user('admin');

        Log::info('Admin action audit.', array_merge([
            'event' => $event,
            'admin_id' => $admin?->id_admin,
            'admin_username' => $admin?->username,
            'admin_role' => $admin?->role,
            'entity' => $entity,
            'entity_id' => $entityId,
        ], $context));
    }
}
