<?php

namespace App\Http\Middleware;

use App\Services\SeoService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function __construct(private readonly SeoService $seo) {}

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
            'demo' => function () use ($request): ?array {
                $isDemoAllowed = (bool) config('app.demo_mode')
                    && ! app()->environment('production')
                    && config('app.env') !== 'production';

                if (! $isDemoAllowed) {
                    return null;
                }

                $demoAdminUser = (string) config('app.demo_admin.username', '');
                $demoAdminPass = (string) config('app.demo_admin.password', '');

                return [
                    'enabled' => true,
                    'cekKode' => 'BMF-001',
                    'cekEmail' => 'budi.demo@balimesarifarm.test',
                    'bayarKode' => 'BMF-002',
                    'bayarEmail' => 'sari.demo@balimesarifarm.test',
                    'ulasanKode' => 'BMF-003',
                    'ulasanEmail' => 'putu.demo@balimesarifarm.test',
                    'ulasanRating' => 5,
                    'ulasanKomentar' => 'Kebunnya asri, pemandu ramah, anak-anak senang sekali memetik anggur dan memberi makan kambing.',
                    'reservasi' => [
                        'nama' => 'I Made Demo',
                        'hp' => '081234567890',
                        'email' => 'made.demo@balimesarifarm.test',
                        'instansi' => 'Keluarga / Umum',
                        'catatan' => 'Kunjungan keluarga, ingin ikut tur kebun anggur dan edukasi anak.',
                        'jumlah' => '2',
                    ],
                    'admin' => ($request->routeIs('login') && $demoAdminUser !== '' && $demoAdminPass !== '')
                        ? [
                            'username' => $demoAdminUser,
                            'password' => $demoAdminPass,
                        ]
                        : null,
                ];
            },
            'seo' => fn () => $this->seo->forDefault($request),
        ];
    }
}
