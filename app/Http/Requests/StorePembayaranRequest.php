<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePembayaranRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => strtolower(trim((string) $this->input('email', ''))),
            'metode' => strtolower(trim((string) $this->input('metode', ''))),
            'idempotency_key' => trim((string) $this->input('idempotency_key', '')),
        ]);
    }

    public function rules(): array
    {
        return [
            'email' => ['required', 'email:rfc', 'max:150'],
            'metode' => ['required', 'string', 'in:transfer,qris,lokasi'],
            'bukti_bayar' => ['required_if:metode,transfer,qris', 'nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:2048'],
            'idempotency_key' => ['nullable', 'string', 'max:64'],
        ];
    }

    public function messages(): array
    {
        return [
            'email.required' => 'Email pemesan wajib diisi untuk verifikasi kepemilikan.',
            'email.email' => 'Format email tidak valid.',
            'metode.required' => 'Pilih metode pembayaran terlebih dahulu.',
            'metode.in' => 'Metode pembayaran tidak valid.',
            'bukti_bayar.required_if' => 'Unggah berkas bukti pembayaran (JPG, PNG, atau PDF) terlebih dahulu.',
            'bukti_bayar.file' => 'Bukti pembayaran harus berupa berkas yang valid.',
            'bukti_bayar.mimes' => 'Bukti pembayaran hanya boleh berformat JPG, PNG, atau PDF.',
            'bukti_bayar.max' => 'Ukuran berkas bukti pembayaran maksimal 2 MB.',
        ];
    }
}
