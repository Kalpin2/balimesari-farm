<?php

namespace App\Http\Requests\Admin;

use App\Models\PaketWisata;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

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
                Rule::unique('paket_wisata', 'nama_paket')
                    ->whereNull('deleted_at')
                    ->ignore($paketId, 'id_paket'),
            ],
            'deskripsi' => ['nullable', 'string', 'max:2000'],
            'harga' => ['required', 'numeric', 'min:0', 'max:100000000'],
            'status_aktif' => ['required', 'boolean'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->has('nama_paket')) {
                    return;
                }

                $nama = (string) $this->input('nama_paket', '');
                if ($nama !== '' && PaketWisata::onlyTrashed()->where('nama_paket', $nama)->exists()) {
                    $validator->errors()->add(
                        'nama_paket',
                        'Nama paket bentrok dengan paket yang ada di Tempat Sampah. Pulihkan atau gunakan nama lain.'
                    );
                }
            },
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
