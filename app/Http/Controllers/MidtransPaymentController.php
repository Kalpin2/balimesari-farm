<?php

namespace App\Http\Controllers;

use App\Exceptions\MidtransApiException;
use App\Models\Pemesanan;
use App\Services\BookingStateMachine;
use App\Services\MidtransService;
use App\Support\AdminAuditLogger;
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
            return response()->json([
                'message' => $e->getMessage(),
                'already_paid' => $e->httpStatus === 409,
            ], $e->httpStatus);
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

        // P0-04 / Decision #2: MVP admin refund strictly allows Full Refund only.
        if ($amount !== null) {
            $expectedTotal = (float) ($pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
                ? $pemesanan->pembayaran->jumlah_bayar
                : $pemesanan->total_biaya);
            if ($expectedTotal <= 0 || abs($amount - $expectedTotal) > 0.01) {
                return response()->json([
                    'message' => 'Untuk saat ini refund melalui panel admin hanya mendukung Full Refund sebesar total pembayaran.',
                ], 422);
            }
        }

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

    public function adminReconcileRefund(Request $request, string $id): JsonResponse
    {
        $pemesanan = $this->resolveReservation($id);
        if (! $pemesanan) {
            return $this->missingOrForbiddenResponse($request);
        }

        $pembayaran = $pemesanan->pembayaran && ! $pemesanan->pembayaran->trashed()
            ? $pemesanan->pembayaran
            : null;

        if (! $pembayaran || ! $pembayaran->isMidtrans() || $pembayaran->status !== BookingStateMachine::PAY_REFUND_PROCESSING) {
            return response()->json([
                'message' => 'Hanya transaksi yang sedang menunggu konfirmasi pengembalian dana yang dapat dicek ulang.',
            ], 422);
        }

        $result = $this->midtrans->reconcileRefundProcessing(
            $pembayaran,
            null,
            null,
            $request->user('admin')?->id_admin
        );

        AdminAuditLogger::log($request, 'reconcile_refund', 'pembayaran', $pembayaran->id_pembayaran, [
            'id_pemesanan' => $pemesanan->id_pemesanan,
            'kode_booking' => $pemesanan->kode_booking,
            'resulting_status' => $result['status'] ?? null,
            'reconcile_outcome' => $result['reconcile_outcome'] ?? null,
        ]);

        $outcome = (string) ($result['reconcile_outcome'] ?? '');
        $message = match (true) {
            ($result['status'] ?? null) === BookingStateMachine::PAY_REFUNDED => 'Pengembalian dana terkonfirmasi selesai di Midtrans.',
            $outcome === 'partially_refunded' => 'Midtrans mencatat pengembalian dana sebagian. Status diperbarui untuk ditinjau.',
            $outcome === 'unknown' => 'Layanan pembayaran sedang sibuk. Status tetap dikunci sementara sebagai Proses Refund.',
            default => 'Pengembalian dana belum selesai di Midtrans. Status tetap dikunci sementara sebagai Proses Refund.',
        };

        return response()->json([
            ...$result,
            'message' => $message,
        ]);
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
        $with = ['pengunjung', 'jadwal.paketWisataWithTrashed', 'pembayaran'];

        if (ctype_digit($raw)) {
            $id = (int) $raw;

            return $id > 0 ? Pemesanan::with($with)->find($id) : null;
        }

        return Pemesanan::findByAnyCode($raw, false, $with);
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
        if ($email !== '' && hash_equals(strtolower($pemesanan->snapshotEmail()), $email)) {
            $verified[] = $pemesanan->kode_booking;
            $request->session()->put('verified_bookings', $verified);

            return true;
        }

        return false;
    }
}
