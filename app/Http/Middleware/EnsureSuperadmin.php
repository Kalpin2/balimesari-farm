<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSuperadmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user('admin');
        if (! $admin || $admin->role !== 'superadmin') {
            if ($request->expectsJson()) {
                return response()->json([
                    'message' => 'Aksi ini hanya dapat dilakukan oleh superadmin.',
                ], 403);
            }

            abort(403, 'Aksi ini hanya dapat dilakukan oleh superadmin.');
        }

        return $next($request);
    }
}
