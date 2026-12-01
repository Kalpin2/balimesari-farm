<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreReservasiRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'nama' => trim((string) $this->input('nama', '')),
            'email' => strtolower(trim((string) $this->input('email', ''))),
            'no_hp' => preg_replace('/[\s-]+/', '', trim((string) $this->input('no_hp', ''))),
            'instansi' => trim((string) $this->input('instansi', '')),
            'catatan' => trim(strip_tags((string) $this->input('catatan', ''))),
            'idempotency_key' => trim((string) $this->input('idempotency_key', '')),
        ]);
    }

    public function rules(): array
    {
        return [
            'id_jadwal' => ['required', 'integer', 'exists:jadwal,id_jadwal'],
            'jumlah_pengunjung' => ['required', 'integer', 'min:1', 'max:50'],
            'nama' => ['required', 'string', 'min:2', 'max:120'],
            'no_hp' => ['required', 'string', 'max:20', 'regex:/^\+?\d{10,15}$/'],
            'email' => ['required', 'email:rfc', 'max:150'],
            'instansi' => ['nullable', 'string', 'max:120'],
            'catatan' => ['nullable', 'string', 'max:500'],
            'setuju' => ['accepted'],
            'idempotency_key' => ['nullable', 'string', 'max:64'],
        ];
    }

    public function messages(): array
    {
        return [
            'id_jadwal.required' => 'Pilih sesi jadwal kunjungan terlebih dahulu.',
            'id_jadwal.integer' => 'Jadwal kunjungan tidak valid.',
            'id_jadwal.exists' => 'Jadwal kunjungan tidak ditemukan.',
            'jumlah_pengunjung.required' => 'Jumlah pengunjung wajib diisi.',
            'jumlah_pengunjung.integer' => 'Jumlah pengunjung harus berupa angka bulat.',
            'jumlah_pengunjung.min' => 'Jumlah pengunjung minimal 1 orang.',
            'jumlah_pengunjung.max' => 'Jumlah pengunjung maksimal 50 orang per pemesanan.',
            'nama.required' => 'Nama lengkap wajib diisi.',
            'nama.min' => 'Nama lengkap minimal 2 karakter.',
            'nama.max' => 'Nama lengkap maksimal 120 karakter.',
            'no_hp.required' => 'Nomor HP/WhatsApp wajib diisi.',
            'no_hp.regex' => 'Nomor HP/WhatsApp harus 10–15 digit angka.',
            'email.required' => 'Email wajib diisi untuk penerbitan e-tiket.',
            'email.email' => 'Format email belum benar.',
            'instansi.max' => 'Nama instansi maksimal 120 karakter.',
            'catatan.max' => 'Catatan kunjungan maksimal 500 karakter.',
            'setuju.accepted' => 'Anda harus menyetujui syarat kunjungan dan kebijakan pembatalan.',
        ];
    }
}
