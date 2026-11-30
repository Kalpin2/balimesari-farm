<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreUlasanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'kode' => strtoupper(trim((string) $this->input('kode', ''))),
            'email' => strtolower(trim((string) $this->input('email', ''))),
            'komentar' => trim(strip_tags((string) $this->input('komentar', ''))),
        ]);
    }

    public function rules(): array
    {
        return [
            'kode' => ['required', 'string', 'max:40'],
            'email' => ['required', 'email:rfc', 'max:150'],
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'komentar' => ['required', 'string', 'min:10', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'kode.required' => 'Nomor tiket atau kode booking wajib diisi.',
            'email.required' => 'Email pemesan wajib diisi untuk verifikasi kunjungan.',
            'email.email' => 'Format email tidak valid.',
            'rating.required' => 'Pilih penilaian 1 sampai 5 bintang terlebih dahulu.',
            'rating.min' => 'Rating minimal 1 bintang.',
            'rating.max' => 'Rating maksimal 5 bintang.',
            'komentar.required' => 'Komentar ulasan belum diisi.',
            'komentar.min' => 'Komentar minimal 10 karakter.',
            'komentar.max' => 'Komentar maksimal 1000 karakter.',
        ];
    }
}
