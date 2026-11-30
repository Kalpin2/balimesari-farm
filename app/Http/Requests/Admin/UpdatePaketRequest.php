<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePaketRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $harga = $this->input('harga');
        $this->merge([
            'nama_paket' => trim((string) $this->input('nama_paket', '')),
            'deskripsi' => trim((string) $this->input('deskripsi', '')) ?: null,
            'harga' => ($harga === null || $harga === '') ? 0 : $harga,
            'status_aktif' => filter_var($this->input('status_aktif', true), FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? true,
        ]);
    }

    public function rules(): array
    {
        $paket = $this->route('paket');
        $paketId = is_object($paket) ? $paket->id_paket : $paket;

        return [
            'nama_paket' => [
                'required',
                'string',
                'min:2',
                'max:150',
                Rule::unique('paket_wisata', 'nama_paket')->ignore($paketId, 'id_paket'),
            ],
            'deskripsi' => ['nullable', 'string', 'max:2000'],
            'harga' => ['required', 'numeric', 'min:0', 'max:100000000'],
            'status_aktif' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'nama_paket.required' => 'Nama paket wajib diisi.',
            'nama_paket.unique' => 'Nama paket sudah digunakan oleh paket lain.',
            'harga.numeric' => 'Harga harus berupa angka.',
            'harga.min' => 'Harga tidak boleh bernilai negatif.',
        ];
    }
}
