<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'admin' => fn () => $request->user('admin')?->only('id_admin', 'nama', 'username', 'role'),
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
            ],
            'bmf' => fn () => config('bmf'),
        ];
    }
}
