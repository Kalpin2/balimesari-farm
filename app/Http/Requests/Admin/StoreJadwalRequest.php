<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreJadwalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'jam_mulai' => substr(trim((string) $this->input('jam_mulai', '')), 0, 5),
            'jam_selesai' => substr(trim((string) $this->input('jam_selesai', '')), 0, 5),
        ]);
    }

    public function rules(): array
    {
        $todayWita = now()->timezone('Asia/Makassar')->toDateString();

        return [
            'id_paket' => [
                'required',
                'integer',
                Rule::exists('paket_wisata', 'id_paket')
                    ->whereNull('deleted_at')
                    ->where('status_aktif', true),
            ],
            'tanggal' => ['required', 'date_format:Y-m-d', "after_or_equal:{$todayWita}"],
            'jam_mulai' => ['required', 'date_format:H:i'],
            'jam_selesai' => ['required', 'date_format:H:i', 'after:jam_mulai'],
            'kuota' => ['required', 'integer', 'min:1', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'id_paket.required' => 'Paket wisata wajib dipilih.',
            'id_paket.exists' => 'Paket wisata tidak ditemukan, nonaktif, atau berada di Tempat Sampah.',
            'tanggal.required' => 'Tanggal sesi wajib diisi.',
            'tanggal.after_or_equal' => 'Tanggal sesi tidak boleh di masa lalu.',
            'jam_mulai.required' => 'Jam mulai wajib diisi.',
            'jam_selesai.required' => 'Jam selesai wajib diisi.',
            'jam_selesai.after' => 'Jam selesai harus lebih lambat dari jam mulai.',
            'kuota.required' => 'Kuota wajib diisi.',
            'kuota.integer' => 'Kuota harus berupa bilangan bulat.',
            'kuota.min' => 'Kuota minimal 1 orang.',
        ];
    }
}
