<?php

namespace App\Http\Controllers;

use App\Exceptions\MidtransApiException;
use App\Models\Pemesanan;
use App\Services\MidtransService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MidtransPaymentController extends Controller
{
    public function __construct(private readonly MidtransService $midtrans) {}

    public function snapToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'reservation_id' => ['nullable', 'integer', 'min:1'],
            'kode' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email:rfc', 'max:150'],
            'force_new' => ['nullable', 'boolean'],
        ]);

        $pemesanan = $this->resolveReservation(
            $validated['reservation_id'] ?? $validated['kode'] ?? null
        );

        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        if (! $this->isAuthorizedForReservation($request, $pemesanan, $validated['email'] ?? null)) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke reservasi ini.'], 403);
        }

        try {
            $payload = $this->midtrans->createSnapToken($pemesanan, (bool) ($validated['force_new'] ?? false));

            return response()->json($payload);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    public function webhook(Request $request): JsonResponse
    {
        try {
            $result = $this->midtrans->handleWebhook($request->all());

            return response()->json([
                'message' => 'OK',
                'data' => $result,
            ]);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    public function syncPayment(Request $request, string $id): JsonResponse
    {
        $pemesanan = $this->resolveReservation($id);
        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        if (! $this->isAuthorizedForReservation($request, $pemesanan, $request->input('email'))) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke reservasi ini.'], 403);
        }

        try {
            $result = $this->midtrans->syncPaymentStatus($pemesanan);

            return response()->json($result);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    public function cancel(Request $request, string $id): JsonResponse
    {
        $pemesanan = $this->resolveReservation($id);
        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        if (! $this->isAuthorizedForReservation($request, $pemesanan, $request->input('email'))) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke reservasi ini.'], 403);
        }

        try {
            $result = $this->midtrans->cancelReservation($pemesanan, $request->user('admin')?->id_admin);

            return response()->json($result);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    public function requestRefund(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:5', 'max:500'],
            'email' => ['nullable', 'email:rfc', 'max:150'],
        ], [
            'reason.required' => 'Alasan pengajuan refund wajib diisi.',
            'reason.min' => 'Alasan pengajuan refund minimal 5 karakter.',
        ]);

        $pemesanan = $this->resolveReservation($id);
        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        if (! $this->isAuthorizedForReservation($request, $pemesanan, $validated['email'] ?? null)) {
            return response()->json(['message' => 'Anda tidak memiliki akses ke reservasi ini.'], 403);
        }

        try {
            $result = $this->midtrans->requestRefund($pemesanan, trim($validated['reason']));

            return response()->json($result);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    public function adminRefund(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'min:3', 'max:500'],
            'amount' => ['nullable', 'numeric', 'min:1'],
        ], [
            'reason.min' => 'Alasan refund minimal 3 karakter.',
            'amount.numeric' => 'Nominal refund harus berupa angka.',
            'amount.min' => 'Nominal refund minimal Rp 1.',
        ]);

        $pemesanan = $this->resolveReservation($id);
        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        $reason = isset($validated['reason']) && trim((string) $validated['reason']) !== ''
            ? trim((string) $validated['reason'])
            : null;
        $amount = isset($validated['amount']) ? (float) $validated['amount'] : null;

        try {
            $result = $this->midtrans->refundReservation(
                $pemesanan,
                $reason,
                $amount,
                $request->user('admin')?->id_admin
            );

            return response()->json($result);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    public function adminRejectRefund(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'rejection_reason' => ['required', 'string', 'min:3', 'max:500'],
        ], [
            'rejection_reason.required' => 'Alasan penolakan refund wajib diisi.',
            'rejection_reason.min' => 'Alasan penolakan refund minimal 3 karakter.',
        ]);

        $pemesanan = $this->resolveReservation($id);
        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        try {
            $result = $this->midtrans->rejectRefundRequest(
                $pemesanan,
                trim($validated['rejection_reason']),
                $request->user('admin')?->id_admin
            );

            return response()->json($result);
        } catch (MidtransApiException $e) {
            return response()->json(['message' => $e->getMessage()], $e->httpStatus);
        }
    }

    private function missingOrForbiddenResponse(Request $request): JsonResponse
    {
        if ($request->user('admin') !== null) {
            return response()->json(['message' => 'Reservasi tidak ditemukan.'], 404);
        }

        return response()->json(['message' => 'Anda tidak memiliki akses ke reservasi ini.'], 403);
    }

    private function resolveReservation(int|string|null $identifier): ?Pemesanan
    {
        if ($identifier === null || trim((string) $identifier) === '') {
            return null;
        }

        $raw = trim((string) $identifier);
        $id = ctype_digit($raw) ? (int) $raw : Pemesanan::parseKodeBooking($raw);

        if (! $id || $id <= 0) {
            return null;
        }

        return Pemesanan::with(['pengunjung', 'jadwal.paketWisata', 'pembayaran'])->find($id);
    }

    private function isAuthorizedForReservation(Request $request, Pemesanan $pemesanan, mixed $emailInput = null): bool
    {
        if ($request->user('admin') !== null) {
            return true;
        }

        $verified = (array) $request->session()->get('verified_bookings', []);
        if (in_array($pemesanan->kode_booking, $verified, true)) {
            return true;
        }

        $email = strtolower(trim((string) ($emailInput ?? '')));
        if ($email !== '' && strtolower((string) $pemesanan->pengunjung?->email) === $email) {
            $verified[] = $pemesanan->kode_booking;
            $request->session()->put('verified_bookings', $verified);

            return true;
        }

        return false;
    }
}
